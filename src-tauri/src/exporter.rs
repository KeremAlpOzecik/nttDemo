use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Component, Path, PathBuf};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportWebAppRequest {
    pub target_dir: String,
    pub project_slug: String,
    pub files: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportWebAppResponse {
    pub output_path: String,
    pub files_written: usize,
}

/// Converts a canonical Windows verbatim path (`\\?\C:\...`) into a clean display path.
pub fn clean_path_string(path: &Path) -> String {
    let raw = path.to_string_lossy().to_string();
    if let Some(stripped) = raw.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{stripped}")
    } else if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        stripped.to_string()
    } else {
        raw
    }
}

/// Sanitizes a project slug to ASCII alphanumeric, `-`, and `_` only.
/// Falls back to `"exported-app"` if empty after sanitization.
pub fn sanitize_slug(raw: &str) -> String {
    let mut cleaned = String::new();
    let mut prev_dash = false;

    for ch in raw.trim().chars() {
        let lower = ch.to_ascii_lowercase();
        if lower.is_ascii_alphanumeric() || lower == '_' {
            cleaned.push(lower);
            prev_dash = false;
        } else if lower == '-' || lower.is_whitespace() {
            if !cleaned.is_empty() && !prev_dash {
                cleaned.push('-');
                prev_dash = true;
            }
        }
    }

    let trimmed = cleaned.trim_matches(|c| c == '-' || c == '_').to_string();
    let capped: String = trimmed.chars().take(64).collect();
    let final_slug = capped.trim_matches(|c| c == '-' || c == '_').to_string();

    if final_slug.is_empty() {
        "exported-app".to_string()
    } else {
        final_slug
    }
}

/// Strictly validates a relative export file path, blocking traversal, absolute paths,
/// Windows drive prefixes, Alternate Data Streams, null bytes, and invalid segments.
pub fn validate_relative_path(raw: &str) -> Result<PathBuf, String> {
    if raw.contains('\0') {
        return Err("Dosya yolu geçersiz null karakteri içeriyor.".to_string());
    }
    if raw != raw.trim() {
        return Err(format!("Geçersiz dosya yolu boşluğu: {raw}"));
    }
    let normalized = raw.replace('\\', "/");
    if normalized.is_empty() {
        return Err("Dosya yolu boş olamaz.".to_string());
    }
    if normalized.starts_with('/') {
        return Err(format!("Mutlak dosya yoluna izin verilmiyor: {raw}"));
    }
    // Block Windows drive prefixes like "C:/..." or "C:foo" and NTFS ADS "file:stream"
    if normalized.contains(':') {
        return Err(format!("Geçersiz karakter veya sürücü öneki: {raw}"));
    }

    let segments: Vec<&str> = normalized.split('/').collect();
    let mut result = PathBuf::new();

    for seg in segments {
        if seg.is_empty() || seg == "." || seg == ".." {
            return Err(format!("Güvenli olmayan dosya yolu bileşeni: {raw}"));
        }
        if seg
            .chars()
            .any(|c| matches!(c, '<' | '>' | '"' | '|' | '?' | '*') || c.is_control())
        {
            return Err(format!("Dosya adında geçersiz karakter: {raw}"));
        }
        // Reject trailing dot/space (Windows filesystem quirk)
        if seg.ends_with('.') || seg.ends_with(' ') {
            return Err(format!("Geçersiz dosya yolu son eki: {raw}"));
        }
        result.push(seg);
    }

    if result.components().any(|c| !matches!(c, Component::Normal(_))) {
        return Err(format!("Güvenli olmayan dosya yolu: {raw}"));
    }

    Ok(result)
}

