mod exporter;
mod gemini;
mod storage;

use exporter::{clean_path_string, ExportWebAppRequest, ExportWebAppResponse};
use gemini::{GeminiBlueprintRequest, GeminiBlueprintResponse};
use std::path::Path;
use std::process::Command;

#[tauri::command]
async fn gemini_generate_blueprint(
    request: GeminiBlueprintRequest,
) -> Result<GeminiBlueprintResponse, String> {
    gemini::generate_blueprint(request).await
}

#[tauri::command]
async fn check_gemini_connection(api_key: String, model: String) -> Result<String, String> {
    gemini::check_connection(api_key, model).await
}

#[tauri::command]
fn export_web_app(request: ExportWebAppRequest) -> Result<ExportWebAppResponse, String> {
    exporter::export_web_app(request)
}

#[tauri::command]
fn open_folder_in_explorer(path: String) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() || trimmed.contains('\0') {
        return Err("Klasör yolu boş veya geçersiz.".to_string());
    }
    let target = Path::new(trimmed);
    let canonical = target
        .canonicalize()
        .map_err(|_| format!("Klasör bulunamadı: {trimmed}"))?;
    if !canonical.is_dir() {
        return Err(format!("Belirtilen yol bir klasör değil: {trimmed}"));
    }

    let clean_dir = clean_path_string(&canonical);

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer.exe")
            .arg(&clean_dir)
            .spawn()
            .map_err(|e| format!("Dosya Gezgini açılamadı: {e}"))?;
        Ok(())
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&clean_dir)
            .spawn()
            .map_err(|e| format!("Finder açılamadı: {e}"))?;
        Ok(())
    }

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(&clean_dir)
            .spawn()
            .map_err(|e| format!("Dosya yöneticisi açılamadı: {e}"))?;
        Ok(())
    }
}

#[tauri::command]
fn save_studio_data(key: String, json_data: String) -> Result<(), String> {
    storage::save_studio_data(&key, &json_data)
}

#[tauri::command]
fn load_studio_data(key: String) -> Result<Option<String>, String> {
    storage::load_studio_data(&key)
}

#[tauri::command]
fn get_default_export_dir() -> Result<String, String> {
    let base = dirs::home_dir()
        .or_else(|| std::env::var_os("USERPROFILE").map(std::path::PathBuf::from))
        .unwrap_or_else(std::env::temp_dir);
    Ok(clean_path_string(&base.join("PitchForgeExports")))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            gemini_generate_blueprint,
            export_web_app,
            open_folder_in_explorer,
            save_studio_data,
            load_studio_data,
            get_default_export_dir,
            check_gemini_connection
        ])
        .run(tauri::generate_context!())
        .expect("PitchForge Studio başlatılırken hata oluştu");
}
