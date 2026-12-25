import type { AppBlueprint } from '../types/studio';

const CONSUMER_COFFEE_HTML = String.raw`<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Gloria Jean's Mobil</title>
<style>
  :root {
    --bg: #faf6f1;
    --surface: #ffffff;
    --surface-2: #f3ece2;
    --border: #e8ddd0;
    --text: #1c1412;
    --muted: #78665d;
    --primary: #c88a4b;
    --primary-soft: rgba(200, 138, 75, 0.14);
    --espresso: #1c1412;
    --accent: #2e5a44;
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

  .topbar {
    flex-shrink: 0;
    padding: 12px 16px 10px;
    background: var(--bg);
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
  }
  .greet { font-size: 15px; font-weight: 700; letter-spacing: -0.02em; }
  .store { font-size: 11px; color: var(--muted); display: flex; align-items: center; gap: 4px; margin-top: 1px; }
  .gold-pill {
    padding: 3px 9px; border-radius: 999px;
    background: var(--primary-soft); color: #8c5a27;
    font-size: 10.5px; font-weight: 700;
  }

  .main { flex: 1; overflow-y: auto; padding: 4px 16px 16px; display: flex; flex-direction: column; gap: 14px; }

  /* Loyalty Card */
  .loyalty-card {
    background: linear-gradient(135deg, #241916 0%, #3d2a21 100%);
    color: #faf6f1;
    border-radius: 18px;
    padding: 16px;
    display: flex; align-items: center; gap: 14px;
    box-shadow: 0 12px 26px -10px rgba(28, 20, 18, 0.35);
  }
  .ring-wrap { position: relative; width: 78px; height: 78px; flex-shrink: 0; }
  .ring-center {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
  }
  .ring-num { font-size: 17px; font-weight: 800; line-height: 1; }
  .ring-den { font-size: 9.5px; color: rgba(250,246,241,0.65); margin-top: 2px; }
  .loy-title { font-size: 11px; font-weight: 700; color: #e8b882; letter-spacing: 0.04em; text-transform: uppercase; }
  .loy-main { font-size: 14px; font-weight: 700; margin-top: 2px; }
  .loy-sub { font-size: 11px; color: rgba(250,246,241,0.72); margin-top: 3px; }

  /* Section */
  .sec-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  .sec-title { font-size: 13.5px; font-weight: 700; letter-spacing: -0.01em; }
  .sec-link { border: 0; background: transparent; color: var(--primary); font-size: 11.5px; font-weight: 700; cursor: pointer; }

  /* Campaigns */
  .camp-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .camp-card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 14px; padding: 12px; cursor: pointer;
    display: flex; flex-direction: column; gap: 6px;
    transition: transform 0.12s, border-color 0.15s;
  }
  .camp-card:hover { border-color: var(--primary); }
  .camp-badge { font-size: 9.5px; font-weight: 700; color: var(--accent); text-transform: uppercase; letter-spacing: 0.04em; }
  .camp-name { font-size: 12.5px; font-weight: 700; line-height: 1.25; }
  .camp-price { font-size: 12px; font-weight: 700; color: var(--primary); }

  /* Category pills */
  .cats { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
  .cat-pill {
    padding: 6px 12px; border-radius: 999px;
    border: 1px solid var(--border); background: var(--surface);
    color: var(--muted); font-size: 11.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
  }
  .cat-pill.active { background: var(--espresso); color: #faf6f1; border-color: var(--espresso); }

  /* Menu list */
  .menu-list { display: flex; flex-direction: column; gap: 8px; }
  .menu-item {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 14px; padding: 10px; cursor: pointer;
    display: flex; align-items: center; gap: 12px;
    transition: border-color 0.15s, transform 0.12s;
  }
  .menu-item:hover { border-color: var(--primary); }
  .menu-item:active { transform: scale(0.99); }
  .cup-box {
    width: 52px; height: 52px; border-radius: 12px;
    background: var(--surface-2); flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
  }
  .m-info { flex: 1; min-width: 0; }
  .m-name { font-size: 13px; font-weight: 700; }
  .m-sub { font-size: 11px; color: var(--muted); }
  .m-right { text-align: right; flex-shrink: 0; }
  .m-price { font-size: 13px; font-weight: 800; color: var(--espresso); }
  .m-add {
    margin-top: 3px; width: 24px; height: 24px; border-radius: 999px;
    background: var(--espresso); color: #faf6f1; font-size: 14px; font-weight: 700;
    display: inline-flex; align-items: center; justify-content: center;
  }

  /* Cart */
  .cart-row {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 12px; padding: 11px;
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
  }
  .qty-wrap { display: inline-flex; align-items: center; gap: 6px; background: var(--surface-2); border-radius: 8px; padding: 2px; }
  .qbtn { width: 24px; height: 24px; border: 0; border-radius: 6px; background: var(--surface); color: var(--text); font-weight: 700; cursor: pointer; }

  /* Primary Button */
  .cta {
    width: 100%; border: 0; border-radius: 13px;
    background: var(--espresso); color: #faf6f1;
    padding: 12px; font-size: 13px; font-weight: 700; cursor: pointer;
    transition: opacity 0.15s;
  }
  .cta:hover { opacity: 0.92; }
  .cta-accent { background: var(--primary); color: #1c1412; }

  /* QR Ticket */
  .qr-card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 18px; padding: 20px 16px; text-align: center;
    display: flex; flex-direction: column; align-items: center; gap: 10px;
  }
  .qr-box {
    padding: 12px; background: #fff; border: 1px solid var(--border); border-radius: 14px;
  }

  /* Bottom Sheet */
  .backdrop {
    position: fixed; inset: 0; background: rgba(28, 20, 18, 0.48);
    backdrop-filter: blur(2px); z-index: 60;
    display: flex; align-items: flex-end;
    animation: fade 0.15s ease;
  }
  @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
  .sheet {
    width: 100%; background: var(--surface);
    border-radius: 22px 22px 0 0; padding: 14px 16px 18px;
    max-height: 86%; overflow-y: auto;
    display: flex; flex-direction: column; gap: 14px;
    animation: slideUp 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  }
  @keyframes slideUp { from { transform: translateY(40px); } to { transform: translateY(0); } }
  .grabber { width: 38px; height: 4px; border-radius: 999px; background: var(--border); margin: 0 auto; }
  .opt-group-label { font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 6px; }
  .opt-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
  .opt-row.four { grid-template-columns: repeat(2, 1fr); }
  .opt-btn {
    border: 1.5px solid var(--border); background: var(--surface);
    color: var(--text); border-radius: 10px; padding: 8px 6px;
    font-size: 11.5px; font-weight: 600; cursor: pointer; text-align: center;
  }
  .opt-btn.active { border-color: var(--primary); background: var(--primary-soft); color: var(--espresso); }

  /* Bottom Nav */
  .bnav {
    flex-shrink: 0; height: 58px;
    background: var(--surface); border-top: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-around;
  }
  .bnav-btn {
    position: relative; flex: 1; height: 100%; border: 0; background: transparent;
    color: var(--muted); font-size: 10.5px; font-weight: 600;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; cursor: pointer;
  }
  .bnav-btn.active { color: var(--espresso); }
  .nav-badge {
    position: absolute; top: 7px; right: calc(50% - 17px);
    min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px;
    background: var(--primary); color: #fff; font-size: 9.5px; font-weight: 800;
    display: inline-flex; align-items: center; justify-content: center;
  }

  .toast {
    position: fixed; bottom: 68px; left: 14px; right: 14px; z-index: 90;
    background: var(--espresso); color: #faf6f1; padding: 10px 13px;
    border-radius: 11px; font-size: 12px; font-weight: 600;
    box-shadow: 0 10px 26px rgba(28,20,18,0.28); text-align: center;
  }
</style>
</head>
<body>
<div class="app">
  <header class="topbar">
    <div>
      <div class="greet">Merhaba, Kerem</div>
      <div class="store">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0Z"/><circle cx="12" cy="10" r="3"/></svg>
        Nişantaşı Mağaza · 240m
      </div>
    </div>
    <span class="gold-pill">Gold Üye</span>
  </header>

  <main class="main" id="main"></main>

  <nav class="bnav">
    <button class="bnav-btn active" data-tab="kesfet" onclick="switchTab('kesfet')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
      <span>Keşfet</span>
    </button>
    <button class="bnav-btn" data-tab="menu" onclick="switchTab('menu')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/></svg>
      <span>Menü</span>
    </button>
    <button class="bnav-btn" data-tab="sepet" onclick="switchTab('sepet')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
      <span>Sepet</span>
      <span class="nav-badge" id="cart-badge" style="display:none">0</span>
    </button>
    <button class="bnav-btn" data-tab="qr" onclick="switchTab('qr')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM18 14h3M14 18v3"/></svg>
      <span>QR</span>
    </button>
  </nav>
</div>

<div id="sheet-root"></div>
<div id="toast-root"></div>

<script>
  var state = {
    tab: 'kesfet',
    cat: 'Tümü',
    beans: 12,
    cart: [],
    pickupOrder: null,
    sheetItem: null,
    custom: { size: 'Tall', milk: 'Normal', shot: 0 },
    menu: [
      { id: 'c1', name: 'Buzlu Caramel Latte', cat: 'Buzlu', price: 145, cal: '210 kcal', color: '#c88a4b', type: 'iced' },
      { id: 'c2', name: 'Flat White', cat: 'Sıcak', price: 128, cal: '140 kcal', color: '#6f4e37', type: 'hot' },
      { id: 'c3', name: 'Voltage Chiller', cat: 'Chiller', price: 168, cal: '320 kcal', color: '#8b5a2b', type: 'chiller' },
      { id: 'c4', name: 'White Chocolate Mocha', cat: 'Sıcak', price: 155, cal: '290 kcal', color: '#a67b5b', type: 'hot' },
      { id: 'c5', name: 'Iced Americano', cat: 'Buzlu', price: 112, cal: '15 kcal', color: '#3b2f2f', type: 'iced' },
      { id: 'c6', name: 'Mango Passion Chiller', cat: 'Chiller', price: 162, cal: '240 kcal', color: '#d97706', type: 'chiller' },
      { id: 'c7', name: 'San Sebastian Cheesecake', cat: 'Tatlı', price: 175, cal: '410 kcal', color: '#d4a373', type: 'dessert' },
      { id: 'c8', name: 'Bademli Kruvasan', cat: 'Tatlı', price: 118, cal: '340 kcal', color: '#b08968', type: 'dessert' }
    ]
  };

  var SIZE_PRICE = { Tall: 0, Grande: 18, Venti: 32 };
  var MILK_PRICE = { Normal: 0, Yulaf: 20, Badem: 20, Laktozsuz: 10 };
  var SHOT_PRICE = { 0: 0, 1: 24, 2: 44 };

  function tl(n) { return '₺' + Math.round(n).toLocaleString('tr-TR'); }

  function cupSvg(item) {
    if (item.type === 'dessert') {
      return '<svg width="32" height="32" viewBox="0 0 36 36"><path d="M6 26h24v4H6z" fill="#e8ddd0"/><path d="M8 26 26 11l3 15H8Z" fill="' + item.color + '"/><path d="M10 21l14-8" stroke="#fff" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"/></svg>';
    }
    if (item.type === 'iced' || item.type === 'chiller') {
      return '<svg width="30" height="34" viewBox="0 0 32 36"><path d="M19 3l-2 9" stroke="#1c1412" stroke-width="2" stroke-linecap="round"/><path d="M8 12h16l-2 20H10L8 12Z" fill="' + item.color + '" fill-opacity="0.88"/><path d="M7 12h18" stroke="#1c1412" stroke-width="2" stroke-linecap="round"/><rect x="11" y="16" width="5" height="5" rx="1" fill="#fff" fill-opacity="0.5"/><rect x="16" y="21" width="4" height="4" rx="1" fill="#fff" fill-opacity="0.4"/></svg>';
    }
    return '<svg width="30" height="30" viewBox="0 0 36 36"><path d="M8 14h16v9a8 8 0 0 1-16 0v-9Z" fill="' + item.color + '"/><path d="M24 16h3a3 3 0 0 1 0 6h-3" fill="none" stroke="' + item.color + '" stroke-width="2.5"/><path d="M13 10c0-2 2-2 2-4M19 10c0-2 2-2 2-4" stroke="#c88a4b" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
  }

  function qrSvg(code) {
    var rects = '';
    var seed = code.length * 17 + 7;
    for (var y = 0; y < 9; y++) {
      for (var x = 0; x < 9; x++) {
        var isCorner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
        if (isCorner) continue;
        if (((x * 7 + y * 13 + seed) % 3) !== 0) {
          rects += '<rect x="' + (x * 10 + 10) + '" y="' + (y * 10 + 10) + '" width="8" height="8" rx="1.5" fill="#1c1412"/>';
        }
      }
    }
    return '<svg width="136" height="136" viewBox="0 0 110 110">'
      + '<rect x="10" y="10" width="26" height="26" rx="4" fill="none" stroke="#1c1412" stroke-width="4"/><rect x="17" y="17" width="12" height="12" rx="2" fill="#c88a4b"/>'
      + '<rect x="74" y="10" width="26" height="26" rx="4" fill="none" stroke="#1c1412" stroke-width="4"/><rect x="81" y="17" width="12" height="12" rx="2" fill="#1c1412"/>'
      + '<rect x="10" y="74" width="26" height="26" rx="4" fill="none" stroke="#1c1412" stroke-width="4"/><rect x="17" y="81" width="12" height="12" rx="2" fill="#1c1412"/>'
      + rects + '</svg>';
  }

  function toast(msg) {
    var r = document.getElementById('toast-root');
    r.innerHTML = '<div class="toast">' + msg + '</div>';
    clearTimeout(window._ct);
    window._ct = setTimeout(function() { r.innerHTML = ''; }, 2600);
  }

  function updateBadge() {
    var b = document.getElementById('cart-badge');
    var n = state.cart.reduce(function(s, i) { return s + i.qty; }, 0);
    if (n > 0) { b.style.display = 'inline-flex'; b.textContent = String(n); }
    else b.style.display = 'none';
  }

  function switchTab(t) {
    state.tab = t;
    document.querySelectorAll('.bnav-btn').forEach(function(el) {
      el.classList.toggle('active', el.getAttribute('data-tab') === t);
    });
    render();
  }

  function setCat(c) { state.cat = c; render(); }

  function openSheet(id) {
    var item = state.menu.find(function(m) { return m.id === id; });
    if (!item) return;
    state.sheetItem = item;
    state.custom = { size: 'Tall', milk: 'Normal', shot: 0 };
    renderSheet();
  }

  function closeSheet() {
    state.sheetItem = null;
    document.getElementById('sheet-root').innerHTML = '';
  }

  function setOpt(key, val) {
    state.custom[key] = val;
    renderSheet();
  }

  function currentSheetPrice() {
    var it = state.sheetItem;
    if (!it) return 0;
    if (it.type === 'dessert') return it.price;
    return it.price + SIZE_PRICE[state.custom.size] + MILK_PRICE[state.custom.milk] + SHOT_PRICE[state.custom.shot];
  }

  function renderSheet() {
    var it = state.sheetItem;
    if (!it) return;
    var isDrink = it.type !== 'dessert';
    var price = currentSheetPrice();

    var customHtml = isDrink ? (''
      + '<div><div class="opt-group-label">Boy</div><div class="opt-row">'
      + ['Tall', 'Grande', 'Venti'].map(function(s) {
          return '<button class="opt-btn ' + (state.custom.size === s ? 'active' : '') + '" onclick="setOpt(\'size\',\'' + s + '\')">' + s + (SIZE_PRICE[s] ? ' +' + SIZE_PRICE[s] + '₺' : '') + '</button>';
        }).join('') + '</div></div>'
      + '<div><div class="opt-group-label">Süt Seçimi</div><div class="opt-row four">'
      + ['Normal', 'Yulaf', 'Badem', 'Laktozsuz'].map(function(m) {
          return '<button class="opt-btn ' + (state.custom.milk === m ? 'active' : '') + '" onclick="setOpt(\'milk\',\'' + m + '\')">' + m + (MILK_PRICE[m] ? ' +' + MILK_PRICE[m] + '₺' : '') + '</button>';
        }).join('') + '</div></div>'
      + '<div><div class="opt-group-label">Ekstra Shot</div><div class="opt-row">'
      + [0, 1, 2].map(function(sh) {
          return '<button class="opt-btn ' + (state.custom.shot === sh ? 'active' : '') + '" onclick="setOpt(\'shot\',' + sh + ')">' + (sh === 0 ? 'Standart' : '+' + sh + ' Shot (+' + SHOT_PRICE[sh] + '₺)') + '</button>';
        }).join('') + '</div></div>'
    ) : '<p style="font-size:12px;color:var(--muted)">Taze günlük servis. Isıtılmış olarak teslim edilir.</p>';

    document.getElementById('sheet-root').innerHTML = ''
      + '<div class="backdrop" onclick="closeSheet()">'
      + '  <div class="sheet" onclick="event.stopPropagation()">'
      + '    <div class="grabber"></div>'
      + '    <div style="display:flex;align-items:center;gap:12px">'
      + '      <div class="cup-box" style="width:56px;height:56px">' + cupSvg(it) + '</div>'
      + '      <div style="flex:1"><div style="font-size:15px;font-weight:800">' + it.name + '</div><div style="font-size:11.5px;color:var(--muted)">' + it.cat + ' · ' + it.cal + '</div></div>'
      + '    </div>'
      + customHtml
      + '    <button class="cta cta-accent tabular" onclick="addCustomized()">Sepete Ekle · ' + tl(price) + '</button>'
      + '  </div>'
      + '</div>';
  }

  function addCustomized() {
    var it = state.sheetItem;
    if (!it) return;
    var unitPrice = currentSheetPrice();
    var note = it.type === 'dessert'
      ? 'Günlük taze'
      : state.custom.size + ' · ' + state.custom.milk + (state.custom.shot ? ' · +' + state.custom.shot + ' Shot' : '');
    state.cart.push({ id: Date.now() + Math.random(), name: it.name, note: note, price: unitPrice, qty: 1 });
    closeSheet();
    updateBadge();
    toast(it.name + ' sepete eklendi');
  }

  function chgCart(idx, delta) {
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
    updateBadge();
    render();
  }

  function placeOrder() {
    if (state.cart.length === 0) return;
    var total = state.cart.reduce(function(s, i) { return s + i.price * i.qty; }, 0);
    var qty = state.cart.reduce(function(s, i) { return s + i.qty; }, 0);
    state.beans = Math.min(15, state.beans + qty);
    state.pickupOrder = {
      code: '#GJ-' + (284 + Math.floor(Math.random() * 50)),
      total: total,
      items: state.cart.slice()
    };
    state.cart = [];
    updateBadge();
    switchTab('qr');
    toast('Siparişiniz alındı · +' + qty + ' Çekirdek kazandınız');
  }

  function renderKesfet() {
    var r = 32;
    var circ = 2 * Math.PI * r;
    var pct = Math.min(1, state.beans / 15);
    var offset = circ * (1 - pct);
    var rem = Math.max(0, 15 - state.beans);

    var quickItems = state.menu.slice(0, 2).map(function(m) {
      return '<div class="menu-item" onclick="openSheet(\'' + m.id + '\')">'
        + '<div class="cup-box">' + cupSvg(m) + '</div>'
        + '<div class="m-info"><div class="m-name">' + m.name + '</div><div class="m-sub">' + m.cat + ' · ' + m.cal + '</div></div>'
        + '<div class="m-right"><div class="m-price tabular">' + tl(m.price) + '</div><span class="m-add">+</span></div>'
        + '</div>';
    }).join('');

    return ''
      + '<div class="loyalty-card">'
      + '  <div class="ring-wrap">'
      + '    <svg width="78" height="78" viewBox="0 0 78 78" style="transform:rotate(-90deg)">'
      + '      <circle cx="39" cy="39" r="' + r + '" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="6"/>'
      + '      <circle cx="39" cy="39" r="' + r + '" fill="none" stroke="#c88a4b" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '" style="transition:stroke-dashoffset 0.5s ease"/>'
      + '    </svg>'
      + '    <div class="ring-center"><span class="ring-num tabular">' + state.beans + '</span><span class="ring-den">/ 15</span></div>'
      + '  </div>'
      + '  <div>'
      + '    <div class="loy-title">Gold Sadakat</div>'
      + '    <div class="loy-main">' + (rem > 0 ? 'Bedava içecek için ' + rem + ' kaldı' : '1 Bedava İçecek Kazandınız!') + '</div>'
      + '    <div class="loy-sub">Her siparişte çekirdek topla</div>'
      + '  </div>'
      + '</div>'
      + '<div><div class="sec-head"><span class="sec-title">Öne Çıkanlar</span><button class="sec-link" onclick="switchTab(\'menu\')">Tüm Menü →</button></div>'
      + '  <div class="camp-row">'
      + '    <div class="camp-card" onclick="openSheet(\'c3\')"><span class="camp-badge">Sezon Favorisi</span>' + cupSvg(state.menu[2]) + '<div class="camp-name">Voltage Chiller</div><div class="camp-price tabular">₺168</div></div>'
      + '    <div class="camp-card" onclick="openSheet(\'c7\')"><span class="camp-badge">İkili Menü</span>' + cupSvg(state.menu[6]) + '<div class="camp-name">San Sebastian</div><div class="camp-price tabular">₺175</div></div>'
      + '  </div>'
      + '</div>'
      + '<div><div class="sec-head"><span class="sec-title">Tekrar Sipariş</span></div><div class="menu-list">' + quickItems + '</div></div>';
  }

  function renderMenu() {
    var cats = ['Tümü', 'Sıcak', 'Buzlu', 'Chiller', 'Tatlı'];
    var pills = cats.map(function(c) {
      return '<button class="cat-pill ' + (state.cat === c ? 'active' : '') + '" onclick="setCat(\'' + c + '\')">' + c + '</button>';
    }).join('');
    var list = state.menu.filter(function(m) { return state.cat === 'Tümü' || m.cat === state.cat; });
    var items = list.map(function(m) {
      return '<div class="menu-item" onclick="openSheet(\'' + m.id + '\')">'
        + '<div class="cup-box">' + cupSvg(m) + '</div>'
        + '<div class="m-info"><div class="m-name">' + m.name + '</div><div class="m-sub">' + m.cat + ' · ' + m.cal + '</div></div>'
        + '<div class="m-right"><div class="m-price tabular">' + tl(m.price) + '</div><span class="m-add">+</span></div>'
        + '</div>';
    }).join('');
    return '<div class="cats">' + pills + '</div><div class="menu-list">' + items + '</div>';
  }

  function renderSepet() {
    if (state.cart.length === 0) {
      return '<div class="qr-card" style="padding:36px 16px">'
        + '<div style="font-size:14px;font-weight:700">Sepetiniz boş</div>'
        + '<div style="font-size:12px;color:var(--muted)">Menüden favori içeceğinizi özelleştirin.</div>'
        + '<button class="cta" style="margin-top:8px" onclick="switchTab(\'menu\')">Menüye Git</button>'
        + '</div>';
    }
    var total = 0;
    var rows = state.cart.map(function(c, i) {
      total += c.price * c.qty;
      return '<div class="cart-row">'
        + '<div style="min-width:0"><div style="font-weight:700;font-size:12.5px">' + c.name + '</div><div style="font-size:10.5px;color:var(--muted)">' + c.note + '</div><div style="font-size:12px;font-weight:700;color:var(--primary);margin-top:2px" class="tabular">' + tl(c.price * c.qty) + '</div></div>'
        + '<div class="qty-wrap"><button class="qbtn" onclick="chgCart(' + i + ',-1)">-</button><span class="tabular" style="min-width:16px;text-align:center;font-weight:700;font-size:12px">' + c.qty + '</span><button class="qbtn" onclick="chgCart(' + i + ',1)">+</button></div>'
        + '</div>';
    }).join('');
    return '<div style="display:flex;flex-direction:column;gap:8px">' + rows + '</div>'
      + '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:13px;display:flex;justify-content:space-between;align-items:center">'
      + '<span style="font-weight:600;color:var(--muted)">Toplam</span><strong style="font-size:17px" class="tabular">' + tl(total) + '</strong></div>'
      + '<button class="cta cta-accent" onclick="placeOrder()">Siparişi Onayla · Gel-Al QR</button>';
  }

  function renderQr() {
    if (state.pickupOrder) {
      var o = state.pickupOrder;
      return '<div class="qr-card">'
        + '<span class="gold-pill" style="background:rgba(46,90,68,0.12);color:var(--accent)">Hazırlanıyor · ~3 dk</span>'
        + '<div style="font-size:22px;font-weight:800;letter-spacing:-0.02em" class="tabular">' + o.code + '</div>'
        + '<div class="qr-box">' + qrSvg(o.code) + '</div>'
        + '<div style="font-size:12px;color:var(--muted)">Barista teslim noktasında bu QR kodu okutun</div>'
        + '<div style="font-size:13px;font-weight:700" class="tabular">Ödenen: ' + tl(o.total) + '</div>'
        + '</div>';
    }
    return '<div class="qr-card">'
      + '<span class="gold-pill">Gold Üye Kartı</span>'
      + '<div class="qr-box">' + qrSvg('GOLD-KEREM-12') + '</div>'
      + '<div style="font-size:13px;font-weight:700" class="tabular">' + state.beans + ' / 15 Çekirdek</div>'
      + '<div style="font-size:11.5px;color:var(--muted)">Kasada okutarak puan kazanın</div>'
      + '</div>';
  }

  function render() {
    var m = document.getElementById('main');
    if (state.tab === 'kesfet') m.innerHTML = renderKesfet();
    else if (state.tab === 'menu') m.innerHTML = renderMenu();
    else if (state.tab === 'sepet') m.innerHTML = renderSepet();
    else m.innerHTML = renderQr();
    updateBadge();
  }

  render();
</script>
</body>
</html>`;