pub fn export_web_app(request: ExportWebAppRequest) -> Result<ExportWebAppResponse, String> {
    let target_trimmed = request.target_dir.trim();
    if target_trimmed.is_empty() || target_trimmed.contains('\0') {
        return Err("Hedef klasör yolu geçersiz.".to_string());
    }
    if request.files.is_empty() {
        return Err("Dışa aktarılacak dosya listesi boş.".to_string());
    }

    // Validate ALL relative paths before touching the filesystem
    let mut validated_files: Vec<(PathBuf, &str)> = Vec::with_capacity(request.files.len());
    for (rel_path, content) in &request.files {
        let safe_rel = validate_relative_path(rel_path)?;
        validated_files.push((safe_rel, content.as_str()));
    }

    let slug = sanitize_slug(&request.project_slug);
    let output_root = PathBuf::from(target_trimmed).join(&slug);
    fs::create_dir_all(&output_root)
        .map_err(|e| format!("Hedef klasör oluşturulamadı ({}): {e}", output_root.display()))?;

    let canonical_root = fs::canonicalize(&output_root)
        .map_err(|e| format!("Hedef klasör doğrulanamadı: {e}"))?;

    let mut files_written = 0usize;
    for (safe_rel, content) in validated_files {
        let full_path = canonical_root.join(&safe_rel);
        if !full_path.starts_with(&canonical_root) {
            return Err(format!(
                "Yol geçişi engellendi: {}",
                safe_rel.to_string_lossy()
            ));
        }

        if let Some(parent) = full_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Alt klasör oluşturulamadı: {e}"))?;
            let canonical_parent = fs::canonicalize(parent)
                .map_err(|e| format!("Alt klasör doğrulanamadı: {e}"))?;
            if !canonical_parent.starts_with(&canonical_root) {
                return Err(format!(
                    "Symlink/yol geçişi engellendi: {}",
                    safe_rel.to_string_lossy()
                ));
            }
        }

        fs::write(&full_path, content.as_bytes())
            .map_err(|e| format!("Dosya yazılamadı ({}): {e}", safe_rel.to_string_lossy()))?;
        files_written += 1;
    }

    Ok(ExportWebAppResponse {
        output_path: clean_path_string(&canonical_root),
        files_written,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        std::env::temp_dir().join(format!("pitchforge_export_test_{label}_{nanos}"))
    }

    #[test]
    fn slug_sanitization_strips_unsafe_characters() {
        assert_eq!(sanitize_slug("Anadolu Boru A.Ş."), "anadolu-boru-a");
        assert_eq!(sanitize_slug("../evil/slug"), "evilslug");
        assert_eq!(sanitize_slug("   ---   "), "exported-app");
        assert_eq!(sanitize_slug("my_app-2026"), "my_app-2026");
    }

    #[test]
    fn rejects_path_traversal_and_absolute_paths() {
        let bad_paths = [
            "../evil.txt",
            "..\\evil.txt",
            "src/../../x.ts",
            "C:\\Windows\\evil.txt",
            "C:/Windows/System32/evil.dll",
            "/etc/passwd",
            "\\windows\\win.ini",
            "src//App.tsx",
            "src/./App.tsx",
            "src/bad\0name.ts",
            "src/file.txt:ads",
            "src/trailing.",
            "src/trailing ",
            "",
        ];
        for bad in bad_paths {
            assert!(
                validate_relative_path(bad).is_err(),
                "Expected rejection for path: {bad:?}"
            );
        }
    }

    #[test]
    fn exports_valid_nested_files_and_blocks_mixed_traversal() {
        let temp_root = unique_temp_dir("valid");
        let mut files = HashMap::new();
        files.insert("package.json".to_string(), r#"{"name":"demo"}"#.to_string());
        files.insert("src/App.tsx".to_string(), "export default function App() { return null; }".to_string());
        files.insert("src\\components\\Card.tsx".to_string(), "export const Card = () => null;".to_string());

        let res = export_web_app(ExportWebAppRequest {
            target_dir: temp_root.to_string_lossy().to_string(),
            project_slug: "Anadolu Boru Portal".to_string(),
            files,
        })
        .expect("valid export should succeed");

        assert_eq!(res.files_written, 3);
        let out_path = PathBuf::from(&res.output_path);
        assert!(out_path.join("package.json").is_file());
        assert!(out_path.join("src").join("App.tsx").is_file());
        assert!(out_path.join("src").join("components").join("Card.tsx").is_file());

        // Traversal batch must fail cleanly WITHOUT writing valid sibling files
        let bad_root = unique_temp_dir("blocked");
        let mut bad_files = HashMap::new();
        bad_files.insert("ok.txt".to_string(), "hello".to_string());
        bad_files.insert("src/../../x.ts".to_string(), "evil".to_string());
        let bad_res = export_web_app(ExportWebAppRequest {
            target_dir: bad_root.to_string_lossy().to_string(),
            project_slug: "safe-slug".to_string(),
            files: bad_files,
        });
        assert!(bad_res.is_err());
        assert!(!bad_root.exists());

        let _ = fs::remove_dir_all(&temp_root);
        let _ = fs::remove_dir_all(&bad_root);
    }
}
