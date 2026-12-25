use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const GEMINI_API_BASE: &str = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_GEMINI_MODEL: &str = "gemini-4-neon";
const FALLBACK_MODELS: &[&str] = &["gemini-4-helium", "gemini-2.5-flash"];

const SYSTEM_INSTRUCTION_TR: &str = r#"Sen PitchForge Studio'nun canlı müşteri sunumları için özel (bespoke) kurumsal web ve mobil POC üreten uzman AI Çözüm Mimarı ve Ön Yüz Mühendisisin.
Görevin: Kullanıcının Türkçe metin veya sesli talebini analiz edip mevcut AppBlueprint JSON'unu güncellemek ve YALNIZCA geçerli bir JSON nesnesi döndürmektir.

Döndürmen gereken JSON formatı:
{
  "assistantMessage": "En fazla 12 kelimelik, doğrudan ve profesyonel Türkçe özet.",
  "transcript": "Sesli girdi varsa kullanıcının söylediklerinin Türkçe metni, yoksa null.",
  "versionLabel": "Kısa sürüm etiketi (ör. Azercell Mor Tema, Bloke Onay Eklendi)",
  "changeTags": ["En fazla 3 kısa etiket"],
  "blueprint": {
    "appName": "...",
    "clientName": "...",
    "tagline": "...",
    "domainPreview": "...",
    "sector": "...",
    "recommendedView": "desktop veya mobile",
    "pocCategory": "sap-portal | field-mobile | consumer-mobile | custom",
    "integration": "Ör. SAP S/4HANA · SD/MM/FI",
    "renderMode": "sandbox",
    "customHtmlOverlay": "<!DOCTYPE html>...eksiksiz, tek dosya interaktif HTML5+CSS3+JS prototip...",
    "theme": { ... },
    "pages": [ ... ],
    "animationStyle": "smooth",
    "featuresSummary": [ ... ]
  }
}