export const CONSUMER_COFFEE_BLUEPRINT: AppBlueprint = {
  appName: "Gloria Jean's Mobil",
  clientName: "Gloria Jean's Coffees",
  tagline: 'Sadakat kartı, özelleştirme ve Gel-Al QR sipariş',
  domainPreview: 'app.gloriajeans.com.tr',
  sector: 'Perakende · Sadakat App',
  recommendedView: 'mobile',
  pocCategory: 'consumer-mobile',
  integration: 'CRM & POS Sadakat',
  renderMode: 'sandbox',
  customHtmlOverlay: CONSUMER_COFFEE_HTML,
  theme: {
    primary: '#c88a4b',
    secondary: '#2e5a44',
    accent: '#2e5a44',
    background: '#faf6f1',
    surface: '#ffffff',
    text: '#1c1412',
    mode: 'light',
    borderRadius: '2xl',
  },
  animationStyle: 'smooth',
  featuresSummary: [
    'Animasyonlu SVG Gold sadakat çekirdek halkası (12/15)',
    'Özel SVG kahve illüstrasyonlu kategori filtreli menü',
    'Dokunmatik alt çekmece (Boy / Süt / Ekstra Shot + canlı fiyat)',
    'Canlı sepet rozeti ve QR kodlu mağaza teslim fişi',
  ],
  pages: [
    {
      id: 'kesfet',
      title: 'Keşfet',
      navLabel: 'Keşfet',
      icon: 'dashboard',
      kpis: [
        { id: 'g-k1', label: 'Çekirdek', value: '12 / 15', delta: 'Gold Üye', trend: 'up', icon: 'check' },
      ],
    },
  ],
};
