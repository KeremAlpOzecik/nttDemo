import type { AppBlueprint } from '../types/studio';

const SAP_PORTAL_HTML = String.raw`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SAP S/4HANA Bayi Portalı</title>
<style>
  :root {
    --bg: #f8fafc;
    --surface: #ffffff;
    --surface-2: #f1f5f9;
    --border: #e2e8f0;
    --text: #0f172a;
    --muted: #64748b;
    --primary: #0070f2;
    --primary-hover: #0058c2;
    --primary-soft: rgba(0, 112, 242, 0.08);
    --accent: #10b981;
    --accent-soft: rgba(16, 185, 129, 0.1);
    --warn: #d97706;
    --warn-soft: rgba(217, 119, 6, 0.1);
    --danger: #e11d48;
    --danger-soft: rgba(225, 29, 72, 0.1);
    --shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    --shadow-lg: 0 18px 40px -12px rgba(15, 23, 42, 0.22);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    height: 100%;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif;
    font-size: 13px;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
  }
  .tabular { font-variant-numeric: tabular-nums; }
  .app { display: flex; flex-direction: column; height: 100%; overflow: hidden; }

  /* Header */
  .topbar {
    height: 52px;
    flex-shrink: 0;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 18px;
    gap: 12px;
  }
  .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .brand-mark {
    width: 28px; height: 28px; border-radius: 7px;
    background: var(--primary); color: #fff;
    display: flex; align-items: center; justify-content: center;
    font-weight: 800; font-size: 11px; letter-spacing: -0.02em; flex-shrink: 0;
  }
  .brand-title { font-weight: 700; font-size: 13.5px; letter-spacing: -0.015em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .brand-sub { font-size: 11px; color: var(--muted); white-space: nowrap; }
  .top-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .odata-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 9px; border-radius: 999px;
    background: var(--accent-soft); color: var(--accent);
    font-size: 11px; font-weight: 600; white-space: nowrap;
  }
  .dot-pulse {
    width: 6px; height: 6px; border-radius: 999px; background: var(--accent);
    animation: pulse 2s infinite;
  }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    padding: 6px 11px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--text);
    font-size: 12px; font-weight: 600; cursor: pointer;
    transition: background 0.15s, border-color 0.15s, opacity 0.15s;
    white-space: nowrap;
  }
  .btn:hover { background: var(--surface-2); }
  .btn-primary {
    background: var(--primary); color: #fff; border-color: var(--primary);
  }
  .btn-primary:hover { background: var(--primary-hover); }
  .btn-danger {
    background: var(--danger-soft); color: var(--danger); border-color: transparent;
  }
  .btn-success {
    background: var(--accent); color: #fff; border-color: var(--accent);
  }
  .btn-sm { padding: 4px 8px; font-size: 11px; border-radius: 6px; }
  .spin { animation: spin 0.7s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* Tabs */
  .tabbar {
    flex-shrink: 0;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    padding: 0 18px;
    gap: 4px;
    overflow-x: auto;
  }
  .tab {
    position: relative;
    padding: 10px 12px;
    border: 0; background: transparent;
    color: var(--muted); font-size: 12.5px; font-weight: 600;
    cursor: pointer; white-space: nowrap;
    display: inline-flex; align-items: center; gap: 6px;
    transition: color 0.15s;
  }
  .tab:hover { color: var(--text); }
  .tab.active { color: var(--primary); }
  .tab.active::after {
    content: ''; position: absolute; left: 8px; right: 8px; bottom: 0;
    height: 2px; border-radius: 2px 2px 0 0; background: var(--primary);
  }
  .badge-count {
    min-width: 17px; height: 17px; padding: 0 5px; border-radius: 999px;
    background: var(--primary); color: #fff; font-size: 10px; font-weight: 700;
    display: inline-flex; align-items: center; justify-content: center;
  }
  .badge-warn { background: var(--danger); }

  /* Content */
  .content { flex: 1; overflow-y: auto; padding: 18px; }
  .container { max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }

  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 11px;
    padding: 16px;
    box-shadow: var(--shadow);
  }
  .card-head {
    display: flex; align-items: center; justify-content: space-between;
    gap: 10px; margin-bottom: 12px; flex-wrap: wrap;
  }
  .card-title { font-size: 13.5px; font-weight: 700; letter-spacing: -0.01em; }
  .card-sub { font-size: 11.5px; color: var(--muted); }

  /* Credit card */
  .credit-banner {
    display: flex; flex-direction: column; gap: 12px;
  }
  .credit-top {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  }
  .credit-amount { font-size: 24px; font-weight: 700; letter-spacing: -0.025em; margin-top: 2px; }
  .progress-track {
    width: 100%; height: 9px; border-radius: 999px; background: var(--surface-2); overflow: hidden;
  }
  .progress-fill {
    height: 100%; border-radius: 999px;
    background: linear-gradient(90deg, var(--primary), #38bdf8);
    transition: width 0.5s ease;
  }
  .credit-meta {
    display: flex; align-items: center; justify-content: space-between;
    gap: 10px; flex-wrap: wrap; font-size: 11.5px; color: var(--muted);
  }

  /* Grid */
  .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
  .kpi { padding: 14px; }
  .kpi-label { font-size: 11px; color: var(--muted); font-weight: 500; }
  .kpi-val { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; margin-top: 4px; }
  .kpi-delta {
    display: inline-flex; align-items: center; gap: 3px;
    margin-top: 6px; padding: 2px 7px; border-radius: 5px;
    font-size: 10.5px; font-weight: 600;
  }

  .pill {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; white-space: nowrap;
  }
  .pill-ok { background: var(--accent-soft); color: var(--accent); }
  .pill-warn { background: var(--warn-soft); color: var(--warn); }
  .pill-danger { background: var(--danger-soft); color: var(--danger); }
  .pill-blue { background: var(--primary-soft); color: var(--primary); }
  .pill-muted { background: var(--surface-2); color: var(--muted); }

  /* Toolbar */
  .toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
  .search-wrap { position: relative; flex: 1; min-width: 180px; }
  .search-wrap svg { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--muted); }
  .input {
    width: 100%; padding: 7px 10px 7px 32px; border-radius: 8px;
    border: 1px solid var(--border); background: var(--surface); color: var(--text);
    font-size: 12.5px; outline: none;
  }
  .input:focus { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-soft); }
  .filter-pill {
    padding: 5px 10px; border-radius: 7px; border: 1px solid var(--border);
    background: var(--surface); color: var(--muted); font-size: 11.5px; font-weight: 600; cursor: pointer;
  }
  .filter-pill.active { background: var(--text); color: var(--surface); border-color: var(--text); }

  /* Catalog */
  .sku-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .sku-card {
    border: 1px solid var(--border); border-radius: 10px; padding: 13px;
    background: var(--surface); display: flex; flex-direction: column; gap: 10px;
    transition: border-color 0.15s;
  }
  .sku-card:hover { border-color: var(--primary); }
  .sku-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; color: var(--muted); }
  .sku-name { font-weight: 650; font-size: 13px; margin-top: 2px; }
  .atp-row { display: flex; flex-wrap: wrap; gap: 6px; }
  .sku-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; padding-top: 6px; border-top: 1px solid var(--border); }
  .price { font-size: 14px; font-weight: 700; }
  .qty-ctrl { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--border); border-radius: 7px; padding: 2px; background: var(--surface-2); }
  .qty-btn {
    width: 22px; height: 22px; border: 0; border-radius: 5px;
    background: var(--surface); color: var(--text); font-weight: 700; cursor: pointer;
  }
  .qty-val { min-width: 22px; text-align: center; font-size: 12px; font-weight: 600; }

  /* Table */
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; min-width: 580px; font-size: 12px; }
  th {
    text-align: left; padding: 9px 10px; font-size: 11px; font-weight: 600;
    color: var(--muted); border-bottom: 1px solid var(--border); white-space: nowrap;
  }
  td { padding: 11px 10px; border-bottom: 1px solid var(--border); white-space: nowrap; }
  tr:last-child td { border-bottom: 0; }
  tr.clickable { cursor: pointer; transition: background 0.12s; }
  tr.clickable:hover td { background: var(--surface-2); }
  .right { text-align: right; }

  /* Stepper */
  .stepper { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 12px 6px 4px; }
  .step { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 5px; }
  .step-line {
    position: absolute; top: 10px; left: 50%; right: -50%; height: 2px; background: var(--border); z-index: 0;
  }
  .step:last-child .step-line { display: none; }
  .step.done .step-line { background: var(--primary); }
  .step-dot {
    position: relative; z-index: 1; width: 20px; height: 20px; border-radius: 999px;
    background: var(--surface); border: 2px solid var(--border);
    display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700;
  }
  .step.done .step-dot { background: var(--primary); border-color: var(--primary); color: #fff; }
  .step.active .step-dot { border-color: var(--primary); color: var(--primary); box-shadow: 0 0 0 3px var(--primary-soft); }
  .step-lbl { font-size: 11px; font-weight: 600; }
  .step-time { font-size: 10px; color: var(--muted); }

  /* Overlay Drawer / Modal */
  .backdrop {
    position: fixed; inset: 0; background: rgba(15, 23, 42, 0.42);
    backdrop-filter: blur(2px); z-index: 50;
    display: flex; justify-content: flex-end;
    animation: fadeIn 0.16s ease;
  }
  .backdrop.center { align-items: center; justify-content: center; padding: 16px; }
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  .drawer {
    width: 100%; max-width: 380px; height: 100%;
    background: var(--surface); border-left: 1px solid var(--border);
    display: flex; flex-direction: column; box-shadow: var(--shadow-lg);
    animation: slideIn 0.2s cubic-bezier(0.22, 1, 0.36, 1);
  }
  @keyframes slideIn { from { transform: translateX(24px); opacity: 0; } to { transform: none; opacity: 1; } }
  .modal {
    width: 100%; max-width: 440px; border-radius: 12px;
    background: var(--surface); border: 1px solid var(--border);
    box-shadow: var(--shadow-lg); overflow: hidden;
  }
  .d-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 14px 16px; border-bottom: 1px solid var(--border);
  }
  .d-body { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .d-foot { padding: 14px 16px; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 8px; }
  .sum-row { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); }
  .sum-row.total { font-size: 14px; font-weight: 700; color: var(--text); padding-top: 6px; border-top: 1px solid var(--border); }

  .cart-item {
    border: 1px solid var(--border); border-radius: 8px; padding: 10px;
    display: flex; justify-content: space-between; gap: 8px; align-items: center;
  }
  .bapi-step {
    display: flex; align-items: center; gap: 8px; padding: 8px 10px;
    border-radius: 7px; background: var(--surface-2); font-size: 11.5px; font-family: ui-monospace, Menlo, monospace;
  }

  /* Toast */
  .toast {
    position: fixed; bottom: 16px; right: 16px; z-index: 80;
    background: #0f172a; color: #f8fafc; padding: 10px 14px;
    border-radius: 8px; font-size: 12px; font-weight: 600;
    box-shadow: var(--shadow-lg); display: flex; align-items: center; gap: 8px;
    animation: toastUp 0.2s ease;
  }
  @keyframes toastUp { from { transform: translateY(10px); opacity: 0; } to { transform: none; opacity: 1; } }

  /* Responsive */
  @media (max-width: 760px) {
    .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .sku-grid { grid-template-columns: 1fr; }
    .odata-pill { display: none; }
    .brand-sub { display: none; }
  }
  @media (max-width: 640px) {
    .topbar { height: auto; min-height: 50px; padding: 8px 12px; flex-wrap: wrap; gap: 8px; }
    .brand-title { font-size: 12.5px; }
    .tabbar { padding: 0 10px; gap: 2px; }
    .tab { padding: 9px 10px; font-size: 11.5px; }
    .content { padding: 12px; }
    .card { padding: 12px; }
    .credit-amount { font-size: 20px; }
    .kpi-val { font-size: 17px; }
    .sku-foot { flex-direction: column; align-items: stretch; gap: 8px; }
    .sku-foot > div:last-child { justify-content: space-between; }
    .stepper { gap: 4px; padding: 8px 0 2px; }
    .step-lbl { font-size: 10px; }
    .step-time { font-size: 9px; }
    .drawer { max-width: 100%; border-left: 0; }
    .modal { max-width: 100%; }
  }
</style>
</head>
<body>
<div class="app">
  <header class="topbar">
    <div class="brand">
      <div class="brand-mark">SAP</div>
      <div style="min-width:0">
        <div class="brand-title">Anadolu Endüstri · Bayi Portalı</div>
        <div class="brand-sub">S/4HANA Cloud · SD / MM / FI</div>
      </div>
    </div>
    <div class="top-actions">
      <span class="odata-pill"><span class="dot-pulse"></span>OData 42ms</span>
      <button class="btn btn-sm" id="btn-sync" onclick="syncSap()">
        <svg id="sync-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>
        SAP Eşitle
      </button>
      <button class="btn btn-primary btn-sm" onclick="openCart()">
        Sepet <span class="badge-count" id="cart-badge" style="background:rgba(255,255,255,0.22)">0</span>
      </button>
    </div>
  </header>

  <nav class="tabbar" id="tabs">
    <button class="tab active" data-tab="genel" onclick="switchTab('genel')">Genel &amp; Kredi</button>
    <button class="tab" data-tab="atp" onclick="switchTab('atp')">Hızlı Sipariş (ATP)</button>
    <button class="tab" data-tab="siparis" onclick="switchTab('siparis')">Siparişler <span class="badge-count" id="order-badge">4</span></button>
    <button class="tab" data-tab="fatura" onclick="switchTab('fatura')">Cari &amp; e-Fatura</button>
  </nav>

  <main class="content">
    <div class="container" id="view"></div>
  </main>
</div>

<div id="overlay-root"></div>
<div id="toast-root"></div>

<script>
  var state = {
    tab: 'genel',
    search: '',
    category: 'Tümü',
    invoiceFilter: 'Tümü',
    selectedOrderId: 'SO-4500089408',
    blockedStatus: 'blocked', // blocked | approved | rejected
    creditLimit: 4200000,
    creditUsed: 2856000,
    skuQty: {},
    cart: [
      { id: 'MAT-400-CS', qty: 2 }
    ],
    skus: [
      { id: 'MAT-400-CS', name: 'Çelik Spiralli Boru DN400 (6m)', cat: 'Çelik', price: 18400, gebze: 420, izmir: 84, unit: 'boy' },
      { id: 'MAT-600-CS', name: 'Çelik Spiralli Boru DN600 (6m)', cat: 'Çelik', price: 32500, gebze: 146, izmir: 22, unit: 'boy' },
      { id: 'MAT-160-PE', name: 'PE100 Basınçlı Boru DN160 PN16', cat: 'PE100', price: 4250, gebze: 680, izmir: 190, unit: 'boy' },
      { id: 'MAT-200-PE', name: 'PE100 Basınçlı Boru DN200 PN10', cat: 'PE100', price: 5400, gebze: 38, izmir: 112, unit: 'boy' },
      { id: 'MAT-300-PVC', name: 'PVC Koruge SN8 DN300 (6m)', cat: 'PVC', price: 2980, gebze: 510, izmir: 38, unit: 'boy' },
      { id: 'MAT-110-VNA', name: 'Sürgülü Flanşlı Vana DN150 PN16', cat: 'Vana', price: 9650, gebze: 4, izmir: 9, unit: 'adet' }
    ],
    orders: [
      {
        id: 'SO-4500089408', date: '24 Ara 2026', plant: 'Gebze (1000)',
        items: 'Çelik DN400 × 12, Vana DN150 × 2', total: 240100, status: 'Yolda', step: 2,
        waybill: 'IRS-2026-88412',
        steps: [['Onaylandı','24 Ara 09:12'],['Hazırlanıyor','24 Ara 13:40'],['Yolda','25 Ara 08:15'],['Teslim','Tahmini 17:30']]
      },
      {
        id: 'SO-4500089405', date: '22 Ara 2026', plant: 'İzmir (1020)',
        items: 'PE100 DN160 × 40', total: 170000, status: 'Bloke (Kredi)', step: 0,
        waybill: 'VKM3 Beklemede',
        steps: [['Onay Bekliyor','VKM3 Kredi'],['Hazırlanıyor','—'],['Yolda','—'],['Teslim','—']]
      },
      {
        id: 'SO-4500089402', date: '19 Ara 2026', plant: 'Gebze (1000)',
        items: 'PVC Koruge DN300 × 30', total: 89400, status: 'Teslim', step: 3,
        waybill: 'IRS-2026-87904',
        steps: [['Onaylandı','19 Ara 10:05'],['Hazırlanıyor','19 Ara 14:20'],['Yolda','20 Ara 07:45'],['Teslim','20 Ara 15:10']]
      },
      {
        id: 'SO-4500089396', date: '16 Ara 2026', plant: 'Gebze (1000)',
        items: 'Çelik DN600 × 6', total: 195000, status: 'Hazırlanıyor', step: 1,
        waybill: 'Depo Toplama',
        steps: [['Onaylandı','16 Ara 11:30'],['Hazırlanıyor','25 Ara 09:00'],['Yolda','Planlandı'],['Teslim','—']]
      }
    ],
    invoices: [
      { no: 'e-FTR-2026-00412', date: '20 Ara 2026', due: '19 Oca 2027', order: 'SO-4500089402', amount: 94406, status: 'Açık', ettn: '7F4A2C91-12B8-4E0A-9C31-8A4B2C994120' },
      { no: 'e-FTR-2026-00398', date: '08 Ara 2026', due: '07 Oca 2027', order: 'SO-4500089371', amount: 312450, status: 'Açık', ettn: '3D8E9A12-55F4-4A77-B209-1C6F00428199' },
      { no: 'e-FTR-2026-00354', date: '18 Kas 2026', due: '18 Ara 2026', order: 'SO-4500089310', amount: 148200, status: 'Gecikti', ettn: '9A12C440-88D1-4B33-A104-7E2219835411' },
      { no: 'e-FTR-2026-00319', date: '04 Kas 2026', due: '04 Ara 2026', order: 'SO-4500089265', amount: 426800, status: 'Ödendi', ettn: '1B99E701-23A2-4C88-9F55-4D1120983119' }
    ]
  };

  function tl(n) {
    return '₺' + Math.round(n).toLocaleString('tr-TR');
  }

  function toast(msg) {
    var root = document.getElementById('toast-root');
    root.innerHTML = '<div class="toast"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>' + msg + '</div>';
    clearTimeout(window._t);
    window._t = setTimeout(function() { root.innerHTML = ''; }, 3000);
  }

  function syncSap() {
    var icon = document.getElementById('sync-icon');
    icon.classList.add('spin');
    setTimeout(function() {
      icon.classList.remove('spin');
      toast('SAP OData $batch eşitlendi · 42ms');
    }, 650);
  }

  function updateBadges() {
    var qtySum = state.cart.reduce(function(s, i) { return s + i.qty; }, 0);
    document.getElementById('cart-badge').textContent = String(qtySum);
    document.getElementById('order-badge').textContent = String(state.orders.length);
  }

  function switchTab(t) {
    state.tab = t;
    document.querySelectorAll('.tab').forEach(function(el) {
      el.classList.toggle('active', el.getAttribute('data-tab') === t);
    });
    render();
  }

  function statusPill(status) {
    if (status === 'Teslim' || status === 'Ödendi' || status === 'Onaylandı') return '<span class="pill pill-ok">' + status + '</span>';
    if (status === 'Yolda' || status === 'Hazırlanıyor' || status === 'Açık') return '<span class="pill pill-blue">' + status + '</span>';
    if (status === 'Gecikti' || status.indexOf('Bloke') >= 0 || status === 'Reddedildi') return '<span class="pill pill-danger">' + status + '</span>';
    return '<span class="pill pill-muted">' + status + '</span>';
  }

  function atpPill(label, count) {
    if (count <= 10) return '<span class="pill pill-danger">Kritik ' + label + ': ' + count + '</span>';
    if (count <= 50) return '<span class="pill pill-warn">' + label + ': ' + count + '</span>';
    return '<span class="pill pill-ok">' + label + ': ' + count + '</span>';
  }

  function renderGenel() {
    var pct = Math.min(100, Math.round((state.creditUsed / state.creditLimit) * 100));
    var avail = state.creditLimit - state.creditUsed;
    var activeOrder = state.orders[0];
    var blockHtml = '';
    if (state.blockedStatus === 'blocked') {
      blockHtml = '<button class="btn btn-danger btn-sm" onclick="openBlockedModal()">1 Bloke Sipariş · İncele</button>';
    } else if (state.blockedStatus === 'approved') {
      blockHtml = '<span class="pill pill-ok">VKM3 Bloke Onaylandı</span>';
    } else {
      blockHtml = '<span class="pill pill-muted">Bloke Sipariş Reddedildi</span>';
    }

    var stepsHtml = activeOrder.steps.map(function(st, i) {
      var cls = i < activeOrder.step ? 'done' : (i === activeOrder.step ? 'active' : '');
      return '<div class="step ' + cls + '"><div class="step-line"></div><div class="step-dot">' + (i < activeOrder.step ? '✓' : (i + 1)) + '</div><div class="step-lbl">' + st[0] + '</div><div class="step-time">' + st[1] + '</div></div>';
    }).join('');

    return ''
      + '<div class="card credit-banner">'
      + '  <div class="credit-top">'
      + '    <div>'
      + '      <div class="card-sub">Cari Kredi Limiti · Müşteri #100482 (Demirtaş İnşaat)</div>'
      + '      <div class="credit-amount tabular">' + tl(state.creditLimit) + ' <span style="font-size:13px;font-weight:500;color:var(--muted)">limit</span></div>'
      + '    </div>'
      + '    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' + blockHtml
      + '      <button class="btn btn-primary btn-sm" onclick="switchTab(\'atp\')">+ Hızlı Sipariş</button>'
      + '    </div>'
      + '  </div>'
      + '  <div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>'
      + '  <div class="credit-meta tabular">'
      + '    <span><strong>%' + pct + '</strong> kullanım (' + tl(state.creditUsed) + ' açık risk)</span>'
      + '    <span>Kullanılabilir: <strong style="color:var(--text)">' + tl(avail) + '</strong></span>'
      + '  </div>'
      + '</div>'
      + '<div class="kpi-grid">'
      + '  <div class="card kpi"><div class="kpi-label">Açık Sipariş</div><div class="kpi-val tabular">' + state.orders.length + ' adet</div><span class="kpi-delta pill-blue">SAP SD Aktif</span></div>'
      + '  <div class="card kpi"><div class="kpi-label">Aylık Ciro</div><div class="kpi-val tabular">₺1,48M</div><span class="kpi-delta pill-ok">+16,4%</span></div>'
      + '  <div class="card kpi"><div class="kpi-label">ATP Stok Uyum</div><div class="kpi-val tabular">%94,2</div><span class="kpi-delta pill-ok">Canlı MM</span></div>'
      + '  <div class="card kpi"><div class="kpi-label">Vadesi Geçen</div><div class="kpi-val tabular">₺148.200</div><span class="kpi-delta pill-warn">1 Fatura</span></div>'
      + '</div>'
      + '<div class="card">'
      + '  <div class="card-head"><div><div class="card-title">Son Sevkiyat · ' + activeOrder.id + '</div><div class="card-sub">' + activeOrder.items + ' · ' + activeOrder.plant + '</div></div>'
      + '    <button class="btn btn-sm" onclick="switchTab(\'siparis\')">Tüm Siparişler</button></div>'
      + '  <div class="stepper">' + stepsHtml + '</div>'
      + '</div>';
  }

  function renderAtp() {
    var cats = ['Tümü', 'Çelik', 'PE100', 'PVC', 'Vana'];
    var pills = cats.map(function(c) {
      return '<button class="filter-pill ' + (state.category === c ? 'active' : '') + '" onclick="setCat(\'' + c + '\')">' + c + '</button>';
    }).join('');

    var q = state.search.trim().toLocaleLowerCase('tr-TR');
    var list = state.skus.filter(function(s) {
      if (state.category !== 'Tümü' && s.cat !== state.category) return false;
      if (!q) return true;
      return (s.id + ' ' + s.name + ' ' + s.cat).toLocaleLowerCase('tr-TR').indexOf(q) >= 0;
    });

    var cards = list.map(function(s) {
      var qty = state.skuQty[s.id] || 1;
      return '<div class="sku-card">'
        + '<div><div class="sku-code">' + s.id + ' · ' + s.cat + '</div><div class="sku-name">' + s.name + '</div></div>'
        + '<div class="atp-row">' + atpPill('Gebze Depo', s.gebze) + atpPill('İzmir Depo', s.izmir) + '</div>'
        + '<div class="sku-foot">'
        + '  <div class="price tabular">' + tl(s.price) + ' <span style="font-size:10.5px;color:var(--muted);font-weight:500">/' + s.unit + '</span></div>'
        + '  <div style="display:flex;align-items:center;gap:6px">'
        + '    <div class="qty-ctrl"><button class="qty-btn" onclick="chgSkuQty(\'' + s.id + '\',-1)">-</button><span class="qty-val tabular">' + qty + '</span><button class="qty-btn" onclick="chgSkuQty(\'' + s.id + '\',1)">+</button></div>'
        + '    <button class="btn btn-primary btn-sm" onclick="addToCart(\'' + s.id + '\')">Sepete Ekle</button>'
        + '  </div>'
        + '</div></div>';
    }).join('');

    return '<div class="card">'
      + '<div class="card-head"><div><div class="card-title">B2B Ürün Kataloğu (Canlı ATP)</div><div class="card-sub">Gerçek zamanlı üretim yeri ve depo uygunluğu</div></div></div>'
      + '<div class="toolbar">'
      + '  <div class="search-wrap"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>'
      + '  <input class="input" id="atp-search" placeholder="Malzeme kodu veya ürün ara..." value="' + state.search.replace(/"/g, '&quot;') + '" oninput="onSearch(this.value)" /></div>'
      + pills + '</div>'
      + '<div class="sku-grid">' + (cards || '<div style="color:var(--muted);padding:20px">Eşleşen malzeme bulunamadı.</div>') + '</div>'
      + '</div>';
  }

  function renderOrders() {
    var selected = state.orders.find(function(o) { return o.id === state.selectedOrderId; }) || state.orders[0];
    var rows = state.orders.map(function(o) {
      var selStyle = o.id === selected.id ? 'background:var(--primary-soft)' : '';
      return '<tr class="clickable" style="' + selStyle + '" onclick="selectOrder(\'' + o.id + '\')">'
        + '<td><strong class="tabular">' + o.id + '</strong></td>'
        + '<td>' + o.date + '</td>'
        + '<td>' + o.plant + '</td>'
        + '<td>' + o.items + '</td>'
        + '<td class="right tabular"><strong>' + tl(o.total) + '</strong></td>'
        + '<td>' + statusPill(o.status) + '</td>'
        + '</tr>';
    }).join('');

    var stepsHtml = selected.steps.map(function(st, i) {
      var cls = i < selected.step ? 'done' : (i === selected.step ? 'active' : '');
      return '<div class="step ' + cls + '"><div class="step-line"></div><div class="step-dot">' + (i < selected.step ? '✓' : (i + 1)) + '</div><div class="step-lbl">' + st[0] + '</div><div class="step-time">' + st[1] + '</div></div>';
    }).join('');

    return '<div class="card">'
      + '<div class="card-head"><div><div class="card-title">Sevkiyat Takip · ' + selected.id + '</div><div class="card-sub">İrsaliye: ' + selected.waybill + ' · ' + selected.plant + '</div></div>' + statusPill(selected.status) + '</div>'
      + '<div class="stepper">' + stepsHtml + '</div>'
      + '</div>'
      + '<div class="card">'
      + '<div class="card-head"><div class="card-title">SAP SD Sipariş Listesi</div><div class="card-sub">Detay için satıra tıklayın</div></div>'
      + '<div class="table-wrap"><table><thead><tr><th>Belge No</th><th>Tarih</th><th>Üretim Yeri</th><th>Kalemler</th><th class="right">Net Tutar</th><th>Durum</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '</div>';
  }

  function renderInvoices() {
    var filters = ['Tümü', 'Açık', 'Gecikti', 'Ödendi'];
    var pills = filters.map(function(f) {
      return '<button class="filter-pill ' + (state.invoiceFilter === f ? 'active' : '') + '" onclick="setInvFilter(\'' + f + '\')">' + f + '</button>';
    }).join('');

    var list = state.invoices.filter(function(inv) {
      return state.invoiceFilter === 'Tümü' || inv.status === state.invoiceFilter;
    });

    var rows = list.map(function(inv) {
      return '<tr>'
        + '<td><strong class="tabular">' + inv.no + '</strong></td>'
        + '<td>' + inv.date + '</td>'
        + '<td>' + inv.due + '</td>'
        + '<td class="tabular">' + inv.order + '</td>'
        + '<td class="right tabular"><strong>' + tl(inv.amount) + '</strong></td>'
        + '<td>' + statusPill(inv.status) + '</td>'
        + '<td class="right"><button class="btn btn-sm" onclick="openInvoice(\'' + inv.no + '\')">e-Fatura</button></td>'
        + '</tr>';
    }).join('');

    return '<div class="card">'
      + '<div class="card-head"><div><div class="card-title">Cari Hesap &amp; e-Fatura (SAP FI)</div><div class="card-sub">GİB UBL-TR onaylı fatura arşivi</div></div><div style="display:flex;gap:6px;flex-wrap:wrap">' + pills + '</div></div>'
      + '<div class="table-wrap"><table><thead><tr><th>Fatura No</th><th>Tarih</th><th>Vade</th><th>Sipariş</th><th class="right">Tutar</th><th>Durum</th><th class="right">Önizleme</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '</div>';
  }

  function render() {
    var view = document.getElementById('view');
    if (state.tab === 'genel') view.innerHTML = renderGenel();
    else if (state.tab === 'atp') view.innerHTML = renderAtp();
    else if (state.tab === 'siparis') view.innerHTML = renderOrders();
    else view.innerHTML = renderInvoices();
    updateBadges();
  }

  function setCat(c) { state.category = c; render(); }
  function setInvFilter(f) { state.invoiceFilter = f; render(); }
  function selectOrder(id) { state.selectedOrderId = id; render(); }
  function onSearch(v) {
    state.search = v;
    render();
    var el = document.getElementById('atp-search');
    if (el) { el.focus(); el.setSelectionRange(v.length, v.length); }
  }
  function chgSkuQty(id, delta) {
    var next = Math.max(1, (state.skuQty[id] || 1) + delta);
    state.skuQty[id] = next;
    render();
  }
  function addToCart(id) {
    var qty = state.skuQty[id] || 1;
    var existing = state.cart.find(function(c) { return c.id === id; });
    if (existing) existing.qty += qty;
    else state.cart.push({ id: id, qty: qty });
    state.skuQty[id] = 1;
    updateBadges();
    toast(id + ' sepete eklendi (' + qty + ')');
  }
  function chgCartQty(id, delta) {
    var item = state.cart.find(function(c) { return c.id === id; });
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) state.cart = state.cart.filter(function(c) { return c.id !== id; });
    openCart();
    updateBadges();
  }
  function closeOverlay() { document.getElementById('overlay-root').innerHTML = ''; }

  function openCart() {
    var subtotal = 0;
    var itemsHtml = state.cart.map(function(ci) {
      var sku = state.skus.find(function(s) { return s.id === ci.id; });
      if (!sku) return '';
      var line = sku.price * ci.qty;
      subtotal += line;
      return '<div class="cart-item">'
        + '<div style="min-width:0"><div style="font-weight:600;font-size:12px">' + sku.name + '</div><div class="sku-code">' + sku.id + ' · ' + tl(sku.price) + '</div></div>'
        + '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0">'
        + '<div class="qty-ctrl"><button class="qty-btn" onclick="chgCartQty(\'' + ci.id + '\',-1)">-</button><span class="qty-val tabular">' + ci.qty + '</span><button class="qty-btn" onclick="chgCartQty(\'' + ci.id + '\',1)">+</button></div>'
        + '</div></div>';
    }).join('');
    var discount = subtotal * 0.12;
    var taxedBase = subtotal - discount;
    var vat = taxedBase * 0.20;
    var net = taxedBase + vat;

    document.getElementById('overlay-root').innerHTML = ''
      + '<div class="backdrop" onclick="closeOverlay()">'
      + '  <div class="drawer" onclick="event.stopPropagation()">'
      + '    <div class="d-head"><div><div class="card-title">Sipariş Sepeti</div><div class="card-sub">Bayi Fiyat Listesi · %12 İskonto</div></div><button class="btn btn-sm" onclick="closeOverlay()">✕</button></div>'
      + '    <div class="d-body" id="cart-body">' + (itemsHtml || '<div style="color:var(--muted);padding:24px 0;text-align:center">Sepetiniz boş.</div>') + '</div>'
      + '    <div class="d-foot">'
      + '      <div class="sum-row"><span>Ara Toplam</span><span class="tabular">' + tl(subtotal) + '</span></div>'
      + '      <div class="sum-row"><span>Bayi İskontosu (%12)</span><span class="tabular" style="color:var(--accent)">-' + tl(discount) + '</span></div>'
      + '      <div class="sum-row"><span>KDV (%20)</span><span class="tabular">' + tl(vat) + '</span></div>'
      + '      <div class="sum-row total"><span>Net Toplam</span><span class="tabular">' + tl(net) + '</span></div>'
      + '      <button class="btn btn-primary" style="width:100%;padding:9px" ' + (state.cart.length === 0 ? 'disabled' : '') + ' onclick="submitSapOrder(' + Math.round(net) + ')">SAP SD Sipariş Oluştur</button>'
      + '    </div>'
      + '  </div>'
      + '</div>';
  }

  function submitSapOrder(netTotal) {
    if (state.cart.length === 0) return;
    var body = document.getElementById('cart-body');
    var newId = 'SO-4500089412';
    if (state.orders.some(function(o) { return o.id === newId; })) {
      newId = 'SO-45000' + (89413 + state.orders.length);
    }
    var summary = state.cart.map(function(ci) {
      var s = state.skus.find(function(x) { return x.id === ci.id; });
      return (s ? s.cat : ci.id) + ' × ' + ci.qty;
    }).join(', ');

    body.innerHTML = '<div style="display:flex;flex-direction:column;gap:8px;padding:10px 0">'
      + '<div class="bapi-step"><span>⏳</span>BAPI_SALESORDER_CREATEFROMDAT2...</div>'
      + '<div class="bapi-step" id="bs-2" style="opacity:0.4"><span>○</span>ATP Stok Rezervasyonu (Gebze 1000)</div>'
      + '<div class="bapi-step" id="bs-3" style="opacity:0.4"><span>○</span>Belge Kaydı: ' + newId + '</div>'
      + '</div>';

    setTimeout(function() {
      var b2 = document.getElementById('bs-2');
      if (b2) { b2.style.opacity = '1'; b2.innerHTML = '<span>✓</span>ATP Stok Rezervasyonu Tamam'; }
    }, 350);

    setTimeout(function() {
      var b3 = document.getElementById('bs-3');
      if (b3) { b3.style.opacity = '1'; b3.innerHTML = '<span>✓</span>' + newId + ' oluşturuldu'; }
      state.orders.unshift({
        id: newId, date: 'Az önce', plant: 'Gebze (1000)',
        items: summary, total: netTotal, status: 'Onaylandı', step: 1,
        waybill: 'BAPI · Kuyrukta',
        steps: [['Onaylandı','Az önce'],['Hazırlanıyor','Planlandı'],['Yolda','—'],['Teslim','—']]
      });
      state.creditUsed = Math.min(state.creditLimit, state.creditUsed + netTotal);
      state.cart = [];
      state.selectedOrderId = newId;
      setTimeout(function() {
        closeOverlay();
        switchTab('siparis');
        toast('SAP SD ' + newId + ' oluşturuldu');
      }, 380);
    }, 780);
  }

  function openBlockedModal() {
    document.getElementById('overlay-root').innerHTML = ''
      + '<div class="backdrop center" onclick="closeOverlay()">'
      + '  <div class="modal" onclick="event.stopPropagation()">'
      + '    <div class="d-head"><div><div class="card-title">VKM3 · Kredi Bloke Onay Detayı</div><div class="card-sub">SO-4500089405 · İzmir (1020)</div></div><button class="btn btn-sm" onclick="closeOverlay()">✕</button></div>'
      + '    <div class="d-body">'
      + '      <div class="pill pill-danger">Risk Sınıfı: B · Limit Aşımı Uyarısı</div>'
      + '      <div class="sum-row"><span>Kalemler</span><span style="color:var(--text)">PE100 DN160 × 40</span></div>'
      + '      <div class="sum-row"><span>Sipariş Tutarı</span><span class="tabular" style="color:var(--text);font-weight:700">₺170.000</span></div>'
      + '      <div class="sum-row"><span>Gecikmiş Bakiye</span><span class="tabular" style="color:var(--danger);font-weight:700">₺148.200</span></div>'
      + '      <p style="font-size:11.5px;color:var(--muted)">Onay verildiğinde sipariş otomatik olarak İzmir Depo (1020) toplama kuyruğuna iletilir.</p>'
      + '    </div>'
      + '    <div class="d-foot" style="flex-direction:row">'
      + '      <button class="btn btn-danger" style="flex:1" onclick="resolveBlocked(\'rejected\')">Reddet</button>'
      + '      <button class="btn btn-success" style="flex:1" onclick="resolveBlocked(\'approved\')">Kredi Onayla</button>'
      + '    </div>'
      + '  </div>'
      + '</div>';
  }

  function resolveBlocked(decision) {
    state.blockedStatus = decision;
    var ord = state.orders.find(function(o) { return o.id === 'SO-4500089405'; });
    if (ord) {
      if (decision === 'approved') {
        ord.status = 'Hazırlanıyor';
        ord.step = 1;
        ord.waybill = 'VKM3 Onaylandı';
        ord.steps = [['Onaylandı','Az önce'],['Hazırlanıyor','Sırada'],['Yolda','—'],['Teslim','—']];
        toast('SO-4500089405 bloke kaldırıldı');
      } else {
        ord.status = 'Reddedildi';
        toast('SO-4500089405 reddedildi');
      }
    }
    closeOverlay();
    render();
  }

  function openInvoice(no) {
    var inv = state.invoices.find(function(x) { return x.no === no; });
    if (!inv) return;
    document.getElementById('overlay-root').innerHTML = ''
      + '<div class="backdrop" onclick="closeOverlay()">'
      + '  <div class="drawer" onclick="event.stopPropagation()">'
      + '    <div class="d-head"><div><div class="card-title">e-Fatura Önizleme</div><div class="card-sub">UBL-TR · GİB Onaylı</div></div><button class="btn btn-sm" onclick="closeOverlay()">✕</button></div>'
      + '    <div class="d-body">'
      + '      <div style="border:1px solid var(--border);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:10px">'
      + '        <div style="display:flex;justify-content:space-between;align-items:flex-start">'
      + '          <div><div style="font-weight:800;font-size:14px">Anadolu Endüstri A.Ş.</div><div style="font-size:10.5px;color:var(--muted)">VKN: 0680492104 · Gebze VD</div></div>'
      + '          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM18 14h3M14 18v3"/></svg>'
      + '        </div>'
      + '        <div style="border-top:1px solid var(--border);padding-top:8px;display:flex;flex-direction:column;gap:5px">'
      + '          <div class="sum-row"><span>Fatura No</span><span class="tabular" style="color:var(--text);font-weight:600">' + inv.no + '</span></div>'
      + '          <div class="sum-row"><span>ETTN</span><span class="sku-code">' + inv.ettn.slice(0, 18) + '…</span></div>'
      + '          <div class="sum-row"><span>Sipariş Ref</span><span class="tabular">' + inv.order + '</span></div>'
      + '          <div class="sum-row"><span>Vade Tarihi</span><span>' + inv.due + '</span></div>'
      + '          <div class="sum-row total"><span>Genel Toplam</span><span class="tabular">' + tl(inv.amount) + '</span></div>'
      + '        </div>'
      + '      </div>'
      + '    </div>'
      + '    <div class="d-foot">'
      + '      <button class="btn btn-primary" onclick="toast(\'' + inv.no + '.pdf indirildi\')">PDF İndir</button>'
      + '    </div>'
      + '  </div>'
      + '</div>';
  }

  render();
</script>
</body>
</html>`;

