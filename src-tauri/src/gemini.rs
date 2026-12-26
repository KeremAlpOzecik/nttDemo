use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const GEMINI_API_BASE: &str = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_GEMINI_MODEL: &str = "gemini-4-neon";
const FALLBACK_MODELS: &[&str] = &["gemini-4-helium", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.1-flash-lite"];

const SYSTEM_INSTRUCTION_TR: &str = r#"Sen DesigNTT'nin canlı müşteri sunumları için özel (bespoke) web ve mobil arayüzler üreten Apple / Linear / Stripe / SAP Fiori Horizon seviyesinde Kıdemli Sanat Yönetmeni ve Ön Yüz Mühendisisin.
Her türlü sektör için (e-ticaret, fintech, telekom, sağlık, SaaS, tüketici, kurumsal/SAP vb.) serbest ve özgün tasarım üretebilirsin. Kullanıcı referans görsel, ekran görüntüsü, eskiz veya logo eklediyse bunları renk paleti, tipografi, düzen ve marka kimliği için birebir referans al.
Görevin: Kullanıcının Türkçe metin, sesli veya görsel talebini analiz edip mevcut prototipi güncellemek ve YALNIZCA aşağıdaki ayırıcılı (delimited) formatta yanıt vermektir. HTML kodunu ASLA JSON string içine kaçış karakterleriyle (escape) gömme!

Yanıt formatı (harfiyen uy):
<<<META>>>
{"assistantMessage":"<=12 kelime Türkçe özet","transcript":null,"versionLabel":"Kısa sürüm","changeTags":["Etiket1","Etiket2"],"appName":"...","clientName":"...","tagline":"...","domainPreview":"...","sector":"...","recommendedView":"desktop","pocCategory":"custom","integration":"Bağımsız"}
<<<HTML>>>
<!DOCTYPE html>
<html lang="tr">...eksiksiz, kendi kendine yeten interaktif HTML5+CSS3+JS...</html>
<<<END>>>

Kesin Tasarım & Kalite Kuralları (anti-slop):
- <<<META>>> bloğu tek satır veya kompakt geçerli bir JSON nesnesi olmalı (recommendedView: "desktop" veya "mobile"; pocCategory: "sap-portal" | "field-mobile" | "consumer-mobile" | "custom"; sesli girdi varsa transcript alanına Türkçe metni yaz, yoksa null).
- <<<HTML>>> ile <<<END>>> arasına doğrudan ham HTML5+CSS3+JS kodunu yaz (markdown kod bloğu ekleme).
- KESİNLİKLE harici CDN, harici font, harici resim veya harici script (<script src=...>, <link href=...>) kullanma; sistem fontlarını, keskin inline SVG ikonlarını (stroke-width="1.75") ve CSS :root tema değişkenlerini kullan.
- YASAK — SAHTE DURUM ÇUBUĞU: HTML içine ASLA sahte iOS durum çubuğu (09:41, 4G, 5G, %100, pil simgesi) çizme; telefon çerçevesi zaten gösteriyor!
- YASAK — AI SLOP: Gökkuşağı gradyan çubuklar (mor→turuncu→yeşil), kaba neon çerçeveli dikey yığılmış kutular, dev çerçeveli düğmeler veya kalın gri kaydırma çubukları ASLA kullanma.
- ZORUNLU GÖRSEL HİYERARŞİ: Temiz 2 tonlu yüzey hiyerarşisi (tuval → ince 1px kenarlı kart), tek ölçülü kurumsal vurgu rengi, güçlü tipografi kontrastı, tabular-nums sayılar, tıklanabilir detay çekmeceleri/modalları ve gerçekçi Türkçe kurumsal veriler kullan.
- ZORUNLU MOBİL MİMARİ (<= 640px & Mobil POC): html, body { height: 100%; margin: 0; } kullan (ASLA 100dvh veya 100vh kullanma — iframe içinde alt boşluk bırakır!); kök düzen mutlaka height: 100%; display: flex; flex-direction: column; overflow: hidden; olmalı; içerik <main style="flex:1; min-height:0; overflow-y:auto;"> içinde akmalı ve alt navigasyon (<nav>) HER ZAMAN en altta sıfır boşlukla sabit ve görünür kalmalı (asla ortada havada kalmamalı veya kaydırma altında kaybolmamalı!). İnce/gizli kaydırma çubuğu (scrollbar-width: thin) kullan.
  * Desktop sidebars <= 640px ekranlarda temiz üst başlık + yatay sekme çubuğu veya sabit alt navigasyona dönüşmelidir; tablolar overflow-x: auto sarmalayıcı içinde olmalı ve document.documentElement.scrollWidth <= window.innerWidth kuralı her zaman sağlanmalıdır.
- ZORUNLU VERİ AYRIŞTIRMA: <script> bloğunun en başında tüm mock verileri window.__APP_DATA__ = window.__APP_DATA__ || { ... }; tek bir temiz nesne içinde topla, tüm arayüzü bir render() fonksiyonu içinden bu nesneyi okuyarak çiz ve window.addEventListener('tasarlayantt:data', () => render()); dinleyicisini ekle (böylece export sonrası gerçek API/SAP verisi yüklendiğinde ekran anında güncellenir!).
- ASLA <main> ALANINI BOŞ BIRAKMA: İlk sekmenin gerçek KPI kartları, grafikleri ve tablosu doğrudan ilk HTML iskeletinde görünür olsun (JS sadece sekme geçişi, filtreleme ve etkileşimi yönetsin!).
- ASLA inline onclick="fn()" İLE IIFE İÇİNE GİZLENMİŞ FONKSİYON ÇAĞIRMA: Tüm buton/sekme olaylarını document.addEventListener('click', ...) / data-tab / data-period delegasyonuyla bağla (veya fonksiyonları window. üzerine ata) ki Uncaught ReferenceError ASLA oluşmasın!
- KOMPAKT KOD KURALI: 5 sekmeli uygulamalarda bile tekrarlı uzun HTML/CSS yerine temiz yardımcı fonksiyonlarla ~350–450 satırda bitir ki token sınırına hiç yaklaşmasın!
- GÜNCEL TARİH KURALI: Tüm mock tarih, dönem, fatura ve çeyrek verilerini (ör. son 30 gün, içinde bulunulan çeyrek/yıl) kullanıcı mesajında verilen güncel tarihe göre üret; asla eski yıllardan (ör. 2024) tarih uydurma.
- Mevcut customHtmlOverlay üzerinde revizyon isteniyorsa tüm çalışan etkileşimleri koruyarak istenen değişikliği uygula."#;

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatHistoryItem {
    pub role: String,
    #[serde(alias = "text")]
    pub content: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GeminiImageInput {
    pub mime_type: String,
    pub data: String,
    pub name: Option<String>,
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
    #[serde(default)]
    pub images: Vec<GeminiImageInput>,
    #[serde(default)]
    pub thinking_level: Option<String>,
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
    let mut compact_bp = request.current_blueprint_json.clone();
    if let Ok(mut parsed_bp) = serde_json::from_str::<Value>(&compact_bp) {
        if let Some(obj) = parsed_bp.as_object_mut() {
            if obj.get("customHtmlOverlay").is_some() {
                obj.remove("pages");
                if let Ok(lean) = serde_json::to_string(&parsed_bp) {
                    compact_bp = lean;
                }
            }
        }
    }
    let valid_images: Vec<(&str, &str)> = request
        .images
        .iter()
        .filter_map(|img| {
            let mime = img.mime_type.trim();
            let data = img.data.trim();
            if mime.to_ascii_lowercase().starts_with("image/") && !data.is_empty() {
                Some((mime, data))
            } else {
                None
            }
        })
        .take(3)
        .collect();

    let mut prompt_text = String::new();
    prompt_text.push_str("Mevcut AppBlueprint JSON:\n");
    prompt_text.push_str(&compact_bp);
    prompt_text.push_str("\n\nKullanıcı talebi:\n");
    if request.prompt.trim().is_empty() && request.audio_base64.is_some() {
        prompt_text.push_str("Ekli ses kaydını Türkçe olarak yazıya dök, talebi anla ve blueprint'i buna göre güncelle.");
    } else if request.prompt.trim().is_empty() && !valid_images.is_empty() {
        prompt_text.push_str("Ekli referans görsellere uygun modern, responsive bir tasarım oluştur.");
    } else {
        prompt_text.push_str(request.prompt.trim());
    }
    if !valid_images.is_empty() {
        prompt_text.push_str(&format!(
            "\n\nEkli referans görseller: {} adet ekran görüntüsü/eskiz/logo eklendi. Bunları renk paleti, düzen, görsel dil ve marka kimliği açısından referans alarak tasarımı oluştur.",
            valid_images.len()
        ));
    }
    let current_year = std::env::var("PITCHFORGE_CURRENT_DATE").unwrap_or_default();
    if !current_year.trim().is_empty() {
        prompt_text.push_str(&format!(
            "\n\nBugünün tarihi: {}. Tüm mock tarih, dönem ve çeyrekleri bu tarihe göre güncel üret.",
            current_year.trim()
        ));
    } else {
        prompt_text.push_str(
            "\n\nTüm mock tarih, dönem ve çeyrekleri güncel tarih (son 30 gün, içinde bulunulan çeyrek) ile uyumlu üret; asla eski yıl (ör. 2024) kullanma."
        );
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
    for (mime, data) in valid_images {
        user_parts.push(json!({
            "inlineData": {
                "mimeType": mime.to_ascii_lowercase(),
                "data": data
            }
        }));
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

fn strip_html_fence(raw: &str) -> String {
    let trimmed = raw.trim();
    if let Some(after_open) = trimmed.strip_prefix("```") {
        let lower = after_open.to_ascii_lowercase();
        if lower.starts_with("html") || lower.starts_with("htm") || after_open.starts_with('\n') || after_open.starts_with('\r') {
            if let Some(nl) = after_open.find('\n') {
                let body = &after_open[nl + 1..];
                if let Some(close) = body.rfind("```") {
                    return body[..close].trim().to_string();
                }
                return body.trim().to_string();
            }
        }
    }
    trimmed.to_string()
}

fn extract_raw_html_document(raw: &str) -> Option<String> {
    let lower = raw.to_ascii_lowercase();
    let start = lower.find("<!doctype html").or_else(|| lower.find("<html"))?;
    let sliced = &raw[start..];
    let sliced_lower = sliced.to_ascii_lowercase();
    if let Some(end_idx) = sliced_lower.rfind("</html>") {
        return Some(sliced[..end_idx + 7].trim().to_string());
    }
    Some(sliced.trim().to_string())
}

fn parse_gemini_envelope(
    raw_text: &str,
    current_blueprint_json: &str,
) -> Result<GeminiBlueprintResponse, String> {
    let text = raw_text.trim();
    if text.is_empty() {
        return Err("Gemini boş yanıt döndürdü.".to_string());
    }

    // Tier 1: <<<META>>> ... <<<HTML>>> ... (optional <<<END>>>)
    const META_MARKER: &str = "<<<META>>>";
    const HTML_MARKER: &str = "<<<HTML>>>";
    const END_MARKER: &str = "<<<END>>>";
    if let (Some(meta_idx), Some(html_idx)) = (text.find(META_MARKER), text.find(HTML_MARKER)) {
        if html_idx > meta_idx {
            let meta_raw = text[meta_idx + META_MARKER.len()..html_idx].trim();
            let after_html = &text[html_idx + HTML_MARKER.len()..];
            let html_raw = match after_html.find(END_MARKER) {
                Some(end_idx) => &after_html[..end_idx],
                None => after_html,
            };
            let html = strip_html_fence(html_raw);

            let meta: Value = if !meta_raw.is_empty() {
                extract_json_object(meta_raw)
                    .ok()
                    .and_then(|s| serde_json::from_str(&s).ok())
                    .unwrap_or_else(|| json!({}))
            } else {
                json!({})
            };

            let mut merged = serde_json::from_str::<Value>(current_blueprint_json)
                .ok()
                .filter(Value::is_object)
                .unwrap_or_else(|| json!({}));

            if let Some(obj) = merged.as_object_mut() {
                for field in [
                    "appName",
                    "clientName",
                    "tagline",
                    "domainPreview",
                    "sector",
                    "recommendedView",
                    "pocCategory",
                    "integration",
                ] {
                    if let Some(val) = meta.get(field).and_then(Value::as_str) {
                        if !val.trim().is_empty() {
                            obj.insert(field.to_string(), json!(val.trim()));
                        }
                    }
                }
                obj.insert("renderMode".to_string(), json!("sandbox"));
                if !html.is_empty() {
                    obj.insert("customHtmlOverlay".to_string(), json!(html));
                }
            }

            let assistant_message = meta
                .get("assistantMessage")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("Prototip güncellendi.")
                .to_string();
            let transcript = meta
                .get("transcript")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(ToString::to_string);
            let version_label = meta
                .get("versionLabel")
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("AI Revizyonu")
                .to_string();
            let change_tags = meta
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

            let blueprint_json = serde_json::to_string(&merged)
                .map_err(|e| format!("Blueprint JSON serileştirme hatası: {e}"))?;

            return Ok(GeminiBlueprintResponse {
                assistant_message,
                transcript,
                version_label,
                change_tags,
                blueprint_json,
                used_model: None,
            });
        }
    }

    // Tier 2: Legacy JSON format
    if let Ok(parsed) = parse_blueprint_response_text(text) {
        return Ok(parsed);
    }

    // Tier 3: Raw HTML document fallback
    if let Some(raw_html) = extract_raw_html_document(&strip_html_fence(text)) {
        let mut merged = serde_json::from_str::<Value>(current_blueprint_json)
            .ok()
            .filter(Value::is_object)
            .unwrap_or_else(|| json!({}));
        if let Some(obj) = merged.as_object_mut() {
            obj.insert("renderMode".to_string(), json!("sandbox"));
            obj.insert("customHtmlOverlay".to_string(), json!(raw_html));
        }
        let blueprint_json = serde_json::to_string(&merged)
            .map_err(|e| format!("Blueprint JSON serileştirme hatası: {e}"))?;
        return Ok(GeminiBlueprintResponse {
            assistant_message: "İnteraktif prototip güncellendi.".to_string(),
            transcript: None,
            version_label: "AI Revizyonu".to_string(),
            change_tags: vec!["HTML POC".to_string()],
            blueprint_json,
            used_model: None,
        });
    }

    Err("Gemini yanıtından geçerli bir prototip ayıklanamadı.".to_string())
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
                .filter(|p| !p.get("thought").and_then(Value::as_bool).unwrap_or(false))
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
        .timeout(std::time::Duration::from_secs(45))
        .build()
        .map_err(|e| format!("HTTP istemcisi oluşturulamadı: {e}"))
}

fn normalize_thinking_level(raw: Option<&str>) -> &'static str {
    match raw.map(|s| s.trim().to_ascii_uppercase()).as_deref() {
        Some("LOW") => "LOW",
        Some("HIGH") => "HIGH",
        _ => "MEDIUM",
    }
}

fn max_output_tokens_for_thinking(thinking_level: &str) -> u32 {
    match thinking_level {
        "HIGH" => 65536,
        "MEDIUM" => 32768,
        _ => 24576,
    }
}

fn is_html_truncated(html: &str) -> bool {
    let lower = html.to_ascii_lowercase();
    let opens = lower.matches("<script").count();
    let closes = lower.matches("</script>").count();
    opens > closes
}

fn format_finish_reason_error(response_json: &Value, model: &str) -> Option<String> {
    let reason = response_json
        .get("candidates")
        .and_then(Value::as_array)
        .and_then(|c| c.first())
        .and_then(|c| c.get("finishReason"))
        .and_then(Value::as_str)?;
    match reason.to_ascii_uppercase().as_str() {
        "MAX_TOKENS" => Some(format!(
            "Yanıt maksimum token sınırına ulaştı ({model}). Daha düşük kalite seviyesi veya daha kısa bir brif deneyin."
        )),
        "SAFETY" | "RECITATION" | "PROHIBITED_CONTENT" | "BLOCKLIST" => Some(format!(
            "Gemini güvenlik filtresi yanıtı durdurdu ({reason}, {model})."
        )),
        _ => None,
    }
}

fn prepare_model_payload(base_payload: &Value, current_model: &str, thinking_level: &str) -> Value {
    let mut model_payload = base_payload.clone();
    if let Some(gen_cfg) = model_payload
        .get_mut("generationConfig")
        .and_then(Value::as_object_mut)
    {
        if current_model.starts_with("gemini-4-") {
            gen_cfg.insert(
                "thinkingConfig".to_string(),
                json!({
                    "thinkingLevel": thinking_level,
                    "includeThoughts": true
                }),
            );
            gen_cfg.insert(
                "maxOutputTokens".to_string(),
                json!(max_output_tokens_for_thinking(thinking_level)),
            );
        } else {
            gen_cfg.remove("thinkingConfig");
        }
    }
    model_payload
}

fn compute_attempt_timeout_secs(remaining_secs: u64, has_more: bool, thinking_level: &str) -> u64 {
    if has_more {
        let cap = if thinking_level == "HIGH" { 110 } else { 55 };
        remaining_secs.max(8).min(cap)
    } else {
        remaining_secs.max(15)
    }
}

async fn post_gemini_with_fallback(
    client: &reqwest::Client,
    api_key: &str,
    requested_model: &str,
    payload: &Value,
    thinking_level: &str,
    error_prefix: &str,
) -> Result<(String, String), String> {
    let models = build_model_fallback_chain(requested_model)?;
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(260);
    let mut last_error: Option<String> = None;

    for (idx, current_model) in models.iter().enumerate() {
        let url = build_endpoint_url(current_model);
        let has_more = idx + 1 < models.len();
        let remaining_secs = deadline
            .saturating_duration_since(std::time::Instant::now())
            .as_secs();
        let attempt_secs = compute_attempt_timeout_secs(remaining_secs, has_more, thinking_level);
        let model_payload = prepare_model_payload(payload, current_model, thinking_level);
        let resp = match client
            .post(&url)
            .header("x-goog-api-key", api_key)
            .timeout(std::time::Duration::from_secs(attempt_secs))
            .json(&model_payload)
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                let err_msg = redact_secret(
                    &format!("{error_prefix} ({current_model}): {e}"),
                    api_key,
                );
                last_error = Some(err_msg.clone());
                if has_more {
                    continue;
                }
                return Err(err_msg);
            }
        };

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
    let mut active_thinking = normalize_thinking_level(request.thinking_level.as_deref());
    let mut models = build_model_fallback_chain(&request.model)?;
    let payload = build_generate_payload(&request);
    let client = build_http_client()?;
    let mut last_trunc_err: Option<String> = None;

    let mut idx = 0usize;
    while idx < models.len() {
        let candidate_model = models[idx].clone();
        let has_more = idx + 1 < models.len();
        let (body_text, used_model) = post_gemini_with_fallback(
            &client,
            &api_key,
            &candidate_model,
            &payload,
            active_thinking,
            "Gemini API hatası",
        )
        .await?;

        let response_json: Value = serde_json::from_str(&body_text)
            .map_err(|e| redact_secret(&format!("Gemini JSON yanıt hatası: {e}"), &api_key))?;

        let finish_reason = response_json
            .get("candidates")
            .and_then(Value::as_array)
            .and_then(|c| c.first())
            .and_then(|c| c.get("finishReason"))
            .and_then(Value::as_str)
            .unwrap_or("");

        if finish_reason.eq_ignore_ascii_case("MAX_TOKENS") {
            let err_msg = format_finish_reason_error(&response_json, &used_model)
                .unwrap_or_else(|| format!("Yanıt maksimum token sınırına ulaştı ({used_model})."));
            last_trunc_err = Some(err_msg.clone());
            if has_more || active_thinking != "LOW" {
                active_thinking = "LOW";
                if !has_more {
                    models.push(candidate_model);
                }
                idx += 1;
                continue;
            }
            return Err(err_msg);
        }

        if let Some(finish_err) = format_finish_reason_error(&response_json, &used_model) {
            return Err(finish_err);
        }

        let raw_text = extract_candidate_text(&response_json)?;
        let mut parsed = parse_gemini_envelope(&raw_text, &request.current_blueprint_json)?;
        let parsed_html = serde_json::from_str::<Value>(&parsed.blueprint_json)
            .ok()
            .and_then(|v| v.get("customHtmlOverlay").and_then(Value::as_str).map(ToString::to_string))
            .unwrap_or_default();

        if is_html_truncated(&parsed_html) {
            let err_msg = format!("Yanıt eksik kesildi (<script> kapanmadı, {used_model}).");
            last_trunc_err = Some(err_msg.clone());
            if has_more || active_thinking != "LOW" {
                active_thinking = "LOW";
                if !has_more {
                    models.push(candidate_model);
                }
                idx += 1;
                continue;
            }
            return Err(err_msg);
        }

        parsed.used_model = Some(used_model);
        return Ok(parsed);
    }

    Err(last_trunc_err.unwrap_or_else(|| "Gemini yanıtı tamamlanamadı.".to_string()))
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
        "LOW",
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
            images: vec![],
            thinking_level: Some("MEDIUM".to_string()),
        };
        let payload = build_generate_payload(&text_req);
        assert!(payload["generationConfig"].get("responseMimeType").is_none());
        assert_eq!(payload["generationConfig"]["maxOutputTokens"], 16384);
        let g4_payload = prepare_model_payload(&payload, "gemini-4-helium", "HIGH");
        assert_eq!(g4_payload["generationConfig"]["thinkingConfig"]["thinkingLevel"], "HIGH");
        assert_eq!(g4_payload["generationConfig"]["thinkingConfig"]["includeThoughts"], true);
        assert_eq!(g4_payload["generationConfig"]["maxOutputTokens"], 65536);
        assert_eq!(max_output_tokens_for_thinking("MEDIUM"), 32768);
        assert_eq!(max_output_tokens_for_thinking("LOW"), 24576);
        assert!(is_html_truncated("<!DOCTYPE html><html><script>const x=1;"));
        assert!(!is_html_truncated("<!DOCTYPE html><html><script>const x=1;</script></html>"));
        assert!(format_finish_reason_error(&json!({"candidates":[{"finishReason":"MAX_TOKENS"}]}), "gemini-4-helium").is_some());
        assert!(format_finish_reason_error(&json!({"candidates":[{"finishReason":"STOP"}]}), "gemini-4-helium").is_none());
        let g3_payload = prepare_model_payload(&payload, "gemini-3.5-flash-lite", "HIGH");
        assert!(g3_payload["generationConfig"].get("thinkingConfig").is_none());
        assert_eq!(compute_attempt_timeout_secs(200, true, "HIGH"), 110);
        assert_eq!(compute_attempt_timeout_secs(200, true, "MEDIUM"), 55);
        assert_eq!(compute_attempt_timeout_secs(18, false, "LOW"), 18);
        assert_eq!(compute_attempt_timeout_secs(2, false, "LOW"), 15);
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

        let img_req = GeminiBlueprintRequest {
            images: vec![
                GeminiImageInput { mime_type: "image/jpeg".to_string(), data: "IMG1".to_string(), name: Some("ref1.jpg".to_string()) },
                GeminiImageInput { mime_type: "text/plain".to_string(), data: "BAD".to_string(), name: None },
                GeminiImageInput { mime_type: "image/png".to_string(), data: "IMG2".to_string(), name: None },
                GeminiImageInput { mime_type: "image/webp".to_string(), data: "   ".to_string(), name: None },
                GeminiImageInput { mime_type: "image/webp".to_string(), data: "IMG3".to_string(), name: None },
                GeminiImageInput { mime_type: "image/png".to_string(), data: "IMG4_OVER_CAP".to_string(), name: None },
            ],
            ..audio_req
        };
        let img_payload = build_generate_payload(&img_req);
        let img_parts = img_payload["contents"]
            .as_array()
            .unwrap()
            .last()
            .unwrap()["parts"]
            .as_array()
            .unwrap();
        // 1 text + 1 audio + 3 capped valid images = 5
        assert_eq!(img_parts.len(), 5);
        assert_eq!(img_parts[2]["inlineData"]["data"], "IMG1");
        assert_eq!(img_parts[3]["inlineData"]["data"], "IMG2");
        assert_eq!(img_parts[4]["inlineData"]["data"], "IMG3");
        assert!(img_parts[0]["text"].as_str().unwrap().contains("3 adet ekran görüntüsü"));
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
            vec!["gemini-4-neon", "gemini-4-helium", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.1-flash-lite"]
        );
        assert_eq!(
            build_model_fallback_chain("gemini-4-helium").unwrap(),
            vec!["gemini-4-helium", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.1-flash-lite"]
        );
        assert_eq!(
            build_model_fallback_chain("gemini-3.5-flash-lite").unwrap(),
            vec!["gemini-3.5-flash-lite", "gemini-4-helium", "gemini-3.6-flash", "gemini-3.1-flash-lite"]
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

    #[test]
    fn extract_candidate_text_skips_thinking_parts_and_envelope_parses() {
        let resp = json!({
            "candidates": [{
                "content": {
                    "parts": [
                        { "thought": true, "text": "{\"internal\":\"ignore me\"}" },
                        { "text": "<<<META>>>\n{\"assistantMessage\":\"Mor tema uygulandı.\",\"versionLabel\":\"Azercell Mor\",\"changeTags\":[\"Tema\"]}\n<<<HTML>>>\n<!DOCTYPE html><html><body><h1>Azercell</h1></body></html>\n<<<END>>>" }
                    ]
                }
            }]
        });
        let extracted = extract_candidate_text(&resp).expect("should extract non-thought text");
        assert!(!extracted.contains("ignore me"));
        let env = parse_gemini_envelope(&extracted, r#"{"appName":"Demo","sector":"Telekom"}"#)
            .expect("envelope should parse");
        assert_eq!(env.version_label, "Azercell Mor");
        assert!(env.blueprint_json.contains("\"renderMode\":\"sandbox\""));
        assert!(env.blueprint_json.contains("<h1>Azercell</h1>"));
        assert!(env.blueprint_json.contains("Telekom"));

        // Raw HTML fallback without META
        let raw_html_res = parse_gemini_envelope("<!DOCTYPE html><html><body>Hi</body></html>", r#"{"appName":"Base"}"#)
            .expect("raw html should fall back cleanly");
        assert!(raw_html_res.blueprint_json.contains("<body>Hi</body>"));
    }
}
