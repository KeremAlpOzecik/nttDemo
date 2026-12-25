# TasarlayaNTT

**AI Tasarım & POC Stüdyosu** — Referans görseller, sesli komutlar ve serbest Türkçe promptlarla her sektör için tam responsive, etkileşimli web ve mobil prototipler tasarlayın; canlı **Tasarım Paneli** ve **Kod Editörü** ile anında ince ayar yapın; tek tıkla üretime hazır React + Vite + Tailwind + Firebase projesine dönüştürün.

> Depo: [`https://github.com/KeremAlpOzecik/nttDemo`](https://github.com/KeremAlpOzecik/nttDemo)

## Hazır Kurumsal POC Demoları

1. **SAP S/4HANA Bayi Portalı (Web)** — Cari kredi limiti & bloke onay modalı, canlı ATP stoklu hızlı sipariş sepeti (`%12` iskonto + `%20` KDV), BAPI sipariş oluşturma, sevkiyat stepper ve e-Fatura önizleme.
2. **Bosch / BSH Saha Servis (Mobil)** — SLA geri sayım sayacı, lazer seri no / barkod tarayıcı, SAP MM araç yedek parça seçimi, gerçek `<canvas>` müşteri imza alanı ve `SAP IW41` kapatma akışı.
3. **Gloria Jean's Mobil (Tüketici)** — Animasyonlu SVG sadakat puan halkası, kategori filtreli menü, boy/süt/ekstra shot özelleştirme alt çekmecesi ve SVG QR kodlu mağaza teslim fişi.

## Temel Özellikler

- **Üst Çubukta Tek Tıkla POC Geçişi & `+ Yeni POC` Sihirbazı**: Firma adı, 1 satırlık talep, kurumsal renk paleti ve SAP/REST entegrasyonuyla saniyeler içinde yeni interaktif HTML5+CSS3+JS prototipi.
- **Gemini 4 Neon + Otomatik Yedekleme**: Varsayılan `gemini-4-neon`; `429`/`503`/`404` durumunda otomatik olarak `gemini-4-helium` → `gemini-2.5-flash` yedek zincirine geçer.
- **Sesli & Metin Revizyon**: Mikrofon kaydı, sürüm geçmişinde zaman yolculuğu (`v1`, `v2`, ...) ve offline akıllı demo simülasyonu.
- **Güvenli Dışa Aktarma**: `src/services/sapODataAdapter.ts` içeren tam tip-güvenli standalone React projesi üretir.

## Hızlı Başlangıç (Windows)

`Launch-PitchForge.cmd` dosyasına çift tıklayın — yerel köprüyü (`http://127.0.0.1:4317`) başlatır ve Edge uygulama penceresini açar.

```powershell
npm.cmd install
npm.cmd run dev
```

## Arkadaşlarla Güvenli Paylaşım (Vercel Proxy)

API anahtarını tarayıcıda veya GitHub'da **asla** açığa çıkarmadan tek bir canlı link paylaşmak için:

1. Depoyu GitHub'dan [Vercel](https://vercel.com) hesabınıza bağlayın.
2. **Environment Variables** bölümüne `GEMINI_API_KEY` değerini ekleyin.
3. Yayınlayın — ziyaretçiler anahtar girmeden `/api/gemini` sunucu proxy'si üzerinden canlı POC üretebilir.

## Test & Doğrulama

```powershell
npx.cmd tsc --noEmit
npm.cmd run build
node server/test-bridge.mjs
```

## Masaüstü `.exe` (GitHub Actions)

`.github/workflows/build-windows-exe.yml` iş akışı `windows-latest` üzerinde `cargo test` ve `tauri build` çalıştırıp `pitchforge-studio.exe` dosyasını artifact olarak yükler.