export const SAP_PORTAL_BLUEPRINT: AppBlueprint = {
  appName: 'SAP S/4HANA Bayi Portalı',
  clientName: 'Anadolu Endüstri A.Ş.',
  tagline: 'SD/MM/FI entegre B2B bayi sipariş & kredi portalı',
  domainPreview: 'bayi.anadoluendustri.com.tr',
  sector: 'SAP S/4HANA · B2B',
  recommendedView: 'desktop',
  pocCategory: 'sap-portal',
  integration: 'SAP S/4HANA · SD/MM/FI',
  renderMode: 'sandbox',
  customHtmlOverlay: SAP_PORTAL_HTML,
  theme: {
    primary: '#0070f2',
    secondary: '#64748b',
    accent: '#10b981',
    background: '#f8fafc',
    surface: '#ffffff',
    text: '#0f172a',
    mode: 'light',
    borderRadius: 'xl',
  },
  animationStyle: 'executive',
  featuresSummary: [
    'Canlı SAP OData eşitlenmesi ve VKM3 kredi bloke onay akışı',
    'ATP stok kontrollü B2B katalog ve slide-over sipariş sepeti',
    'BAPI_SALESORDER_CREATEFROMDAT2 ile canlı sipariş oluşturma',
    'Sevkiyat takip stepper ve UBL-TR e-Fatura önizleme çekmecesi',
  ],
  pages: [
    {
      id: 'genel',
      title: 'Genel & Kredi',
      navLabel: 'Genel',
      icon: 'dashboard',
      kpis: [
        { id: 's-k1', label: 'Kredi Limiti', value: '₺4,2M', delta: '%68 kullanım', trend: 'neutral', icon: 'wallet' },
        { id: 's-k2', label: 'Açık Sipariş', value: '4 adet', delta: 'SAP SD', trend: 'up', icon: 'package' },
        { id: 's-k3', label: 'ATP Uyum', value: '%94,2', delta: '+2,1%', trend: 'up', icon: 'check' },
        { id: 's-k4', label: 'Geciken Fatura', value: '₺148B', delta: '1 belge', trend: 'down', icon: 'alert' },
      ],
    },
  ],
};