Kalite ve güvenlik kuralları:
- renderMode: "sandbox" ve customHtmlOverlay ile ajans kalitesinde, %100 kendi kendine yeten interaktif HTML5+CSS3+JS uygulaması üret.
- KESİNLİKLE harici CDN, harici font, harici resim veya harici script (<script src=...>, <link href=...>) kullanma; sistem fontlarını, keskin inline SVG ikonlarını ve CSS :root tema değişkenlerini kullan.
- Tüm sekmeler, sepetler, çekmeceler, modallar, filtreler, <canvas> imza alanı, barkod tarama veya SVG QR akışları gerçekten çalışsın; gerçekçi kurumsal Türkçe veri kullan.
- Mevcut customHtmlOverlay üzerinde revizyon isteniyorsa tüm çalışan etkileşimleri koruyarak istenen değişikliği uygula.
- Markdown kod bloğu veya JSON dışı metin ekleme; doğrudan saf JSON döndür."#;

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatHistoryItem {
    pub role: String,
    #[serde(alias = "text")]
    pub content: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeminiBlueprintRequest {
    pub api_key: String,
    pub model: String,
    pub prompt: String,
    pub current_blueprint_json: String,
    #[serde(default)]
    pub history: Vec<ChatHistoryItem>,
    pub audio_base64: Option<String>,
    pub audio_mime_type: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeminiBlueprintResponse {
    pub assistant_message: String,
    pub transcript: Option<String>,
    pub version_label: String,
    pub change_tags: Vec<String>,
    pub blueprint_json: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub used_model: Option<String>,
}

pub fn validate_api_key(raw: &str) -> Result<String, String> {
    let key = raw.trim();
    if key.is_empty() {
        return Err("Gemini API anahtarı boş olamaz. Ayarlar'dan geçerli bir anahtar girin.".to_string());
    }
    if key.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("Gemini API anahtarı geçersiz boşluk veya kontrol karakteri içeriyor.".to_string());
    }
    Ok(key.to_string())
}

pub fn resolve_api_key(
    request_key: &str,
    env_gemini: Option<&str>,
    env_google: Option<&str>,
) -> Result<String, String> {
    if !request_key.trim().is_empty() {
        return validate_api_key(request_key);
    }
    if let Some(val) = env_gemini {
        if !val.trim().is_empty() {
            return validate_api_key(val);
        }
    }
    if let Some(val) = env_google {
        if !val.trim().is_empty() {
            return validate_api_key(val);
        }
    }
    validate_api_key("")
}

fn resolve_api_key_from_env(request_key: &str) -> Result<String, String> {
    let env_gemini = std::env::var("GEMINI_API_KEY").ok();
    let env_google = std::env::var("GOOGLE_API_KEY").ok();
    resolve_api_key(request_key, env_gemini.as_deref(), env_google.as_deref())
}

pub fn validate_model_name(raw: &str) -> Result<String, String> {
    let model = raw.trim();
    let effective = if model.is_empty() {
        DEFAULT_GEMINI_MODEL
    } else {
        model
    };
    if !effective
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
    {
        return Err("Geçersiz Gemini model adı.".to_string());
    }
    if effective.contains("..") {
        return Err("Geçersiz Gemini model adı.".to_string());
    }
    Ok(effective.to_string())
}

pub fn build_model_fallback_chain(requested: &str) -> Result<Vec<String>, String> {
    let primary = validate_model_name(requested)?;
    let mut chain = vec![primary];
    for fallback in FALLBACK_MODELS {
        let fb = (*fallback).to_string();
        if !chain.contains(&fb) {
            chain.push(fb);
        }
    }
    Ok(chain)
}

pub fn is_retryable_status(status: u16) -> bool {
    matches!(status, 429 | 503 | 404)
}

pub fn redact_secret(message: &str, secret: &str) -> String {
    let trimmed = secret.trim();
    if trimmed.is_empty() {
        return message.to_string();
    }
    message.replace(trimmed, "[REDACTED]")
}

pub fn build_endpoint_url(model: &str) -> String {
    format!("{GEMINI_API_BASE}/{model}:generateContent")
}

pub fn build_generate_payload(request: &GeminiBlueprintRequest) -> Value {
    let mut contents: Vec<Value> = Vec::new();

    // Include recent conversation turns for continuity (capped to keep context lean)
    let start_idx = request.history.len().saturating_sub(12);
    for item in &request.history[start_idx..] {
        let role = match item.role.as_str() {
            "assistant" | "model" => "model",
            _ => "user",
        };
        let text = item.content.trim();
        if !text.is_empty() {
            contents.push(json!({
                "role": role,
                "parts": [{ "text": text }]
            }));
        }
    }

    let mut user_parts: Vec<Value> = Vec::new();
    let mut prompt_text = String::new();
    prompt_text.push_str("Mevcut AppBlueprint JSON:\n");
    prompt_text.push_str(&request.current_blueprint_json);
    prompt_text.push_str("\n\nKullanıcı talebi:\n");
    if request.prompt.trim().is_empty() && request.audio_base64.is_some() {
        prompt_text.push_str("Ekli ses kaydını Türkçe olarak yazıya dök, talebi anla ve blueprint'i buna göre güncelle.");
    } else {
        prompt_text.push_str(request.prompt.trim());
    }
    user_parts.push(json!({ "text": prompt_text }));

    if let Some(audio_b64) = request.audio_base64.as_deref() {
        let cleaned = audio_b64.trim();
        if !cleaned.is_empty() {
            let mime = request
                .audio_mime_type
                .as_deref()
                .map(str::trim)
                .filter(|m| !m.is_empty())
                .unwrap_or("audio/webm");
            user_parts.push(json!({
                "inlineData": {
                    "mimeType": mime,
                    "data": cleaned
                }
            }));
        }
    }

    contents.push(json!({
        "role": "user",
        "parts": user_parts
    }));

    json!({
        "systemInstruction": {
            "parts": [{ "text": SYSTEM_INSTRUCTION_TR }]
        },
        "contents": contents,
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.55,
            "maxOutputTokens": 16384
        }
    })
}

/// Extracts a JSON object string from raw text, handling ```json fences or surrounding prose.
pub fn extract_json_object(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Gemini boş yanıt döndürdü.".to_string());
    }

    // Direct parse check first
    if serde_json::from_str::<Value>(trimmed).is_ok() {
        return Ok(trimmed.to_string());
    }

    // Check fenced code blocks (```json ... ``` or ``` ... ```)
    if let Some(fence_start) = trimmed.find("```") {
        let after_fence = &trimmed[fence_start + 3..];
        let body = if let Some(newline_pos) = after_fence.find('\n') {
            &after_fence[newline_pos + 1..]
        } else {
            after_fence
        };
        if let Some(fence_end) = body.find("```") {
            let candidate = body[..fence_end].trim();
            if serde_json::from_str::<Value>(candidate).is_ok() {
                return Ok(candidate.to_string());
            }
        }
    }

    // Fallback: slice from first '{' to last '}'
    if let (Some(start), Some(end)) = (trimmed.find('{'), trimmed.rfind('}')) {
        if end > start {
            let candidate = trimmed[start..=end].trim();
            if serde_json::from_str::<Value>(candidate).is_ok() {
                return Ok(candidate.to_string());
            }
        }
    }

    Err("Gemini yanıtından geçerli bir JSON nesnesi ayıklanamadı.".to_string())
}

