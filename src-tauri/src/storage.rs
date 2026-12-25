use std::fs;
use std::path::{Path, PathBuf};

const APP_DATA_FOLDER: &str = "PitchForgeStudio";

pub fn sanitize_key(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Depolama anahtarı boş olamaz.".to_string());
    }
    if trimmed.len() > 128 {
        return Err("Depolama anahtarı çok uzun.".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err(format!("Geçersiz depolama anahtarı: {trimmed}"));
    }
    Ok(trimmed.to_string())
}

pub fn get_storage_dir() -> PathBuf {
    dirs::data_local_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(std::env::temp_dir)
        .join(APP_DATA_FOLDER)
}

fn save_to_dir(dir: &Path, key: &str, json_data: &str) -> Result<(), String> {
    let safe_key = sanitize_key(key)?;
    // Ensure stored payload is valid UTF-8 JSON
    serde_json::from_str::<serde_json::Value>(json_data)
        .map_err(|e| format!("Kaydedilecek veri geçerli JSON değil: {e}"))?;

    fs::create_dir_all(dir)
        .map_err(|e| format!("Depolama klasörü oluşturulamadı: {e}"))?;

    let target_file = dir.join(format!("{safe_key}.json"));
    let tmp_file = dir.join(format!("{safe_key}.json.tmp"));

    fs::write(&tmp_file, json_data.as_bytes())
        .map_err(|e| format!("Geçici veri dosyası yazılamadı: {e}"))?;

    // Replace existing file atomically when possible (Windows rename fails if dest exists)
    if target_file.exists() {
        let _ = fs::remove_file(&target_file);
    }
    fs::rename(&tmp_file, &target_file)
        .map_err(|e| format!("Veri dosyası kaydedilemedi: {e}"))?;

    Ok(())
}

fn load_from_dir(dir: &Path, key: &str) -> Result<Option<String>, String> {
    let safe_key = sanitize_key(key)?;
    let target_file = dir.join(format!("{safe_key}.json"));
    if !target_file.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(&target_file)
        .map_err(|e| format!("Veri dosyası okunamadı: {e}"))?;
    Ok(Some(content))
}

pub fn save_studio_data(key: &str, json_data: &str) -> Result<(), String> {
    save_to_dir(&get_storage_dir(), key, json_data)
}

pub fn load_studio_data(key: &str) -> Result<Option<String>, String> {
    load_from_dir(&get_storage_dir(), key)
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
        std::env::temp_dir().join(format!("pitchforge_storage_test_{label}_{nanos}"))
    }

    #[test]
    fn key_sanitization_rejects_traversal_and_invalid_chars() {
        assert_eq!(sanitize_key("projects_v1").unwrap(), "projects_v1");
        assert_eq!(sanitize_key("studio-settings").unwrap(), "studio-settings");
        assert!(sanitize_key("").is_err());
        assert!(sanitize_key("   ").is_err());
        assert!(sanitize_key("../secret").is_err());
        assert!(sanitize_key("foo/bar").is_err());
        assert!(sanitize_key("foo\\bar").is_err());
        assert!(sanitize_key("settings.json").is_err());
    }

    #[test]
    fn round_trip_save_and_load_in_temp_dir() {
        let dir = unique_temp_dir("roundtrip");
        assert_eq!(load_from_dir(&dir, "missing_key").unwrap(), None);

        let payload = r#"{"companyName":"Anadolu Boru A.Ş.","count":3}"#;
        save_to_dir(&dir, "studio_settings", payload).expect("save should succeed");
        let loaded = load_from_dir(&dir, "studio_settings")
            .expect("load should succeed")
            .expect("value should exist");
        assert_eq!(loaded, payload);

        // Overwrite works cleanly on Windows
        let updated = r#"{"companyName":"MedNova Klinik","count":5}"#;
        save_to_dir(&dir, "studio_settings", updated).expect("overwrite should succeed");
        assert_eq!(
            load_from_dir(&dir, "studio_settings").unwrap().as_deref(),
            Some(updated)
        );

        // Reject invalid JSON payloads
        assert!(save_to_dir(&dir, "bad_json", "{not-json").is_err());

        let _ = fs::remove_dir_all(&dir);
    }
}
