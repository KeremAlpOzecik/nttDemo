# PitchForge Studio

**AI Satış & Prototip Stüdyosu** — Canlı müşteri toplantılarında metin veya sesli Türkçe komutlarla gerçek zamanlı web & mobil uygulama prototipleri tasarlayın, sürüm geçmişinde zaman yolculuğu yapın ve onaylanan prototipi tek tıkla üretime hazır React + Vite + Tailwind + Firebase web uygulamasına dönüştürün.

## Öne Çıkan Özellikler

- **Canlı Çoklu Cihaz Önizleme**: Masaüstü tarayıcı çerçevesi, iPhone tarzı mobil çerçeve ve eşzamanlı *İkisi Yan Yana (Split)* görünüm.
- **Sesli & Metin Revizyon Merkezi**: `MediaRecorder` + canlı ses dalgası + Türkçe konuşma önizlemesi ile toplantı sırasında anlık değişiklikler.
- **Akıllı Demo Simülasyon Modu**: Gemini API anahtarı olmadan bile tema, açık/koyu mod, grafik türleri, *Vade Takibi*, yeni modül ve sektör değişimleri anında canlı önizlemeye yansır.
- **Sürüm Zaman Çizelgesi**: `v1 İlk Taslak` → `v2 Lacivert Tema` → `v3 Açık Tema` gibi tüm snapshot'lar arasında tek tıkla geçiş.
- **Hazır Sektör Şablonları**:
  - **Anadolu Boru A.Ş.** (B2B Satış, Tonaj, Stok & Vade Yönetimi — 4 sayfa)
  - **MedNova Klinik** (Randevu, Hasta & Gelir Analitiği — 3 sayfa)
  - **VeloLojistik** (Filo, Sevkiyat & Yakıt Kontrol Merkezi — 3 sayfa)
- **Tek Tıkla Gerçek Web Uygulaması Üretimi**: Onaylanan `AppBlueprint` yapısından eksiksiz, tip-güvenli (strict TypeScript) 14 dosyalı React 19 + Vite + Tailwind v4 + Recharts + Framer Motion + Firebase v11 projesi üretir.
- **İsteğe Bağlı Firebase Bulut Senkronizasyonu**: JSON veya `const firebaseConfig = { ... }` formatını doğrudan yapıştırıp projeleri Firestore ile gerçek zamanlı eşitleyebilirsiniz.

## Hızlı Başlangıç (Windows)

### Seçenek 1 — Tek Tıkla Başlatıcı (Önerilen)

Proje kök dizinindeki **`Launch-PitchForge.cmd`** dosyasına çift tıklayın.

- `dist/` yoksa otomatik olarak `npm.cmd run build` çalıştırır.
- Sıfır bağımlılıklı yerel köprü sunucusunu (`server/localBridgeServer.mjs`, `http://127.0.0.1:4317`) başlatır.
- Microsoft Edge'i çerçevesiz uygulama penceresi (`--app`) modunda açar.

### Seçenek 2 — Geliştirici Modu

```powershell
npm.cmd install
npm.cmd run dev
```

Tarayıcıda `http://localhost:5173` adresini açın. (Diske doğrudan proje üretimi ve yerel dosya saklama için `node server/localBridgeServer.mjs` köprü sunucusunu kullanın.)

## Gemini API ve Firebase Kurulumu

Üst çubuktaki **Gemini** veya **Ayarlar** simgesine tıklayın:

1. **Gemini API**: Varsayılan model **`gemini-4-neon`** (`429`/`503`/`404` durumunda otomatik olarak `gemini-4-helium` → `gemini-2.5-flash` yedek zincirine geçer). Anahtarınızı arayüzden veya yerel `.env` dosyasından (`GEMINI_API_KEY=...`) tanımlayabilirsiniz.
2. **Firebase Bulut**: Firebase projenizden aldığınız config JSON'ını veya `const firebaseConfig = { ... }` bloğunu yapıştırıp **Doğrula** deyin.
3. **Dışa Aktarma**: Onaylanan web uygulamalarının kaydedileceği varsayılan klasörü (ör. `C:\PitchForgeExports`) belirleyin.

## Arkadaşlarla Güvenli Paylaşım (Vercel Proxy)

API anahtarınızı tarayıcıda veya GitHub'da **hiçbir zaman** paylaşmadan tek bir canlı link vermek için Vercel dağıtımı hazırdır (`vercel.json` + `api/*.mjs`):

1. Depoyu GitHub'a gönderin ve [Vercel](https://vercel.com) üzerinden içe aktarın.
2. Vercel proje ayarlarında **Environment Variables** bölümüne `GEMINI_API_KEY` değerini ekleyin.
3. Yayınlayın ve oluşan tek linki arkadaşlarınızla paylaşın — kimsenin API anahtarı girmesine gerek kalmaz, anahtar yalnızca sunucu tarafındaki `/api/gemini` proxy'sinde kullanılır.

## Yerel Köprü Sunucusu (`server/localBridgeServer.mjs`)

Yalnızca Node.js yerleşik modülleriyle çalışır ve güvenlik için strictly `127.0.0.1` arayüzüne bağlanır (`Host` DNS-rebinding koruması, daraltılmış CORS `Origin` kontrolü, path traversal/ADS/NUL doğrulaması ve API anahtarı maskeleme içerir).

Test etmek için:

```powershell
node server/test-bridge.mjs
```

## Windows Masaüstü `.exe` Derlemesi (GitHub Actions CI)

`src-tauri/` altında tam Tauri v2 (Rust) masaüstü uygulaması hazırdır. Bazı Windows 11 sistemlerinde **Smart App Control** imzasız yerel Cargo build scriptlerini engelleyebildiği için önerilen yol hazır GitHub Actions iş akışını kullanmaktır:

- Dosya: `.github/workflows/build-windows-exe.yml`
- `main` dalına push, `v*` tag veya manuel `workflow_dispatch` ile tetiklenir.
- `windows-latest` runner üzerinde `npm ci`, `tsc --noEmit`, `vite build`, `cargo test` ve `tauri build` adımlarını çalıştırıp `pitchforge-studio.exe` ve NSIS kurulum dosyasını artifact olarak yükler.

## Üretilen Proje Komutları (PowerShell)

```powershell
npm.cmd install; npm.cmd run dev
npm.cmd run build; npx.cmd firebase deploy
```
