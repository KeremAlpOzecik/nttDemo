import type { AppBlueprint } from '../types/studio';

const FIELD_SERVICE_HTML = String.raw`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Bosch / BSH Saha Servis</title>
<style>
  :root {
    --bg: #f4f5f7;
    --surface: #ffffff;
    --surface-2: #f1f3f5;
    --border: #e5e7eb;
    --text: #111827;
    --muted: #6b7280;
    --primary: #e20015;
    --primary-soft: rgba(226, 0, 21, 0.1);
    --dark: #111827;
    --accent: #059669;
    --accent-soft: rgba(5, 150, 105, 0.1);
    --warn: #d97706;
    --warn-soft: rgba(217, 119, 6, 0.1);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
  html, body {
    height: 100%;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif;
    font-size: 13px;
    line-height: 1.4;
    -webkit-font-smoothing: antialiased;
  }
  .tabular { font-variant-numeric: tabular-nums; }
  .app { display: flex; flex-direction: column; height: 100%; overflow: hidden; }

  /* Header */
  .header {
    flex-shrink: 0;
    background: var(--dark);
    color: #ffffff;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .header-brand { display: flex; align-items: center; gap: 9px; min-width: 0; }
  .accent-bar { width: 4px; height: 24px; border-radius: 2px; background: var(--primary); flex-shrink: 0; }
  .h-title { font-size: 13.5px; font-weight: 700; letter-spacing: -0.01em; }
  .h-sub { font-size: 10.5px; color: rgba(255,255,255,0.68); }
  .sla-pill {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 4px 8px; border-radius: 6px;
    background: var(--primary); color: #fff;
    font-size: 11px; font-weight: 700; white-space: nowrap;
  }
  .back-btn {
    border: 0; background: rgba(255,255,255,0.12); color: #fff;
    width: 30px; height: 30px; border-radius: 8px; cursor: pointer;
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  }

  /* Main */
  .main { flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; }

  .card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 12px; padding: 12px;
  }
  .prog-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 7px; }
  .prog-track { height: 7px; background: var(--surface-2); border-radius: 999px; overflow: hidden; }
  .prog-fill { height: 100%; background: var(--accent); border-radius: 999px; transition: width 0.35s ease; }

  /* Job Card */
  .job {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 12px; padding: 12px; cursor: pointer;
    display: flex; flex-direction: column; gap: 7px;
    transition: border-color 0.15s, transform 0.12s;
  }
  .job:hover { border-color: var(--primary); }
  .job:active { transform: scale(0.99); }
  .job.done { opacity: 0.68; }
  .job-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
  .job-cust { font-weight: 700; font-size: 13px; }
  .job-dev { font-size: 11.5px; color: var(--muted); }
  .job-foot { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: var(--muted); padding-top: 6px; border-top: 1px solid var(--border); }

  .pill {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 2px 7px; border-radius: 5px; font-size: 10px; font-weight: 700; white-space: nowrap;
  }
  .p-urgent { background: var(--primary-soft); color: var(--primary); }
  .p-ok { background: var(--accent-soft); color: var(--accent); }
  .p-warn { background: var(--warn-soft); color: var(--warn); }
  .p-dark { background: #111827; color: #fff; }

  /* Buttons */
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    padding: 9px 12px; border-radius: 9px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text);
    font-size: 12px; font-weight: 700; cursor: pointer;
  }
  .btn-primary { background: var(--primary); color: #fff; border-color: var(--primary); }
  .btn-dark { background: var(--dark); color: #fff; border-color: var(--dark); }
  .btn-sm { padding: 5px 9px; font-size: 11px; border-radius: 7px; }

  /* Barcode scanner box */
  .scanner {
    position: relative; height: 78px; border-radius: 10px;
    background: #111827; color: #e5e7eb; overflow: hidden;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 10px; text-align: center;
    border: 1px solid #1f2937;
  }
  .laser {
    position: absolute; left: 8px; right: 8px; height: 2px;
    background: #ef4444; box-shadow: 0 0 10px 2px rgba(239,68,68,0.8);
    animation: sweep 1.1s ease-in-out infinite;
  }
  @keyframes sweep { 0%, 100% { top: 12px; } 50% { top: 64px; } }
  .plate { font-family: ui-monospace, Menlo, monospace; font-size: 11px; letter-spacing: 0.04em; }

  /* Checklist */
  .check-row {
    display: flex; align-items: center; gap: 9px; padding: 7px 0;
    border-bottom: 1px solid var(--border); cursor: pointer; font-size: 12px;
  }
  .check-row:last-child { border-bottom: 0; }
  .chk {
    width: 18px; height: 18px; border-radius: 5px; border: 1.5px solid #cbd5e1;
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    font-size: 11px; color: #fff; transition: all 0.15s;
  }
  .chk.on { background: var(--accent); border-color: var(--accent); }

  /* Parts */
  .part-row {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 8px 0; border-bottom: 1px solid var(--border);
  }
  .part-row:last-child { border-bottom: 0; }

  /* Signature Canvas */
  .sig-wrap {
    position: relative; border: 1.5px dashed #cbd5e1; border-radius: 10px;
    background: #fafafa; overflow: hidden; height: 128px;
  }
  canvas#sig-canvas {
    width: 100%; height: 100%; display: block; touch-action: none; cursor: crosshair;
  }
  .sig-hint {
    position: absolute; bottom: 10px; left: 14px; right: 14px;
    border-top: 1px solid #e2e8f0; padding-top: 3px;
    font-size: 10px; color: #94a3b8; pointer-events: none;
    display: flex; justify-content: space-between;
  }

  /* Bottom nav */
  .bottom-nav {
    flex-shrink: 0; height: 56px;
    background: var(--surface); border-top: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-around;
  }
  .bnav-btn {
    flex: 1; height: 100%; border: 0; background: transparent;
    color: var(--muted); font-size: 10.5px; font-weight: 600;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
    cursor: pointer;
  }
  .bnav-btn.active { color: var(--primary); }

  /* Toast */
  .toast {
    position: fixed; bottom: 68px; left: 12px; right: 12px; z-index: 90;
    background: #111827; color: #f9fafb; padding: 10px 12px;
    border-radius: 9px; font-size: 11.5px; font-weight: 600;
    display: flex; align-items: center; gap: 8px;
    box-shadow: 0 12px 28px rgba(0,0,0,0.28);
  }
</style>
</head>
<body>
<div class="app">
  <header class="header" id="header"></header>
  <main class="main" id="main"></main>
  <nav class="bottom-nav" id="bnav">
    <button class="bnav-btn active" data-tab="rota" onclick="switchTab('rota')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      <span>Rota</span>
    </button>
    <button class="bnav-btn" data-tab="stok" onclick="switchTab('stok')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>
      <span>Araç Stoğu</span>
    </button>
    <button class="bnav-btn" data-tab="profil" onclick="switchTab('profil')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>
      <span>Profil</span>
    </button>
  </nav>
</div>
<div id="toast-root"></div>

<script>
  var state = {
    tab: 'rota',
    activeJobId: null,
    slaSec: 6148,
    scanning: false,
    hasSigned: false,
    vanStock: [
      { id: 'PRT-REZ', name: 'Isıtıcı Rezistans (2000W)', price: 1450, qty: 4 },
      { id: 'PRT-NTC', name: 'NTC Sıcaklık Sensörü', price: 320, qty: 8 },
      { id: 'PRT-KPK', name: 'Kapak Kilidi Modülü', price: 890, qty: 3 },
      { id: 'PRT-PMP', name: 'Tahliye Pompası', price: 1180, qty: 2 }
    ],
    jobs: [
      {
        id: '80041928', customer: 'Ahmet Yılmaz', district: 'Kadıköy / Moda', slot: '14:00 - 15:30',
        device: 'WAX32M00TR Çamaşır Mak.', priority: 'Acil', status: 'Açık',
        issue: 'E:18 ısıtma ve tahliye hatası', scanned: false, enr: '', warranty: '',
        checks: [
          { t: 'Su tahliye pompası kontrolü', d: true },
          { t: 'Rezistans ohm ölçümü (26Ω)', d: false },
          { t: 'Kapak kilidi & sızdırmazlık testi', d: false }
        ],
        usedParts: {}
      },
      {
        id: '80041929', customer: 'Selin Demir', district: 'Ataşehir / Batı', slot: '15:30 - 17:00',
        device: 'KGN56VIF0N Buzdolabı', priority: 'Garantili', status: 'Açık',
        issue: 'Alt bölme soğutma performans düşüşü', scanned: false, enr: '', warranty: '',
        checks: [
          { t: 'Evaporatör fan testi', d: false },
          { t: 'NTC sensör kalibrasyonu', d: false }
        ],
        usedParts: {}
      },
      {
        id: '80041931', customer: 'Kerem Aydın', district: 'Üsküdar / Çengelköy', slot: '17:00 - 18:30',
        device: 'SMS4IKW61T Bulaşık Mak.', priority: 'Bakım', status: 'Açık',
        issue: 'Yıllık periyodik bakım & conta kontrolü', scanned: false, enr: '', warranty: '',
        checks: [
          { t: 'Filtre temizliği ve tuz ayarı', d: false },
          { t: 'Su giriş ventili kontrolü', d: false }
        ],
        usedParts: {}
      },
      { id: '80041924', customer: 'Ece Arslan', district: 'Maltepe', slot: '09:00', device: 'WGA254X0TR', priority: 'Garantili', status: 'Tamamlandı', issue: 'Kayış değişimi', scanned: true, enr: 'WGA254X0TR / 0311', warranty: 'Aktif', checks: [], usedParts: {} },
      { id: '80041925', customer: 'Murat Şen', district: 'Bostancı', slot: '10:30', device: 'HBG675BS1', priority: 'Bakım', status: 'Tamamlandı', issue: 'Fırın termostat ayarı', scanned: true, enr: 'HBG675BS1 / 0402', warranty: 'Aktif', checks: [], usedParts: {} },
      { id: '80041926', customer: 'Zeynep Koç', district: 'Göztepe', slot: '11:45', device: 'BGL85Q57', priority: 'Garantili', status: 'Tamamlandı', issue: 'Motor kömür kontrolü', scanned: true, enr: 'BGL85Q57 / 0219', warranty: 'Aktif', checks: [], usedParts: {} },
      { id: '80041927', customer: 'Hakan Kaya', district: 'Suadiye', slot: '13:00', device: 'SMV4HVX31E', priority: 'Acil', status: 'Tamamlandı', issue: 'E:15 su sızıntısı', scanned: true, enr: 'SMV4HVX31E / 0409', warranty: 'Aktif', checks: [], usedParts: {} }
    ]
  };

  function tl(n) { return '₺' + Math.round(n).toLocaleString('tr-TR'); }

  function fmtSla(sec) {
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    return String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
  }

  setInterval(function() {
    if (state.slaSec > 0) state.slaSec--;
    var el = document.getElementById('sla-clock');
    if (el) el.textContent = fmtSla(state.slaSec);
  }, 1000);

  function toast(msg) {
    var r = document.getElementById('toast-root');
    r.innerHTML = '<div class="toast"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>' + msg + '</div>';
    clearTimeout(window._ft);
    window._ft = setTimeout(function() { r.innerHTML = ''; }, 3200);
  }

  function switchTab(t) {
    state.tab = t;
    state.activeJobId = null;
    document.querySelectorAll('.bnav-btn').forEach(function(b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === t);
    });
    render();
  }

  function openJob(id) {
    state.activeJobId = id;
    state.scanning = false;
    state.hasSigned = false;
    render();
    setTimeout(initSignatureCanvas, 40);
  }

  function closeJobView() {
    state.activeJobId = null;
    render();
  }

  function triggerScan() {
    if (state.scanning) return;
    state.scanning = true;
    render();
    setTimeout(function() {
      var job = state.jobs.find(function(j) { return j.id === state.activeJobId; });
      if (job) {
        job.scanned = true;
        job.enr = 'E-Nr: WAX32M00TR / FD: 0412';
        job.warranty = 'SAP CS Garanti: Aktif';
      }
      state.scanning = false;
      render();
      setTimeout(initSignatureCanvas, 40);
      toast('Barkod doğrulandı · Garanti Aktif');
    }, 1100);
  }

  function toggleCheck(idx) {
    var job = state.jobs.find(function(j) { return j.id === state.activeJobId; });
    if (!job || !job.checks[idx]) return;
    job.checks[idx].d = !job.checks[idx].d;
    render();
    setTimeout(initSignatureCanvas, 30);
  }

  function addPart(partId) {
    var job = state.jobs.find(function(j) { return j.id === state.activeJobId; });
    var part = state.vanStock.find(function(p) { return p.id === partId; });
    if (!job || !part || part.qty <= 0) return;
    part.qty -= 1;
    job.usedParts[partId] = (job.usedParts[partId] || 0) + 1;
    render();
    setTimeout(initSignatureCanvas, 30);
    toast(part.name + ' eklendi (Stok: ' + part.qty + ')');
  }

  function clearSignature() {
    var c = document.getElementById('sig-canvas');
    if (!c) return;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    state.hasSigned = false;
    var st = document.getElementById('sig-status');
    if (st) st.textContent = 'Bekleniyor';
  }

  function initSignatureCanvas() {
    var c = document.getElementById('sig-canvas');
    if (!c) return;
    var rect = c.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.floor(rect.width * dpr));
    c.height = Math.max(1, Math.floor(rect.height * dpr));
    var ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111827';

    var drawing = false;
    var getPos = function(e) {
      var r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    c.onpointerdown = function(e) {
      drawing = true;
      c.setPointerCapture(e.pointerId);
      var p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      state.hasSigned = true;
      var st = document.getElementById('sig-status');
      if (st) st.textContent = 'İmza alındı ✓';
    };
    c.onpointermove = function(e) {
      if (!drawing) return;
      var p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    c.onpointerup = function() { drawing = false; };
    c.onpointercancel = function() { drawing = false; };
  }

  function completeJob() {
    var job = state.jobs.find(function(j) { return j.id === state.activeJobId; });
    if (!job) return;
    job.status = 'Tamamlandı';
    state.activeJobId = null;
    render();
    toast('SAP IW41 · #' + job.id + ' kapatıldı');
  }

  function renderHeader() {
    var h = document.getElementById('header');
    if (state.activeJobId) {
      var job = state.jobs.find(function(j) { return j.id === state.activeJobId; });
      h.innerHTML = '<div class="header-brand">'
        + '<button class="back-btn" onclick="closeJobView()">←</button>'
        + '<div style="min-width:0"><div class="h-title">İş Emri #' + job.id + '</div><div class="h-sub">' + job.customer + ' · ' + job.district + '</div></div>'
        + '</div>'
        + '<span class="pill p-urgent">SAP CS</span>';
      return;
    }
    h.innerHTML = '<div class="header-brand">'
      + '<div class="accent-bar"></div>'
      + '<div style="min-width:0"><div class="h-title">Saha Servis · Murat Kaya</div><div class="h-sub">SAP CS / MM · Teknisyen #408</div></div>'
      + '</div>'
      + '<span class="sla-pill tabular">SLA <span id="sla-clock">' + fmtSla(state.slaSec) + '</span></span>';
  }

  function renderRota() {
    var doneCount = state.jobs.filter(function(j) { return j.status === 'Tamamlandı'; }).length;
    var total = state.jobs.length;
    var pct = Math.round((doneCount / total) * 100);

    var cards = state.jobs.map(function(j) {
      var pCls = j.priority === 'Acil' ? 'p-urgent' : (j.priority === 'Garantili' ? 'p-ok' : 'p-warn');
      return '<div class="job ' + (j.status === 'Tamamlandı' ? 'done' : '') + '" onclick="openJob(\'' + j.id + '\')">'
        + '<div class="job-top">'
        + '  <div style="min-width:0"><div class="job-cust">' + j.customer + '</div><div class="job-dev">' + j.device + '</div></div>'
        + '  <span class="pill ' + (j.status === 'Tamamlandı' ? 'p-ok' : pCls) + '">' + (j.status === 'Tamamlandı' ? 'Tamamlandı' : j.priority) + '</span>'
        + '</div>'
        + '<div style="font-size:11.5px;color:var(--text)">' + j.issue + '</div>'
        + '<div class="job-foot"><span>' + j.district + '</span><span class="tabular" style="font-weight:600">' + j.slot + ' · #' + j.id + '</span></div>'
        + '</div>';
    }).join('');

    return '<div class="card">'
      + '<div class="prog-top"><strong style="font-size:12.5px">Günlük İlerleme</strong><span class="tabular" style="font-weight:700;color:var(--accent)">' + doneCount + '/' + total + ' Tamamlandı</span></div>'
      + '<div class="prog-track"><div class="prog-fill" style="width:' + pct + '%"></div></div>'
      + '</div>' + cards;
  }

  function renderJobDetail(job) {
    var scannerInner = state.scanning
      ? '<div class="laser"></div><div class="plate">Taranıyor… E-Nr Plakası Okunuyor</div>'
      : (job.scanned
        ? '<div class="pill p-ok" style="margin-bottom:5px">✓ ' + job.warranty + '</div><div class="plate">' + job.enr + '</div>'
        : '<div class="plate" style="opacity:0.75">Cihaz etiketini okutun</div>');

    var checksHtml = job.checks.map(function(c, i) {
      return '<div class="check-row" onclick="toggleCheck(' + i + ')">'
        + '<div class="chk ' + (c.d ? 'on' : '') + '">' + (c.d ? '✓' : '') + '</div>'
        + '<span style="' + (c.d ? 'text-decoration:line-through;color:var(--muted)' : '') + '">' + c.t + '</span>'
        + '</div>';
    }).join('');

    var partTotal = 0;
    var partsHtml = state.vanStock.map(function(p) {
      var used = job.usedParts[p.id] || 0;
      partTotal += used * p.price;
      return '<div class="part-row">'
        + '<div style="min-width:0"><div style="font-weight:600;font-size:12px">' + p.name + '</div><div style="font-size:10.5px;color:var(--muted)" class="tabular">' + tl(p.price) + ' · Araçta: ' + p.qty + (used ? ' · <strong>Eklenen: ' + used + '</strong>' : '') + '</div></div>'
        + '<button class="btn btn-sm" ' + (p.qty <= 0 ? 'disabled' : '') + ' onclick="addPart(\'' + p.id + '\')">+ Ekle</button>'
        + '</div>';
    }).join('');

    return '<div class="card">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:12px">Seri No / Barkod (SAP CS)</strong>'
      + '<button class="btn btn-dark btn-sm" onclick="triggerScan()">' + (job.scanned ? 'Tekrar Tara' : 'Seri No Tara') + '</button></div>'
      + '<div class="scanner">' + scannerInner + '</div>'
      + '</div>'
      + '<div class="card"><strong style="font-size:12px;display:block;margin-bottom:4px">Arıza Kontrol Listesi</strong>' + (checksHtml || '<span style="color:var(--muted);font-size:11.5px">Kontrol adımı tamamlandı.</span>') + '</div>'
      + '<div class="card">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px"><strong style="font-size:12px">SAP MM Araç Yedek Parça</strong><span class="tabular" style="font-size:12px;font-weight:700;color:var(--primary)">' + tl(partTotal) + '</span></div>'
      + partsHtml + '</div>'
      + '<div class="card">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:12px">Müşteri Dijital İmza</strong>'
      + '<div style="display:flex;gap:6px;align-items:center"><span id="sig-status" style="font-size:10.5px;color:var(--muted)">' + (state.hasSigned ? 'İmza alındı ✓' : 'Bekleniyor') + '</span><button class="btn btn-sm" onclick="clearSignature()">Temizle</button></div></div>'
      + '<div class="sig-wrap"><canvas id="sig-canvas"></canvas><div class="sig-hint"><span>İmza alanı</span><span>Dokunun / çizin</span></div></div>'
      + '</div>'
      + '<button class="btn btn-primary" style="width:100%;padding:12px;font-size:13px" onclick="completeJob()">SAP CS\'ye Kapat (IW41)</button>';
  }

  function renderStock() {
    var rows = state.vanStock.map(function(p) {
      return '<div class="part-row">'
        + '<div><div style="font-weight:700;font-size:12.5px">' + p.name + '</div><div style="font-size:10.5px;color:var(--muted)">' + p.id + ' · ' + tl(p.price) + '</div></div>'
        + '<span class="pill ' + (p.qty <= 2 ? 'p-urgent' : 'p-ok') + ' tabular">' + p.qty + ' adet</span>'
        + '</div>';
    }).join('');
    return '<div class="card"><strong style="font-size:13px;display:block;margin-bottom:6px">34 BSH 408 · Araç Deposu (SAP MM)</strong>' + rows
      + '<button class="btn btn-dark" style="width:100%;margin-top:12px" onclick="toast(\'SAP MM ikmal talebi oluşturuldu\')">Merkez Depodan Stok Talep Et</button></div>';
  }

  function renderProfile() {
    return '<div class="card" style="text-align:center;padding:20px 14px">'
      + '<div style="width:52px;height:52px;border-radius:999px;background:var(--dark);color:#fff;font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;margin:0 auto 10px">MK</div>'
      + '<div style="font-weight:700;font-size:14px">Murat Kaya</div>'
      + '<div style="font-size:11.5px;color:var(--muted)">Kıdemli Saha Teknisyeni · Bölge Anadolu</div>'
      + '</div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
      + '<div class="card" style="text-align:center"><div style="font-size:20px;font-weight:800;color:var(--accent)" class="tabular">%94</div><div style="font-size:10.5px;color:var(--muted)">İlk Ziyarette Çözüm</div></div>'
      + '<div class="card" style="text-align:center"><div style="font-size:20px;font-weight:800" class="tabular">4.9 ★</div><div style="font-size:10.5px;color:var(--muted)">Müşteri Puanı</div></div>'
      + '</div>'
      + '<div class="card"><div style="display:flex;justify-content:space-between;font-size:12px"><span>SAP CS / MM Bağlantı</span><span class="pill p-ok">Çevrimiçi</span></div></div>';
  }

  function render() {
    renderHeader();
    var m = document.getElementById('main');
    if (state.activeJobId) {
      var job = state.jobs.find(function(j) { return j.id === state.activeJobId; });
      m.innerHTML = renderJobDetail(job);
      return;
    }
    if (state.tab === 'rota') m.innerHTML = renderRota();
    else if (state.tab === 'stok') m.innerHTML = renderStock();
    else m.innerHTML = renderProfile();
  }

  render();
</script>
</body>
</html>`;