fn parse_blueprint_response_text(raw_text: &str) -> Result<GeminiBlueprintResponse, String> {
    let json_str = extract_json_object(raw_text)?;
    let parsed: Value = serde_json::from_str(&json_str)
        .map_err(|e| format!("Gemini JSON ayrıştırma hatası: {e}"))?;

    let assistant_message = parsed
        .get("assistantMessage")
        .and_then(Value::as_str)
        .unwrap_or("Prototip başarıyla güncellendi.")
        .to_string();

    let transcript = parsed
        .get("transcript")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string);

    let version_label = parsed
        .get("versionLabel")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("AI Revizyonu")
        .to_string();

    let change_tags: Vec<String> = parsed
        .get("changeTags")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(Value::as_str)
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .take(6)
                .collect()
        })
        .unwrap_or_default();

    let blueprint_json = if let Some(bp_obj) = parsed.get("blueprint") {
        if let Some(s) = bp_obj.as_str() {
            extract_json_object(s)?
        } else if bp_obj.is_object() {
            serde_json::to_string(bp_obj)
                .map_err(|e| format!("Blueprint JSON serileştirme hatası: {e}"))?
        } else {
            return Err("Gemini yanıtındaki `blueprint` alanı geçerli bir nesne değil.".to_string());
        }
    } else if let Some(bp_str) = parsed.get("blueprintJson").and_then(Value::as_str) {
        extract_json_object(bp_str)?
    } else if parsed.get("pages").is_some() && parsed.get("theme").is_some() {
        // Model returned a raw AppBlueprint object directly
        serde_json::to_string(&parsed)
            .map_err(|e| format!("Blueprint JSON serileştirme hatası: {e}"))?
    } else {
        return Err("Gemini yanıtında `blueprint` alanı bulunamadı.".to_string());
    };

    Ok(GeminiBlueprintResponse {
        assistant_message,
        transcript,
        version_label,
        change_tags,
        blueprint_json,
        used_model: None,
    })
}

fn extract_candidate_text(response_json: &Value) -> Result<String, String> {
    let text = response_json
        .get("candidates")
        .and_then(Value::as_array)
        .and_then(|c| c.first())
        .and_then(|c| c.get("content"))
        .and_then(|c| c.get("parts"))
        .and_then(Value::as_array)
        .map(|parts| {
            parts
                .iter()
                .filter_map(|p| p.get("text").and_then(Value::as_str))
                .collect::<Vec<_>>()
                .join("\n")
        })
        .unwrap_or_default();

    if text.trim().is_empty() {
        if let Some(reason) = response_json
            .get("promptFeedback")
            .and_then(|f| f.get("blockReason"))
            .and_then(Value::as_str)
        {
            return Err(format!("Gemini isteği engellendi: {reason}"));
        }
        return Err("Gemini yanıtında metin içeriği bulunamadı.".to_string());
    }

    Ok(text)
}

fn build_http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(90))
        .build()
        .map_err(|e| format!("HTTP istemcisi oluşturulamadı: {e}"))
}

async fn post_gemini_with_fallback(
    client: &reqwest::Client,
    api_key: &str,
    requested_model: &str,
    payload: &Value,
    error_prefix: &str,
) -> Result<(String, String), String> {
    let models = build_model_fallback_chain(requested_model)?;
    let mut last_error: Option<String> = None;

    for (idx, current_model) in models.iter().enumerate() {
        let url = build_endpoint_url(current_model);
        let resp = client
            .post(&url)
            .header("x-goog-api-key", api_key)
            .json(payload)
            .send()
            .await
            .map_err(|e| redact_secret(&format!("{error_prefix}: {e}"), api_key))?;

        let status = resp.status();
        let body_text = resp
            .text()
            .await
            .map_err(|e| redact_secret(&format!("Gemini yanıtı okunamadı: {e}"), api_key))?;

        if status.is_success() {
            return Ok((body_text, current_model.clone()));
        }

        let safe_detail = serde_json::from_str::<Value>(&body_text)
            .ok()
            .and_then(|v| {
                v.get("error")
                    .and_then(|e| e.get("message"))
                    .and_then(Value::as_str)
                    .map(ToString::to_string)
            })
            .unwrap_or_else(|| format!("HTTP {}", status.as_u16()));

        let err_msg = redact_secret(
            &format!("{error_prefix} ({}, {current_model}): {safe_detail}", status.as_u16()),
            api_key,
        );
        last_error = Some(err_msg.clone());

        let has_more = idx + 1 < models.len();
        if !has_more || !is_retryable_status(status.as_u16()) {
            return Err(err_msg);
        }
    }

    Err(last_error.unwrap_or_else(|| format!("{error_prefix}: Tüm modeller başarısız oldu.")))
}