export const FIELD_SERVICE_BLUEPRINT: AppBlueprint = {
  appName: 'Bosch / BSH Saha Servis',
  clientName: 'BSH Saha Operasyon',
  tagline: 'SAP CS / MM entegre mobil teknisyen uygulaması',
  domainPreview: 'saha.bshservis.com.tr',
  sector: 'SAP CS · Saha Servis',
  recommendedView: 'mobile',
  pocCategory: 'field-mobile',
  integration: 'SAP CS / MM',
  renderMode: 'sandbox',
  customHtmlOverlay: FIELD_SERVICE_HTML,
  theme: {
    primary: '#e20015',
    secondary: '#111827',
    accent: '#059669',
    background: '#f4f5f7',
    surface: '#ffffff',
    text: '#111827',
    mode: 'light',
    borderRadius: 'xl',
  },
  animationStyle: 'snappy',
  featuresSummary: [
    'Canlı SLA geri sayım sayacı ve günlük rota ilerlemesi',
    'Animasyonlu lazer E-Nr barkod tarayıcı ve SAP CS garanti sorgusu',
    'SAP MM araç yedek parça seçimi ve canlı stok düşümü',
    'HiDPI dokunmatik & fare destekli dijital müşteri imza alanı',
  ],
  pages: [
    {
      id: 'rota',
      title: 'Rota',
      navLabel: 'Rota',
      icon: 'map',
      kpis: [
        { id: 'f-k1', label: 'Tamamlanan', value: '4 / 7', delta: 'Bugün', trend: 'up', icon: 'check' },
        { id: 'f-k2', label: 'İlk Çözüm', value: '%94', delta: 'Hedef üstü', trend: 'up', icon: 'activity' },
      ],
    },
  ],
};