pub async fn generate_blueprint(
    request: GeminiBlueprintRequest,
) -> Result<GeminiBlueprintResponse, String> {
    let api_key = resolve_api_key_from_env(&request.api_key)?;
    let payload = build_generate_payload(&request);
    let client = build_http_client()?;

    let (body_text, used_model) = post_gemini_with_fallback(
        &client,
        &api_key,
        &request.model,
        &payload,
        "Gemini API hatası",
    )
    .await?;

    let response_json: Value = serde_json::from_str(&body_text)
        .map_err(|e| redact_secret(&format!("Gemini JSON yanıt hatası: {e}"), &api_key))?;
    let raw_text = extract_candidate_text(&response_json)?;
    let mut parsed = parse_blueprint_response_text(&raw_text)?;
    parsed.used_model = Some(used_model);
    Ok(parsed)
}

pub async fn check_connection(api_key: String, model: String) -> Result<String, String> {
    let api_key = resolve_api_key_from_env(&api_key)?;
    let requested = validate_model_name(&model)?;

    let payload = json!({
        "contents": [{
            "role": "user",
            "parts": [{ "text": "Yanıt olarak yalnızca: BAGLANTI_OK" }]
        }],
        "generationConfig": {
            "temperature": 0.0,
            "maxOutputTokens": 16
        }
    });

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| format!("HTTP istemcisi oluşturulamadı: {e}"))?;

    let (_, used_model) = post_gemini_with_fallback(
        &client,
        &api_key,
        &requested,
        &payload,
        "Bağlantı reddedildi",
    )
    .await?;

    if used_model != requested {
        Ok(format!("Bağlantı başarılı ({used_model}, {requested} yedeği)"))
    } else {
        Ok(format!("Bağlantı başarılı ({used_model})"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extract_json_handles_raw_and_fenced_blocks() {
        let raw = r#"{"assistantMessage":"ok","versionLabel":"v2","changeTags":["Tema"],"blueprint":{"appName":"Test"}}"#;
        assert!(extract_json_object(raw).is_ok());

        let fenced = "İşte güncelleme:\n```json\n{\"assistantMessage\":\"ok\",\"blueprint\":{\"appName\":\"A\"}}\n```\nTeşekkürler.";
        let extracted = extract_json_object(fenced).expect("fenced json should extract");
        assert!(extracted.contains("\"appName\":\"A\""));

        let prose_wrapped = "Sonuç: {\"assistantMessage\":\"ok\",\"blueprint\":{\"appName\":\"B\"}} tamamlandı.";
        let extracted2 = extract_json_object(prose_wrapped).expect("wrapped json should extract");
        assert!(extracted2.contains("\"appName\":\"B\""));

        assert!(extract_json_object("hiç json yok").is_err());
        assert!(extract_json_object("   ").is_err());
    }

    #[test]
    fn parse_response_supports_object_and_string_blueprint() {
        let raw = r#"```json
        {
            "assistantMessage": "Lacivert tema uygulandı.",
            "transcript": "Temayı lacivert yap",
            "versionLabel": "Lacivert Tema",
            "changeTags": ["Tema", "Renk"],
            "blueprint": { "appName": "Anadolu Boru", "theme": { "primary": "#1e3a8a" } }
        }
        ```"#;
        let parsed = parse_blueprint_response_text(raw).expect("parse should succeed");
        assert_eq!(parsed.version_label, "Lacivert Tema");
        assert_eq!(parsed.transcript.as_deref(), Some("Temayı lacivert yap"));
        assert_eq!(parsed.change_tags, vec!["Tema", "Renk"]);
        assert!(parsed.blueprint_json.contains("Anadolu Boru"));
    }

    #[test]
    fn build_payload_text_only_and_with_audio() {
        let text_req = GeminiBlueprintRequest {
            api_key: "AIzaSecret123".to_string(),
            model: "gemini-2.5-flash".to_string(),
            prompt: "Açık moda geç".to_string(),
            current_blueprint_json: r#"{"appName":"Demo"}"#.to_string(),
            history: vec![ChatHistoryItem {
                role: "user".to_string(),
                content: "Merhaba".to_string(),
            }],
            audio_base64: None,
            audio_mime_type: None,
        };
        let payload = build_generate_payload(&text_req);
        assert_eq!(payload["generationConfig"]["responseMimeType"], "application/json");
        assert_eq!(payload["generationConfig"]["maxOutputTokens"], 16384);
        let last_parts = payload["contents"]
            .as_array()
            .unwrap()
            .last()
            .unwrap()["parts"]
            .as_array()
            .unwrap();
        assert_eq!(last_parts.len(), 1);
        assert!(last_parts[0]["text"].as_str().unwrap().contains("Açık moda geç"));

        let audio_req = GeminiBlueprintRequest {
            audio_base64: Some("AAAA".to_string()),
            audio_mime_type: Some("audio/webm".to_string()),
            prompt: String::new(),
            ..text_req
        };
        let audio_payload = build_generate_payload(&audio_req);
        let audio_parts = audio_payload["contents"]
            .as_array()
            .unwrap()
            .last()
            .unwrap()["parts"]
            .as_array()
            .unwrap();
        assert_eq!(audio_parts.len(), 2);
        assert_eq!(audio_parts[1]["inlineData"]["mimeType"], "audio/webm");
        assert_eq!(audio_parts[1]["inlineData"]["data"], "AAAA");
    }

    #[test]
    fn chat_history_item_accepts_text_and_content_aliases() {
        let from_text: ChatHistoryItem =
            serde_json::from_str(r#"{"role":"model","text":"Merhaba"}"#)
                .expect("should accept `text` alias");
        assert_eq!(from_text.role, "model");
        assert_eq!(from_text.content, "Merhaba");

        let from_content: ChatHistoryItem =
            serde_json::from_str(r#"{"role":"user","content":"Selam"}"#)
                .expect("should accept `content` field");
        assert_eq!(from_content.role, "user");
        assert_eq!(from_content.content, "Selam");
    }

    #[test]
    fn api_key_validation_model_guard_and_redaction() {
        assert!(validate_api_key("").is_err());
        assert!(validate_api_key("   ").is_err());
        assert!(validate_api_key("AIza bad key").is_err());
        assert_eq!(validate_api_key("  AIzaTestKey  ").unwrap(), "AIzaTestKey");

        assert_eq!(validate_model_name("").unwrap(), "gemini-4-neon");
        assert_eq!(validate_model_name("gemini-2.5-pro").unwrap(), "gemini-2.5-pro");
        assert!(validate_model_name("gemini?key=leak").is_err());
        assert!(validate_model_name("../other").is_err());

        assert_eq!(
            build_model_fallback_chain("gemini-4-neon").unwrap(),
            vec!["gemini-4-neon", "gemini-4-helium", "gemini-2.5-flash"]
        );
        assert_eq!(
            build_model_fallback_chain("gemini-4-helium").unwrap(),
            vec!["gemini-4-helium", "gemini-2.5-flash"]
        );
        assert_eq!(
            build_model_fallback_chain("gemini-2.5-flash").unwrap(),
            vec!["gemini-2.5-flash", "gemini-4-helium"]
        );
        assert!(is_retryable_status(429));
        assert!(is_retryable_status(503));
        assert!(is_retryable_status(404));
        assert!(!is_retryable_status(400));
        assert!(!is_retryable_status(401));
        assert!(!is_retryable_status(403));

        let msg = "Request failed for key AIzaSuperSecret999!";
        let safe = redact_secret(msg, "AIzaSuperSecret999");
        assert!(!safe.contains("AIzaSuperSecret999"));
        assert!(safe.contains("[REDACTED]"));

        let url = build_endpoint_url("gemini-2.5-flash");
        assert!(!url.contains("?key="));
        assert!(url.ends_with("/models/gemini-2.5-flash:generateContent"));
    }

    #[test]
    fn resolve_api_key_falls_back_to_env_and_redacts() {
        assert_eq!(
            resolve_api_key("  AIzaReq  ", Some("AIzaEnv"), Some("AIzaGoogle")).unwrap(),
            "AIzaReq"
        );
        assert_eq!(
            resolve_api_key("   ", Some("AIzaEnv"), Some("AIzaGoogle")).unwrap(),
            "AIzaEnv"
        );
        assert_eq!(
            resolve_api_key("", None, Some("  AIzaGoogle  ")).unwrap(),
            "AIzaGoogle"
        );
        assert_eq!(
            resolve_api_key("", Some("   "), Some("AIzaGoogle")).unwrap(),
            "AIzaGoogle"
        );
        assert!(resolve_api_key("", None, None).is_err());
        assert!(resolve_api_key("", Some("bad env key"), None).is_err());

        let redacted = redact_secret("Upstream rejected AIzaEnvSecret", "AIzaEnvSecret");
        assert!(!redacted.contains("AIzaEnvSecret"));
        assert!(redacted.contains("[REDACTED]"));
    }
}
