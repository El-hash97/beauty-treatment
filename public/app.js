/* ══════════════════════════════════════════════
   SKS BEAUTY TREATMENT — POS FRONTEND
══════════════════════════════════════════════ */

// ─── API CLIENT ────────────────────────────────
const API = {
  base: '/api',
  token: null,

  headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this.token) h['Authorization'] = `Bearer ${this.token}`;
    return h;
  },

  async req(method, path, body) {
    const opts = { method, headers: this.headers() };
    if (body !== undefined) opts.body = JSON.stringify(body);
    const res = await fetch(this.base + path, opts);
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      logout();
      return;
    }
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  },

  get:    (p)    => API.req('GET',    p),
  post:   (p, b) => API.req('POST',   p, b),
  put:    (p, b) => API.req('PUT',    p, b),
  delete: (p)    => API.req('DELETE', p),
};

// ─── STATE ─────────────────────────────────────
const state = {
  user: null,
  page: 'dashboard',
  // POS
  cart: [],
  treatments: [],
  categories: [],
  discounts: [],
  activeCategory: 'all',
  customerType: 'non_member',
  appliedDiscount: null,
  paymentMethod: null,
};

// ─── UTILS ─────────────────────────────────────
function idr(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}
function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtDateTime(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function $(id) { return document.getElementById(id); }

// ─── TOAST ─────────────────────────────────────
function toast(msg, type = 'default', duration = 3000) {
  const icons = {
    success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`,
    error:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    default: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${icons[type] || icons.default}<span>${esc(msg)}</span>`;
  $('toast-container').appendChild(el);
  setTimeout(() => {
    el.style.animation = 'toast-out .2s ease forwards';
    setTimeout(() => el.remove(), 200);
  }, duration);
}

// ─── MODAL ─────────────────────────────────────
function openModal({ title, body, footer = '', size = '' }) {
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = body;
  $('modal-footer').innerHTML = footer;
  $('modal').className = `modal${size ? ' ' + size : ''}`;
  $('modal-overlay').classList.remove('hidden');
}
function closeModal() {
  $('modal-overlay').classList.add('hidden');
}

// ─── AUTH ───────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();
  const btn = $('login-btn');
  const errEl = $('login-error');
  const username = $('login-username').value.trim();
  const password = $('login-password').value;

  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px"></div>';
  errEl.classList.add('hidden');

  try {
    const data = await API.post('/auth/login', { username, password });
    API.token = data.token;
    state.user = data.user;
    localStorage.setItem('sks_token', data.token);
    localStorage.setItem('sks_user', JSON.stringify(data.user));
    bootApp();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>Masuk</span>';
  }
}

function logout() {
  API.token = null;
  state.user = null;
  state.cart = [];
  localStorage.removeItem('sks_token');
  localStorage.removeItem('sks_user');
  $('app').classList.add('hidden');
  $('login-screen').classList.remove('hidden');
  $('login-username').value = '';
  $('login-password').value = '';
}

// ─── NAVIGATION ────────────────────────────────
const PAGE_TITLES = {
  dashboard: 'Dashboard',
  pos:       'Kasir / Point of Sale',
  treatments:'Manajemen Treatment',
  members:   'Database Member',
  history:   'Riwayat Transaksi',
  users:     'Manajemen Pengguna',
  settings:  'Pengaturan',
};

async function navigate(page) {
  state.page = page;
  $('page-title').textContent = PAGE_TITLES[page] || page;
  $('topbar-actions').innerHTML = '';
  $('page-content').innerHTML = '<div class="loading-state"><div class="spinner"></div></div>';

  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });

  const renders = {
    dashboard: renderDashboard,
    pos:       renderPOS,
    treatments:renderTreatments,
    members:   renderMembers,
    history:   renderHistory,
    users:     renderUsers,
    settings:  renderSettings,
  };
  await (renders[page] || renderDashboard)();
}

// ─── DASHBOARD ─────────────────────────────────
let _charts = {};

function destroyCharts() {
  Object.values(_charts).forEach(c => { try { c.destroy(); } catch {} });
  _charts = {};
}

async function renderDashboard() {
  destroyCharts();
  try {
    const [summary, analytics] = await Promise.all([
      API.get('/transactions/summary'),
      API.get('/transactions/analytics'),
    ]);

    $('page-content').innerHTML = `
      <!-- Stat Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-info">
            <div class="stat-label">Pendapatan Hari Ini</div>
            <div class="stat-value">${idr(summary.today_revenue)}</div>
            <div class="stat-sub">Total penjualan hari ini</div>
          </div>
          <div class="stat-icon green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-info">
            <div class="stat-label">Transaksi Hari Ini</div>
            <div class="stat-value">${summary.today_count}</div>
            <div class="stat-sub">Total transaksi hari ini</div>
          </div>
          <div class="stat-icon blue">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-info">
            <div class="stat-label">Total Member</div>
            <div class="stat-value">${summary.total_members}</div>
            <div class="stat-sub">Member terdaftar</div>
          </div>
          <div class="stat-icon amber">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-info">
            <div class="stat-label">Total Treatment</div>
            <div class="stat-value">${summary.total_treatments}</div>
            <div class="stat-sub">Layanan tersedia</div>
          </div>
          <div class="stat-icon purple">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/></svg>
          </div>
        </div>
      </div>

      <!-- Chart Row 1: Daily Revenue — full width mixed bar+line -->
      <div class="card" style="margin-bottom:16px">
        <div class="card-header">
          <span class="card-title">Pendapatan 7 Hari Terakhir</span>
        </div>
        <div class="card-body" style="padding-bottom:16px">
          <div class="chart-wrap" style="height:270px">
            <canvas id="chart-daily"></canvas>
          </div>
        </div>
      </div>

      <!-- Chart Row 2: Top Treatments (3fr) + Customer Type Pie (2fr) -->
      <div class="charts-grid-bottom">
        <div class="card">
          <div class="card-header">
            <span class="card-title">Treatment Terpopuler</span>
          </div>
          <div class="card-body" style="padding-bottom:16px">
            <div class="chart-wrap" style="height:230px">
              <canvas id="chart-treatments"></canvas>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <span class="card-title">Tipe Pelanggan</span>
          </div>
          <div class="card-body" style="padding-bottom:16px">
            <div class="chart-wrap" style="height:230px">
              <canvas id="chart-customer"></canvas>
            </div>
          </div>
        </div>
      </div>

      <!-- Monthly Summary Table -->
      <div class="card">
        <div class="card-header"><span class="card-title">Ringkasan Bulanan</span></div>
        <div class="table-wrap">
          <table>
            <thead><tr>
              <th>Bulan</th><th>Jumlah Transaksi</th><th>Total Pendapatan</th>
            </tr></thead>
            <tbody>
              ${summary.monthly_summary.length
                ? summary.monthly_summary.map(m => `
                    <tr>
                      <td class="font-medium">${fmtMonth(m.month)}</td>
                      <td>${m.count} transaksi</td>
                      <td class="font-semibold text-accent">${idr(m.revenue)}</td>
                    </tr>`).join('')
                : `<tr><td colspan="3" class="text-muted" style="text-align:center;padding:30px">Belum ada data transaksi</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    buildDailyChart(analytics.daily);
    buildTreatmentsChart(analytics.topTreatments);
    buildCustomerChart(analytics.customerBreakdown);

  } catch (e) {
    $('page-content').innerHTML = `<div class="empty-state"><p>Gagal memuat data: ${esc(e.message)}</p></div>`;
  }
}

function fmtMonth(s) {
  if (!s) return '-';
  const [y, m] = s.split('-');
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'];
  return `${months[parseInt(m) - 1]} ${y}`;
}

function fmtShortDate(s) {
  if (!s) return '';
  const d = new Date(s + 'T00:00:00');
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
}

const CHART_COLORS = {
  green:  '#10b981', greenBg: 'rgba(16,185,129,.15)',
  blue:   '#3b82f6', blueBg:  'rgba(59,130,246,.15)',
  amber:  '#f59e0b', amberBg: 'rgba(245,158,11,.15)',
  purple: '#8b5cf6', purpleBg:'rgba(139,92,246,.15)',
  red:    '#ef4444', redBg:   'rgba(239,68,68,.15)',
  teal:   '#14b8a6', tealBg:  'rgba(20,184,166,.15)',
  pink:   '#ec4899',
};

const CHART_DEFAULTS = {
  font: { family: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif", size: 12 },
  color: '#64748b',
};

function buildDailyChart(daily) {
  const ctx = $('chart-daily')?.getContext('2d');
  if (!ctx) return;
  const revenues = daily.map(d => d.revenue);
  const labels   = daily.map(d => fmtShortDate(d.date));

  // Gradient fill for the line dataset
  function makeGradient(chartCtx) {
    const g = chartCtx.createLinearGradient(0, 0, 0, chartCtx.canvas.clientHeight || 240);
    g.addColorStop(0,   'rgba(16,185,129,.35)');
    g.addColorStop(0.6, 'rgba(16,185,129,.08)');
    g.addColorStop(1,   'rgba(16,185,129,.0)');
    return g;
  }

  _charts.daily = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          type: 'bar',
          label: 'Pendapatan Harian',
          data: revenues,
          backgroundColor: revenues.map(v => v > 0 ? '#10b981' : '#e2e8f0'),
          borderColor:     revenues.map(v => v > 0 ? '#059669' : '#cbd5e1'),
          borderWidth: 2,
          borderRadius: 7,
          borderSkipped: false,
          order: 2,
        },
        {
          type: 'line',
          label: 'Tren',
          data: revenues,
          borderColor: '#059669',
          borderWidth: 2.5,
          backgroundColor: (c) => makeGradient(c.chart.ctx),
          fill: true,
          tension: 0.42,
          pointBackgroundColor: revenues.map(v => v > 0 ? '#059669' : '#cbd5e1'),
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          pointRadius: 5,
          pointHoverRadius: 7,
          order: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,          // ← key fix: let container control height
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => items[0]?.label || '',
            label: (c) => c.datasetIndex === 0 ? `  Pendapatan: ${idr(c.raw)}` : null,
            afterBody: (items) => {
              const i = items[0]?.dataIndex ?? -1;
              const cnt = daily[i]?.count;
              return cnt > 0 ? [`  ${cnt} transaksi`] : [];
            },
          },
          filter: (item) => item.datasetIndex === 0,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { ...CHART_DEFAULTS.font, color: CHART_DEFAULTS.color },
        },
        y: {
          grid: { color: 'rgba(226,232,240,.7)' },
          border: { dash: [4, 4], display: false },
          ticks: {
            ...CHART_DEFAULTS.font, color: CHART_DEFAULTS.color,
            callback: v => v >= 1000000 ? (v/1000000).toFixed(1)+'jt'
                        : v >= 1000    ? (v/1000).toFixed(0)+'rb'
                        : v,
          },
        },
      },
    },
  });
}

function buildTreatmentsChart(treatments) {
  const ctx = $('chart-treatments')?.getContext('2d');
  if (!ctx) return;
  if (!treatments.length) {
    ctx.canvas.parentElement.innerHTML = '<div class="empty-state" style="padding:30px"><p>Belum ada data</p></div>';
    return;
  }
  const palette = [
    CHART_COLORS.green, CHART_COLORS.blue, CHART_COLORS.amber,
    CHART_COLORS.purple, CHART_COLORS.teal, CHART_COLORS.red, CHART_COLORS.pink,
  ];
  _charts.treatments = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: treatments.map(t => t.name.length > 24 ? t.name.slice(0, 22) + '…' : t.name),
      datasets: [{
        label: 'Terjual',
        data: treatments.map(t => t.qty),
        backgroundColor: palette.slice(0, treatments.length).map(c => c + 'cc'),
        borderColor:     palette.slice(0, treatments.length),
        borderWidth: 1.5,
        borderRadius: 4,
        borderSkipped: false,
      }],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: c => `  ${c.raw}× terjual  (${idr(treatments[c.dataIndex]?.revenue || 0)})`,
          },
        },
      },
      scales: {
        x: {
          grid: { color: 'rgba(226,232,240,.7)' },
          ticks: { ...CHART_DEFAULTS.font, color: CHART_DEFAULTS.color, stepSize: 1 },
        },
        y: {
          grid: { display: false },
          ticks: { ...CHART_DEFAULTS.font, color: CHART_DEFAULTS.color },
        },
      },
    },
  });
}

function buildCustomerChart(customers) {
  const ctx = $('chart-customer')?.getContext('2d');
  if (!ctx) return;
  if (!customers.length) {
    ctx.canvas.parentElement.innerHTML = '<div class="empty-state" style="padding:40px"><p>Belum ada data</p></div>';
    return;
  }
  const labelMap = { member: 'Member', non_member: 'Non Member' };
  const colorMap  = { member: CHART_COLORS.blue, non_member: CHART_COLORS.amber };
  const total = customers.reduce((s, c) => s + c.count, 0);

  _charts.customer = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: customers.map(c => labelMap[c.type] || c.type),
      datasets: [{
        data: customers.map(c => c.count),
        backgroundColor: customers.map(c => colorMap[c.type] || CHART_COLORS.purple),
        borderWidth: 3,
        borderColor: '#fff',
        hoverOffset: 8,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            ...CHART_DEFAULTS.font,
            color: CHART_DEFAULTS.color,
            padding: 16,
            usePointStyle: false,
            boxWidth: 12,
            boxHeight: 12,
          },
        },
        tooltip: {
          callbacks: {
            label: (c) => {
              const pct = ((c.raw / total) * 100).toFixed(1);
              return `  ${c.label}: ${c.raw} transaksi (${pct}%)`;
            },
          },
        },
      },
    },
  });
}

// ─── POS ───────────────────────────────────────
async function renderPOS() {
  try {
    const [treatments, categories, discounts] = await Promise.all([
      API.get('/treatments'),
      API.get('/categories'),
      API.get('/discounts'),
    ]);
    state.treatments = treatments;
    state.categories = categories;
    state.discounts = discounts;
    state.activeCategory = 'all';
    state.appliedDiscount = null;
    state.paymentMethod = null;
    state.customerType = 'non_member';

    renderPOSLayout();
  } catch (e) {
    $('page-content').innerHTML = `<div class="empty-state"><p>Gagal memuat: ${esc(e.message)}</p></div>`;
  }
}

function renderPOSLayout() {
  $('page-content').innerHTML = `
    <div class="pos-layout">
      <!-- LEFT: Treatment Catalog -->
      <div class="pos-left">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <div class="cat-tabs" id="cat-tabs"></div>
          <div class="search-wrap" style="max-width:220px">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="pos-search" placeholder="Cari treatment..." />
          </div>
        </div>
        <div class="treatment-grid" id="treatment-grid"></div>
      </div>

      <!-- RIGHT: Cart -->
      <div class="pos-right">
        <!-- Customer -->
        <div class="cart-customer">
          <div class="type-toggle">
            <div class="type-toggle-btn active" id="type-nonmember" onclick="setCustomerType('non_member')">Non Member</div>
            <div class="type-toggle-btn" id="type-member" onclick="setCustomerType('member')">Member</div>
          </div>
          <div class="customer-fields" id="customer-fields">
            <input type="text" id="cust-name" placeholder="Nama pelanggan (opsional)" />
            <input type="text" id="cust-phone" placeholder="No. HP (opsional)" />
          </div>
        </div>

        <!-- Cart Header -->
        <div class="cart-header">
          <div class="cart-title">
            Keranjang
            <span class="cart-count" id="cart-count">0</span>
          </div>
          <button class="btn btn-sm btn-danger-ghost" onclick="clearCart()" id="clear-cart-btn" style="display:none">Kosongkan</button>
        </div>

        <!-- Cart Items -->
        <div class="cart-items" id="cart-items">
          <div class="cart-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            <p>Pilih treatment untuk ditambahkan</p>
          </div>
        </div>

        <!-- Cart Footer -->
        <div class="cart-footer" id="cart-footer">
          <div class="cart-row">
            <span class="cart-row-label">Subtotal</span>
            <span class="cart-row-value" id="cart-subtotal">Rp 0</span>
          </div>
          <div class="cart-row" id="discount-row" style="display:none">
            <span class="cart-row-label" id="discount-label">Diskon</span>
            <span class="cart-row-value text-danger" id="cart-discount">- Rp 0</span>
          </div>
          <div class="cart-total-row">
            <span class="cart-total-label">Total</span>
            <span class="cart-total-value" id="cart-total">Rp 0</span>
          </div>

          <!-- Discount -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <span class="text-sm text-muted">Diskon</span>
              <button class="btn btn-sm btn-ghost" style="font-size:.75rem;padding:3px 8px" onclick="openDiscountModal()">
                + Tambah Diskon
              </button>
            </div>
            <div class="discount-btn-row" id="discount-presets"></div>
            <div id="applied-discount-info" style="display:none;margin-top:6px">
              <span class="badge badge-green" id="applied-discount-badge"></span>
              <button onclick="removeDiscount()" style="font-size:.75rem;color:var(--c-danger);margin-left:6px;background:none;border:none;cursor:pointer">Hapus</button>
            </div>
          </div>

          <!-- Payment Method -->
          <div>
            <div class="text-sm text-muted mb-1">Metode Pembayaran</div>
            <div class="payment-methods">
              <div class="payment-btn" id="pay-cash" onclick="setPayment('cash')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                Cash
              </div>
              <div class="payment-btn" id="pay-qris" onclick="setPayment('qris')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="6" height="6"/><rect x="15" y="3" width="6" height="6"/><rect x="3" y="15" width="6" height="6"/><path d="M15 15h2v2M15 21h6M21 15v6"/></svg>
                QRIS
              </div>
              <div class="payment-btn" id="pay-transfer" onclick="setPayment('transfer')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                Transfer
              </div>
            </div>
            <div id="bank-name-wrap" style="display:none;margin-top:8px">
              <input type="text" id="bank-name" placeholder="Nama bank (cth: BCA, BRI)" class="customer-fields" style="padding:7px 10px;border:1.5px solid var(--c-border);border-radius:var(--radius-sm);font-size:.82rem;width:100%;outline:none" />
            </div>
          </div>

          <button class="btn btn-primary btn-lg btn-full" id="checkout-btn" onclick="processCheckout()" disabled>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
            Proses Pembayaran
          </button>
        </div>
      </div>
    </div>
  `;

  renderCategoryTabs();
  renderTreatmentGrid();
  renderCartItems();
  renderDiscountPresets();

  $('pos-search').addEventListener('input', renderTreatmentGrid);
}

function renderCategoryTabs() {
  const tabs = $('cat-tabs');
  tabs.innerHTML = `<div class="cat-tab active" data-cat="all" onclick="setCat('all')">Semua</div>` +
    state.categories.map(c =>
      `<div class="cat-tab" data-cat="${c.id}" onclick="setCat(${c.id})">${esc(c.name)}</div>`
    ).join('');
}

function setCat(id) {
  state.activeCategory = id;
  document.querySelectorAll('.cat-tab').forEach(el => el.classList.toggle('active', String(el.dataset.cat) === String(id)));
  renderTreatmentGrid();
}

function renderTreatmentGrid() {
  const search = ($('pos-search')?.value || '').toLowerCase();
  let list = state.treatments;
  if (state.activeCategory !== 'all') list = list.filter(t => t.category_id == state.activeCategory);
  if (search) list = list.filter(t => t.name.toLowerCase().includes(search) || (t.category_name || '').toLowerCase().includes(search));

  const grid = $('treatment-grid');
  if (!list.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><p>Tidak ada treatment ditemukan</p></div>`;
    return;
  }
  grid.innerHTML = list.map(t => {
    const imgBlock = t.image_url
      ? `<div class="tc-img-wrap"><img src="${esc(t.image_url)}" alt="${esc(t.name)}" loading="lazy" onerror="this.parentElement.outerHTML='<div class=tc-placeholder><svg viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'1.5\'><circle cx=\'12\' cy=\'12\' r=\'10\'/><path d=\'M12 8v8M8 12h8\'/></svg></div>'" /></div>`
      : `<div class="tc-placeholder"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 22s-8-4.5-8-11.8A8 8 0 0 1 12 2a8 8 0 0 1 8 8.2c0 7.3-8 11.8-8 11.8z"/><circle cx="12" cy="10" r="3"/></svg></div>`;
    return `
      <div class="treatment-card" onclick="addToCart(${t.id})">
        ${imgBlock}
        <div class="tc-body">
          <div class="treatment-card-cat">${esc(t.category_name || '')}</div>
          <div class="treatment-card-name">${esc(t.name)}</div>
          ${t.description ? `<div class="text-xs text-muted" style="overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${esc(t.description)}</div>` : ''}
          <div class="treatment-card-price" style="margin-top:auto;padding-top:4px">${idr(t.price)}</div>
        </div>
      </div>`;
  }).join('');
}

function addToCart(treatmentId) {
  const treatment = state.treatments.find(t => t.id === treatmentId);
  if (!treatment) return;
  const existing = state.cart.find(i => i.id === treatmentId);
  if (existing) { existing.quantity++; }
  else { state.cart.push({ ...treatment, quantity: 1 }); }
  renderCartItems();
  toast(`${treatment.name} ditambahkan`, 'success', 1500);
}

function removeFromCart(id) {
  state.cart = state.cart.filter(i => i.id !== id);
  renderCartItems();
}

function changeQty(id, delta) {
  const item = state.cart.find(i => i.id === id);
  if (!item) return;
  item.quantity = Math.max(1, item.quantity + delta);
  renderCartItems();
}

function clearCart() {
  state.cart = [];
  state.appliedDiscount = null;
  renderCartItems();
  updateDiscountDisplay();
}

function renderCartItems() {
  const count = state.cart.reduce((s, i) => s + i.quantity, 0);
  const subtotal = state.cart.reduce((s, i) => s + i.price * i.quantity, 0);
  let discountAmt = 0;
  if (state.appliedDiscount) {
    discountAmt = state.appliedDiscount.type === 'percentage'
      ? Math.round(subtotal * state.appliedDiscount.value / 100)
      : Math.min(state.appliedDiscount.value, subtotal);
  }
  const total = subtotal - discountAmt;

  $('cart-count').textContent = count;
  $('cart-subtotal').textContent = idr(subtotal);
  $('cart-total').textContent = idr(total);

  const clearBtn = $('clear-cart-btn');
  if (clearBtn) clearBtn.style.display = state.cart.length ? '' : 'none';

  const checkoutBtn = $('checkout-btn');
  if (checkoutBtn) checkoutBtn.disabled = !state.cart.length || !state.paymentMethod;

  const cartEl = $('cart-items');
  if (!state.cart.length) {
    cartEl.innerHTML = `<div class="cart-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg><p>Pilih treatment untuk ditambahkan</p></div>`;
    return;
  }
  cartEl.innerHTML = state.cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-info">
        <div class="cart-item-name">${esc(item.name)}</div>
        <div class="cart-item-price">${idr(item.price)} × ${item.quantity} = ${idr(item.price * item.quantity)}</div>
      </div>
      <div class="cart-qty">
        <button class="cart-qty-btn" onclick="changeQty(${item.id}, -1)">−</button>
        <span class="cart-qty-num">${item.quantity}</span>
        <button class="cart-qty-btn" onclick="changeQty(${item.id}, 1)">+</button>
      </div>
      <div class="cart-item-remove" onclick="removeFromCart(${item.id})">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </div>
    </div>
  `).join('');
}

function setCustomerType(type) {
  state.customerType = type;
  $('type-member').classList.toggle('active', type === 'member');
  $('type-nonmember').classList.toggle('active', type === 'non_member');

  const fields = $('customer-fields');
  if (type === 'member') {
    fields.innerHTML = `
      <div style="display:flex;gap:6px">
        <input type="text" id="cust-member-id" placeholder="ID Member (cth: SKS001)" style="flex:1" />
        <button class="btn btn-secondary btn-sm" onclick="lookupMember()">Cek</button>
      </div>
      <input type="text" id="cust-name" placeholder="Nama member" readonly style="background:var(--c-bg)" />
      <input type="text" id="cust-phone" placeholder="No. HP" readonly style="background:var(--c-bg)" />
    `;
  } else {
    fields.innerHTML = `
      <input type="text" id="cust-name" placeholder="Nama pelanggan (opsional)" />
      <input type="text" id="cust-phone" placeholder="No. HP (opsional)" />
    `;
  }
}

async function lookupMember() {
  const mid = $('cust-member-id')?.value?.trim();
  if (!mid) return;
  try {
    const m = await API.get(`/members/${mid.toUpperCase()}`);
    $('cust-name').value = m.name;
    $('cust-phone').value = m.phone;
    toast(`Member ${m.name} ditemukan`, 'success', 2000);
  } catch {
    $('cust-name').value = '';
    $('cust-phone').value = '';
    toast('Member tidak ditemukan', 'error');
  }
}

function renderDiscountPresets() {
  const el = $('discount-presets');
  if (!el) return;
  el.innerHTML = state.discounts.map(d => {
    const isApplied = state.appliedDiscount?.id === d.id;
    return `<div class="discount-preset-btn${isApplied ? ' applied' : ''}" onclick="applyPresetDiscount(${d.id})">
      ${esc(d.name)} (${d.type === 'percentage' ? d.value + '%' : idr(d.value)})
    </div>`;
  }).join('');
}

function applyPresetDiscount(id) {
  const d = state.discounts.find(x => x.id === id);
  if (!d) return;
  if (state.appliedDiscount?.id === id) { removeDiscount(); return; }
  state.appliedDiscount = { id: d.id, type: d.type, value: d.value, reason: d.name };
  updateDiscountDisplay();
  renderDiscountPresets();
}

function removeDiscount() {
  state.appliedDiscount = null;
  updateDiscountDisplay();
  renderDiscountPresets();
}

function updateDiscountDisplay() {
  const subtotal = state.cart.reduce((s, i) => s + i.price * i.quantity, 0);
  let discountAmt = 0;
  if (state.appliedDiscount) {
    discountAmt = state.appliedDiscount.type === 'percentage'
      ? Math.round(subtotal * state.appliedDiscount.value / 100)
      : Math.min(state.appliedDiscount.value, subtotal);
  }
  const discRow = $('discount-row');
  const discInfo = $('applied-discount-info');
  if (state.appliedDiscount && discountAmt > 0) {
    if (discRow) { discRow.style.display = ''; $('cart-discount').textContent = `- ${idr(discountAmt)}`; $('discount-label').textContent = `Diskon (${state.appliedDiscount.type === 'percentage' ? state.appliedDiscount.value + '%' : 'Rp'})`; }
    if (discInfo) { discInfo.style.display = ''; $('applied-discount-badge').textContent = state.appliedDiscount.reason || 'Diskon'; }
  } else {
    if (discRow) discRow.style.display = 'none';
    if (discInfo) discInfo.style.display = 'none';
  }
  renderCartItems();
}

function openDiscountModal() {
  openModal({
    title: 'Tambah Diskon Manual',
    body: `
      <div class="form-grid">
        <div class="field-group">
          <label>Jenis Diskon</label>
          <select id="disc-type" onchange="toggleDiscountInput()">
            <option value="percentage">Persentase (%)</option>
            <option value="fixed">Nominal Tetap (Rp)</option>
          </select>
        </div>
        <div class="field-group">
          <label id="disc-val-label">Nilai Diskon (%)</label>
          <input type="number" id="disc-value" placeholder="Contoh: 10" min="1" />
        </div>
        <div class="field-group">
          <label>Keterangan (opsional)</label>
          <input type="text" id="disc-reason" placeholder="Alasan diskon" />
        </div>
      </div>
    `,
    footer: `
      <button class="btn btn-secondary" onclick="closeModal()">Batal</button>
      <button class="btn btn-primary" onclick="applyManualDiscount()">Terapkan</button>
    `,
  });
}

function toggleDiscountInput() {
  const type = $('disc-type')?.value;
  const label = $('disc-val-label');
  if (label) label.textContent = type === 'percentage' ? 'Nilai Diskon (%)' : 'Nominal Diskon (Rp)';
}

function applyManualDiscount() {
  const type = $('disc-type').value;
  const value = parseFloat($('disc-value').value);
  const reason = $('disc-reason').value.trim() || 'Diskon Manual';
  if (!value || value <= 0) { toast('Masukkan nilai diskon yang valid', 'error'); return; }
  if (type === 'percentage' && value > 100) { toast('Persentase maksimal 100%', 'error'); return; }
  state.appliedDiscount = { id: null, type, value, reason };
  updateDiscountDisplay();
  renderDiscountPresets();
  closeModal();
  toast('Diskon diterapkan', 'success');
}

function setPayment(method) {
  state.paymentMethod = method;
  ['cash', 'qris', 'transfer'].forEach(m => {
    $(`pay-${m}`)?.classList.toggle('active', m === method);
  });
  const bankWrap = $('bank-name-wrap');
  if (bankWrap) bankWrap.style.display = method === 'transfer' ? '' : 'none';
  const btn = $('checkout-btn');
  if (btn) btn.disabled = !state.cart.length;
}

async function processCheckout() {
  if (!state.cart.length) { toast('Keranjang masih kosong', 'error'); return; }
  if (!state.paymentMethod) { toast('Pilih metode pembayaran', 'error'); return; }

  const memberIdText = state.customerType === 'member' ? ($('cust-member-id')?.value?.trim() || '') : '';
  const customerName = $('cust-name')?.value?.trim() || '';
  const customerPhone = $('cust-phone')?.value?.trim() || '';
  const bankName = state.paymentMethod === 'transfer' ? ($('bank-name')?.value?.trim() || '') : '';

  if (state.paymentMethod === 'transfer' && !bankName) {
    toast('Masukkan nama bank untuk transfer', 'error'); return;
  }

  const btn = $('checkout-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:18px;height:18px;border-width:2px;border-color:rgba(255,255,255,.3);border-top-color:#fff"></div>';

  try {
    const items = state.cart.map(i => ({ id: i.id, name: i.name, price: i.price, category: i.category_name || '', quantity: i.quantity }));
    const payload = {
      customer_type: state.customerType,
      member_id_text: memberIdText,
      customer_name: customerName,
      customer_phone: customerPhone,
      items,
      discount: state.appliedDiscount ? { type: state.appliedDiscount.type, value: state.appliedDiscount.value, reason: state.appliedDiscount.reason } : null,
      payment_method: state.paymentMethod,
      bank_name: bankName,
    };
    const tx = await API.post('/transactions', payload);
    toast('Transaksi berhasil disimpan!', 'success');
    showReceiptModal(tx);
    state.cart = [];
    state.appliedDiscount = null;
    state.paymentMethod = null;
  } catch (e) {
    toast(e.message, 'error');
    btn.disabled = false;
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Proses Pembayaran`;
  }
}

// ─── RECEIPT ───────────────────────────────────
function showReceiptModal(tx) {
  openModal({
    title: 'Transaksi Berhasil',
    body: buildReceiptHTML(tx),
    footer: `
      <button class="btn btn-secondary" onclick="closeModal();navigate('pos')">Transaksi Baru</button>
      <button class="btn btn-primary" onclick="printReceipt()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
        Cetak Struk
      </button>
    `,
    size: '',
  });
  $('receipt-print').innerHTML = buildReceiptPrint(tx);
}

function buildReceiptHTML(tx) {
  const store = document.querySelector('#store-name-sidebar')?.textContent || 'SKS Beauty Treatment';
  const discountLine = tx.discount_amount > 0 ? `<div class="rcp-row"><span>Diskon (${tx.discount_reason || ''})</span><span>- ${idr(tx.discount_amount)}</span></div>` : '';
  return `
    <div class="receipt-modal">
      <div class="rcp-header">
        <div class="rcp-store-name">${esc(store)}</div>
        <div style="font-size:.75rem;color:var(--c-text-muted)">${fmtDateTime(tx.created_at)}</div>
        <div style="font-size:.75rem;color:var(--c-text-muted)">Kasir: ${esc(tx.cashier_name)}</div>
      </div>
      <hr class="rcp-divider" />
      <div class="rcp-row"><span>Pelanggan</span><span>${esc(tx.customer_name || '-')}</span></div>
      <div class="rcp-row"><span>Tipe</span><span>${tx.customer_type === 'member' ? `Member (${esc(tx.member_id_text)})` : 'Non Member'}</span></div>
      <hr class="rcp-divider" />
      ${tx.items.map(i => `<div class="rcp-row"><span>${esc(i.treatment_name)} ×${i.quantity}</span><span>${idr(i.price * i.quantity)}</span></div>`).join('')}
      <hr class="rcp-divider" />
      <div class="rcp-row"><span>Subtotal</span><span>${idr(tx.subtotal)}</span></div>
      ${discountLine}
      <div class="rcp-row rcp-grand-total"><span>TOTAL</span><span>${idr(tx.total)}</span></div>
      <div class="rcp-row"><span>Pembayaran</span><span>${tx.payment_method.toUpperCase()}${tx.bank_name ? ' - ' + tx.bank_name : ''}</span></div>
    </div>
  `;
}

function buildReceiptPrint(tx) {
  const store = document.querySelector('#store-name-sidebar')?.textContent || 'SKS Beauty Treatment';
  const discountLine = tx.discount_amount > 0 ? `<div class="rcp-row"><span>Diskon</span><span>- ${idr(tx.discount_amount)}</span></div>` : '';
  return `
    <div class="rcp-header">
      <div class="rcp-store-name">${esc(store)}</div>
      <div>${fmtDateTime(tx.created_at)}</div>
      <div>Kasir: ${esc(tx.cashier_name)}</div>
    </div>
    <hr class="rcp-divider" />
    <div class="rcp-row"><span>Pelanggan</span><span>${esc(tx.customer_name || '-')}</span></div>
    <div class="rcp-row"><span>Tipe</span><span>${tx.customer_type === 'member' ? 'Member' : 'Non Member'}</span></div>
    <hr class="rcp-divider" />
    ${tx.items.map(i => `<div class="rcp-item"><div class="rcp-item-name">${esc(i.treatment_name)}</div><div class="rcp-row"><span>${i.quantity} × ${idr(i.price)}</span><span>${idr(i.price * i.quantity)}</span></div></div>`).join('')}
    <hr class="rcp-divider" />
    <div class="rcp-row"><span>Subtotal</span><span>${idr(tx.subtotal)}</span></div>
    ${discountLine}
    <div class="rcp-row rcp-grand-total"><span>TOTAL</span><span>${idr(tx.total)}</span></div>
    <div class="rcp-row"><span>Bayar</span><span>${tx.payment_method.toUpperCase()}${tx.bank_name ? '/' + tx.bank_name : ''}</span></div>
    <div class="rcp-footer">Terima kasih telah berkunjung!<br>Sampai jumpa kembali 💚</div>
  `;
}

function printReceipt() { window.print(); }

// ─── TREATMENTS ────────────────────────────────
async function renderTreatments() {
  $('topbar-actions').innerHTML = `
    <button class="btn btn-primary" onclick="openTreatmentModal()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      Tambah Treatment
    </button>`;
  try {
    const [treatments, categories] = await Promise.all([API.get('/treatments'), API.get('/categories')]);
    state.treatments = treatments;
    state.categories = categories;
    renderTreatmentsTable(treatments, categories);
  } catch (e) {
    $('page-content').innerHTML = `<div class="empty-state"><p>Gagal memuat: ${esc(e.message)}</p></div>`;
  }
}

function renderTreatmentsTable(treatments, categories) {
  $('page-content').innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Daftar Treatment (${treatments.length})</span>
        <div class="filter-bar">
          <div class="search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="treat-search" placeholder="Cari treatment..." oninput="filterTreatments()" />
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table id="treatments-table">
          <thead><tr>
            <th>Nama Treatment</th>
            <th>Kategori</th>
            <th>Harga</th>
            <th>Deskripsi</th>
            <th style="text-align:right">Aksi</th>
          </tr></thead>
          <tbody id="treatments-tbody">
            ${renderTreatmentRows(treatments)}
          </tbody>
        </table>
      </div>
    </div>
  `;
  window._treatmentsData = treatments;
  window._categoriesData = categories;
}

function renderTreatmentRows(list) {
  if (!list.length) return `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--c-text-faint)">Belum ada treatment</td></tr>`;
  return list.map(t => `
    <tr>
      <td class="font-semibold">${esc(t.name)}</td>
      <td><span class="badge badge-green">${esc(t.category_name || '-')}</span></td>
      <td class="font-semibold text-accent">${idr(t.price)}</td>
      <td class="text-muted text-sm">${esc(t.description || '-')}</td>
      <td>
        <div class="td-actions">
          <button class="btn btn-icon btn-secondary btn-icon-sm" onclick="openTreatmentModal(${t.id})" title="Edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn btn-icon btn-danger-ghost btn-icon-sm" onclick="deleteTreatment(${t.id}, '${esc(t.name)}')" title="Hapus">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function filterTreatments() {
  const q = $('treat-search')?.value.toLowerCase() || '';
  const filtered = (window._treatmentsData || []).filter(t => t.name.toLowerCase().includes(q) || (t.category_name || '').toLowerCase().includes(q));
  $('treatments-tbody').innerHTML = renderTreatmentRows(filtered);
}

function openTreatmentModal(id) {
  const t = id ? state.treatments.find(x => x.id === id) : null;
  const cats = state.categories;

  const imgPreview = t?.image_url
    ? `<img src="${esc(t.image_url)}" class="image-upload-preview" id="t-img-preview" />
       <div class="image-upload-actions">
         <button class="image-upload-remove" onclick="removeTreatmentImage()">Hapus Foto</button>
       </div>`
    : `<div class="image-upload-placeholder" id="t-img-placeholder">
         <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
         <span>Klik atau drag foto treatment</span>
         <span style="font-size:.72rem;color:var(--c-text-faint)">JPG/PNG/WebP, maks 5MB</span>
       </div>`;

  openModal({
    title: t ? 'Edit Treatment' : 'Tambah Treatment',
    body: `
      <div class="form-grid">
        <div class="field-group">
          <label>Foto Treatment (tampil di POS)</label>
          <div class="image-upload-wrap" id="t-img-wrap" onclick="document.getElementById('t-image').click()">
            <input type="file" id="t-image" accept="image/*" style="display:none" onchange="onTreatmentImagePick(this)" />
            ${imgPreview}
          </div>
        </div>
        <div class="field-group">
          <label>Nama Treatment *</label>
          <input type="text" id="t-name" value="${esc(t?.name || '')}" placeholder="Nama treatment" />
        </div>
        <div class="form-row">
          <div class="field-group">
            <label>Harga (Rp) *</label>
            <input type="number" id="t-price" value="${t?.price || ''}" placeholder="85000" min="0" />
          </div>
          <div class="field-group">
            <label>Kategori</label>
            <select id="t-cat">
              <option value="">-- Tanpa Kategori --</option>
              ${cats.map(c => `<option value="${c.id}" ${t?.category_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field-group">
          <label>Deskripsi</label>
          <textarea id="t-desc" placeholder="Deskripsi singkat treatment...">${esc(t?.description || '')}</textarea>
        </div>
      </div>
    `,
    footer: `
      <button class="btn btn-secondary" onclick="closeModal()">Batal</button>
      <button class="btn btn-primary" onclick="saveTreatment(${id || ''})">Simpan</button>
    `,
  });
  // Store existing image URL so we can preserve it if no new file chosen
  window._currentTreatmentImageUrl = t?.image_url || null;
  window._removeTreatmentImage = false;
}

function onTreatmentImagePick(input) {
  const file = input.files[0];
  if (!file) return;
  const wrap = $('t-img-wrap');
  const url = URL.createObjectURL(file);
  wrap.innerHTML = `
    <input type="file" id="t-image" accept="image/*" style="display:none" onchange="onTreatmentImagePick(this)" />
    <img src="${url}" class="image-upload-preview" id="t-img-preview" />
    <div class="image-upload-actions">
      <button class="image-upload-remove" onclick="removeTreatmentImage()">Hapus Foto</button>
    </div>`;
  // Re-attach the new file to the hidden input
  const newInput = $('t-image');
  const dt = new DataTransfer(); dt.items.add(file); newInput.files = dt.files;
  window._removeTreatmentImage = false;
}

function removeTreatmentImage() {
  window._removeTreatmentImage = true;
  window._currentTreatmentImageUrl = null;
  const wrap = $('t-img-wrap');
  wrap.innerHTML = `
    <input type="file" id="t-image" accept="image/*" style="display:none" onchange="onTreatmentImagePick(this)" />
    <div class="image-upload-placeholder" id="t-img-placeholder">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
      <span>Klik atau drag foto treatment</span>
      <span style="font-size:.72rem;color:var(--c-text-faint)">JPG/PNG/WebP, maks 5MB</span>
    </div>`;
}

async function saveTreatment(id) {
  const name = $('t-name').value.trim();
  const price = $('t-price').value;
  const category_id = $('t-cat').value || null;
  const description = $('t-desc').value.trim();
  if (!name || !price) { toast('Nama dan harga wajib diisi', 'error'); return; }

  // Upload image if new file selected
  let image_url = window._removeTreatmentImage ? null : (window._currentTreatmentImageUrl || null);
  const fileInput = $('t-image');
  if (fileInput?.files?.length) {
    try {
      const fd = new FormData(); fd.append('image', fileInput.files[0]);
      const r = await fetch('/api/upload', { method: 'POST', headers: { Authorization: `Bearer ${API.token}` }, body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Upload gagal');
      image_url = j.url;
    } catch (e) { toast('Upload foto gagal: ' + e.message, 'error'); return; }
  }

  try {
    if (id) {
      await API.put(`/treatments/${id}`, { name, price: Number(price), category_id, description, image_url });
      toast('Treatment berhasil diperbarui', 'success');
    } else {
      await API.post('/treatments', { name, price: Number(price), category_id, description, image_url });
      toast('Treatment berhasil ditambahkan', 'success');
    }
    closeModal();
    renderTreatments();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteTreatment(id, name) {
  openModal({
    title: 'Hapus Treatment',
    body: `<div class="confirm-dialog">
      <div class="confirm-icon danger"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></div>
      <h3 style="font-size:.95rem">Hapus "${esc(name)}"?</h3>
      <p>Treatment ini tidak akan muncul di POS. Riwayat transaksi tetap tersimpan.</p>
    </div>`,
    footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="confirmDeleteTreatment(${id})">Hapus</button>`,
  });
}

async function confirmDeleteTreatment(id) {
  try {
    await API.delete(`/treatments/${id}`);
    toast('Treatment dihapus', 'success');
    closeModal();
    renderTreatments();
  } catch (e) { toast(e.message, 'error'); }
}

// ─── MEMBERS ───────────────────────────────────
async function renderMembers() {
  $('topbar-actions').innerHTML = `
    <button class="btn btn-primary" onclick="openMemberModal()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      Tambah Member
    </button>`;
  try {
    const members = await API.get('/members');
    renderMembersTable(members);
  } catch (e) {
    $('page-content').innerHTML = `<div class="empty-state"><p>Gagal memuat: ${esc(e.message)}</p></div>`;
  }
}

function renderMembersTable(members) {
  $('page-content').innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Database Member (${members.length})</span>
        <div class="filter-bar">
          <div class="search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="member-search" placeholder="Cari nama, ID, atau no. HP..." oninput="searchMembers()" />
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>ID Member</th>
            <th>Nama</th>
            <th>No. HP</th>
            <th>Total Transaksi</th>
            <th>Bergabung</th>
            <th style="text-align:right">Aksi</th>
          </tr></thead>
          <tbody id="members-tbody">${renderMemberRows(members)}</tbody>
        </table>
      </div>
    </div>
  `;
  window._membersData = members;
}

function renderMemberRows(list) {
  if (!list.length) return `<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--c-text-faint)">Belum ada member terdaftar</td></tr>`;
  return list.map(m => `
    <tr>
      <td><span class="badge badge-blue">${esc(m.member_id)}</span></td>
      <td class="font-semibold">${esc(m.name)}</td>
      <td class="text-muted">${esc(m.phone || '-')}</td>
      <td><span class="badge badge-gray">${m.total_transactions}×</span></td>
      <td class="text-muted text-sm">${fmtDate(m.created_at)}</td>
      <td>
        <div class="td-actions">
          <button class="btn btn-icon btn-secondary btn-icon-sm" onclick="openMemberModal(${m.id})" title="Edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn btn-icon btn-danger-ghost btn-icon-sm" onclick="deleteMember(${m.id}, '${esc(m.name)}')" title="Hapus">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

async function searchMembers() {
  const q = $('member-search')?.value.trim() || '';
  try {
    const members = await API.get(`/members${q ? `?search=${encodeURIComponent(q)}` : ''}`);
    $('members-tbody').innerHTML = renderMemberRows(members);
  } catch {}
}

function openMemberModal(id) {
  const m = id ? (window._membersData || []).find(x => x.id === id) : null;
  openModal({
    title: m ? 'Edit Member' : 'Tambah Member',
    body: `
      <div class="form-grid">
        <div class="field-group">
          <label>ID Member *</label>
          <input type="text" id="m-id" value="${esc(m?.member_id || '')}" placeholder="Contoh: SKS001" style="text-transform:uppercase" />
        </div>
        <div class="field-group">
          <label>Nama *</label>
          <input type="text" id="m-name" value="${esc(m?.name || '')}" placeholder="Nama lengkap member" />
        </div>
        <div class="field-group">
          <label>No. HP</label>
          <input type="text" id="m-phone" value="${esc(m?.phone || '')}" placeholder="08xx-xxxx-xxxx" />
        </div>
      </div>
    `,
    footer: `
      <button class="btn btn-secondary" onclick="closeModal()">Batal</button>
      <button class="btn btn-primary" onclick="saveMember(${id || ''})">Simpan</button>
    `,
  });
  const input = document.getElementById('m-id');
  if (input) input.addEventListener('input', () => { input.value = input.value.toUpperCase(); });
}

async function saveMember(id) {
  const member_id = $('m-id').value.trim().toUpperCase();
  const name = $('m-name').value.trim();
  const phone = $('m-phone').value.trim();
  if (!member_id || !name) { toast('ID Member dan nama wajib diisi', 'error'); return; }
  try {
    if (id) { await API.put(`/members/${id}`, { member_id, name, phone }); toast('Member berhasil diperbarui', 'success'); }
    else { await API.post('/members', { member_id, name, phone }); toast('Member berhasil ditambahkan', 'success'); }
    closeModal();
    renderMembers();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteMember(id, name) {
  openModal({
    title: 'Hapus Member',
    body: `<div class="confirm-dialog">
      <div class="confirm-icon danger"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></div>
      <h3 style="font-size:.95rem">Hapus member "${esc(name)}"?</h3>
      <p>Data member akan dihapus permanen.</p>
    </div>`,
    footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="confirmDeleteMember(${id})">Hapus</button>`,
  });
}

async function confirmDeleteMember(id) {
  try {
    await API.delete(`/members/${id}`);
    toast('Member dihapus', 'success');
    closeModal();
    renderMembers();
  } catch (e) { toast(e.message, 'error'); }
}

// ─── HISTORY ───────────────────────────────────
async function renderHistory() {
  $('topbar-actions').innerHTML = `
    <button class="btn btn-secondary" onclick="exportTransactions()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      Export Excel
    </button>`;

  const today = new Date().toISOString().split('T')[0];
  const monthStart = today.slice(0, 7) + '-01';

  $('page-content').innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title">Riwayat Transaksi</span>
        <div class="filter-bar">
          <div class="field-group" style="flex-direction:row;align-items:center;gap:6px;margin:0">
            <span class="text-sm text-muted">Dari</span>
            <input type="date" id="hist-from" value="${monthStart}" style="padding:6px 10px;border:1.5px solid var(--c-border);border-radius:var(--radius-sm);font-size:.82rem;outline:none" />
            <span class="text-sm text-muted">Sampai</span>
            <input type="date" id="hist-to" value="${today}" style="padding:6px 10px;border:1.5px solid var(--c-border);border-radius:var(--radius-sm);font-size:.82rem;outline:none" />
            <button class="btn btn-secondary btn-sm" onclick="loadHistory()">Filter</button>
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Tanggal</th>
            <th>Pelanggan</th>
            <th>Tipe</th>
            <th>Items</th>
            <th>Diskon</th>
            <th>Total</th>
            <th>Bayar</th>
            <th>Kasir</th>
            <th style="text-align:right">Aksi</th>
          </tr></thead>
          <tbody id="history-tbody"><tr><td colspan="9" style="text-align:center;padding:40px;color:var(--c-text-faint)">Memuat...</td></tr></tbody>
        </table>
      </div>
      <div class="card-header" style="border-top:1px solid var(--c-border);border-bottom:none" id="history-summary"></div>
    </div>
  `;
  loadHistory();
}

async function loadHistory() {
  const from = $('hist-from')?.value;
  const to = $('hist-to')?.value;
  try {
    const params = new URLSearchParams();
    if (from) params.set('date_from', from);
    if (to) params.set('date_to', to);
    const txs = await API.get(`/transactions?${params}`);
    window._historyData = txs;
    renderHistoryRows(txs);
  } catch (e) {
    $('history-tbody').innerHTML = `<tr><td colspan="9" style="text-align:center;padding:30px;color:var(--c-danger)">${esc(e.message)}</td></tr>`;
  }
}

function renderHistoryRows(txs) {
  const tbody = $('history-tbody');
  if (!txs.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--c-text-faint)">Tidak ada transaksi pada periode ini</td></tr>`;
    $('history-summary').innerHTML = '';
    return;
  }
  tbody.innerHTML = txs.map(tx => `
    <tr>
      <td class="text-sm">${fmtDateTime(tx.created_at)}</td>
      <td class="font-medium">${esc(tx.customer_name || '-')}</td>
      <td>${tx.customer_type === 'member' ? `<span class="badge badge-blue">Member</span>` : `<span class="badge badge-gray">Non Member</span>`}</td>
      <td class="text-sm text-muted">${(tx.items || []).map(i => `${esc(i.treatment_name)}×${i.quantity}`).join(', ')}</td>
      <td>${tx.discount_amount > 0 ? `<span class="badge badge-amber">- ${idr(tx.discount_amount)}</span>` : '-'}</td>
      <td class="font-semibold text-accent">${idr(tx.total)}</td>
      <td><span class="badge badge-gray">${tx.payment_method.toUpperCase()}${tx.bank_name ? '/' + esc(tx.bank_name) : ''}</span></td>
      <td class="text-muted text-sm">${esc(tx.cashier_name)}</td>
      <td>
        <div class="td-actions">
          <button class="btn btn-icon btn-secondary btn-icon-sm" onclick="viewReceipt(${tx.id})" title="Lihat Struk">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="btn btn-icon btn-danger-ghost btn-icon-sm" onclick="deleteTransaction(${tx.id})" title="Hapus">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  const total = txs.reduce((s, t) => s + t.total, 0);
  $('history-summary').innerHTML = `<span class="text-sm text-muted">${txs.length} transaksi</span><span class="font-semibold text-accent">${idr(total)}</span>`;
}

async function viewReceipt(id) {
  try {
    const tx = await API.get(`/transactions/${id}`);
    openModal({ title: 'Detail Transaksi', body: buildReceiptHTML(tx), footer: `<button class="btn btn-secondary" onclick="closeModal()">Tutup</button><button class="btn btn-primary" onclick="printReceipt()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>Cetak</button>` });
    $('receipt-print').innerHTML = buildReceiptPrint(tx);
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteTransaction(id) {
  openModal({
    title: 'Hapus Transaksi',
    body: `<div class="confirm-dialog"><div class="confirm-icon danger"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg></div><h3 style="font-size:.95rem">Hapus transaksi ini?</h3><p>Tindakan ini tidak dapat dibatalkan.</p></div>`,
    footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="confirmDeleteTx(${id})">Hapus</button>`,
  });
}

async function confirmDeleteTx(id) {
  try {
    await API.delete(`/transactions/${id}`);
    toast('Transaksi dihapus', 'success');
    closeModal();
    loadHistory();
  } catch (e) { toast(e.message, 'error'); }
}

function exportTransactions() {
  const txs = window._historyData || [];
  if (!txs.length) { toast('Tidak ada data untuk diexport', 'warning'); return; }
  let html = `<table border="1"><thead><tr><th>Tanggal</th><th>Pelanggan</th><th>Tipe</th><th>Member ID</th><th>Items</th><th>Subtotal</th><th>Diskon</th><th>Total</th><th>Pembayaran</th><th>Kasir</th></tr></thead><tbody>`;
  txs.forEach(tx => {
    const items = (tx.items || []).map(i => `${i.treatment_name} x${i.quantity}`).join('; ');
    html += `<tr><td>${fmtDateTime(tx.created_at)}</td><td>${tx.customer_name || '-'}</td><td>${tx.customer_type === 'member' ? 'Member' : 'Non Member'}</td><td>${tx.member_id_text || '-'}</td><td>${items}</td><td>${tx.subtotal}</td><td>${tx.discount_amount || 0}</td><td>${tx.total}</td><td>${tx.payment_method}${tx.bank_name ? '/' + tx.bank_name : ''}</td><td>${tx.cashier_name}</td></tr>`;
  });
  html += '</tbody></table>';
  const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `transaksi_${new Date().toISOString().slice(0,10)}.xls`; a.click();
}

// ─── USERS ─────────────────────────────────────
async function renderUsers() {
  $('topbar-actions').innerHTML = `
    <button class="btn btn-primary" onclick="openUserModal()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      Tambah Pengguna
    </button>`;
  try {
    const users = await API.get('/users');
    window._usersData = users;
    $('page-content').innerHTML = `
      <div class="card">
        <div class="card-header"><span class="card-title">Daftar Pengguna</span></div>
        <div class="table-wrap">
          <table><thead><tr>
            <th>Nama</th><th>Username</th><th>Role</th><th>Dibuat</th><th style="text-align:right">Aksi</th>
          </tr></thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td class="font-semibold">${esc(u.name)}</td>
                <td class="text-muted">${esc(u.username)}</td>
                <td>${u.role === 'owner' ? `<span class="badge badge-purple">Owner</span>` : `<span class="badge badge-blue">Kasir</span>`}</td>
                <td class="text-muted text-sm">${fmtDate(u.created_at)}</td>
                <td>
                  <div class="td-actions">
                    <button class="btn btn-icon btn-secondary btn-icon-sm" onclick="openUserModal(${u.id})" title="Edit">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    ${u.username !== 'christy' ? `<button class="btn btn-icon btn-danger-ghost btn-icon-sm" onclick="deleteUser(${u.id}, '${esc(u.name)}')" title="Hapus">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                    </button>` : ''}
                  </div>
                </td>
              </tr>`).join('')}
          </tbody></table>
        </div>
      </div>
    `;
  } catch (e) {
    $('page-content').innerHTML = `<div class="empty-state"><p>${esc(e.message)}</p></div>`;
  }
}

function openUserModal(id) {
  const u = id ? (window._usersData || []).find(x => x.id === id) : null;
  openModal({
    title: u ? 'Edit Pengguna' : 'Tambah Pengguna',
    body: `
      <div class="form-grid">
        <div class="field-group"><label>Nama Lengkap *</label><input type="text" id="u-name" value="${esc(u?.name || '')}" placeholder="Nama kasir" /></div>
        <div class="form-row">
          <div class="field-group"><label>Username *</label><input type="text" id="u-username" value="${esc(u?.username || '')}" placeholder="Username login" /></div>
          <div class="field-group">
            <label>Role *</label>
            <select id="u-role">
              <option value="kasir" ${u?.role === 'kasir' ? 'selected' : ''}>Kasir</option>
              <option value="owner" ${u?.role === 'owner' ? 'selected' : ''}>Owner</option>
            </select>
          </div>
        </div>
        <div class="field-group"><label>Password ${u ? '(kosongkan jika tidak diubah)' : '*'}</label><input type="password" id="u-pass" placeholder="Password" /></div>
      </div>
    `,
    footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveUser(${id || ''})">Simpan</button>`,
  });
}

async function saveUser(id) {
  const name = $('u-name').value.trim();
  const username = $('u-username').value.trim();
  const role = $('u-role').value;
  const password = $('u-pass').value;
  if (!name || !username) { toast('Nama dan username wajib diisi', 'error'); return; }
  if (!id && !password) { toast('Password wajib diisi untuk pengguna baru', 'error'); return; }
  try {
    const body = { name, username, role };
    if (password) body.password = password;
    if (id) { await API.put(`/users/${id}`, body); toast('Pengguna berhasil diperbarui', 'success'); }
    else { await API.post('/users', body); toast('Pengguna berhasil ditambahkan', 'success'); }
    closeModal();
    renderUsers();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteUser(id, name) {
  openModal({
    title: 'Hapus Pengguna',
    body: `<div class="confirm-dialog"><div class="confirm-icon danger"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg></div><h3 style="font-size:.95rem">Hapus "${esc(name)}"?</h3><p>Akun pengguna akan dihapus permanen.</p></div>`,
    footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="confirmDeleteUser(${id})">Hapus</button>`,
  });
}

async function confirmDeleteUser(id) {
  try {
    await API.delete(`/users/${id}`);
    toast('Pengguna dihapus', 'success');
    closeModal();
    renderUsers();
  } catch (e) { toast(e.message, 'error'); }
}

// ─── SETTINGS ──────────────────────────────────
async function renderSettings() {
  try {
    const [info, discounts, categories] = await Promise.all([
      API.get('/settings'),
      API.get('/discounts'),
      API.get('/categories'),
    ]);
    state.discounts = discounts;
    state.categories = categories;
    $('page-content').innerHTML = `
      <div class="settings-grid">
        <!-- Store Info -->
        <div class="card">
          <div class="card-header"><span class="card-title">Informasi Toko</span></div>
          <div class="card-body">
            <div class="form-grid">
              <div class="field-group"><label>Nama Toko *</label><input type="text" id="si-name" value="${esc(info.name || '')}" placeholder="SKS Beauty Treatment" /></div>
              <div class="field-group"><label>No. Telepon</label><input type="text" id="si-phone" value="${esc(info.phone || '')}" placeholder="+62 8xx xxxx xxxx" /></div>
              <div class="field-group"><label>Alamat</label><textarea id="si-address" placeholder="Alamat lengkap toko">${esc(info.address || '')}</textarea></div>
              <div class="field-group"><label>Instagram</label><input type="text" id="si-ig" value="${esc(info.instagram || '')}" placeholder="@namatoko" /></div>
              <button class="btn btn-primary" onclick="saveStoreInfo()">Simpan Perubahan</button>
            </div>
          </div>
        </div>

        <!-- Discount Presets -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">Preset Diskon</span>
            <button class="btn btn-secondary btn-sm" onclick="openDiscountPresetModal()">+ Tambah</button>
          </div>
          <div class="table-wrap">
            <table><thead><tr><th>Nama</th><th>Tipe</th><th>Nilai</th><th style="text-align:right">Aksi</th></tr></thead>
            <tbody id="discount-presets-tbody">${renderDiscountPresetRows(discounts)}</tbody>
            </table>
          </div>
        </div>

        <!-- Categories -->
        <div class="card" style="grid-column:1">
          <div class="card-header">
            <span class="card-title">Kategori Treatment</span>
            <button class="btn btn-secondary btn-sm" onclick="openCategoryModal()">+ Tambah</button>
          </div>
          <div class="table-wrap">
            <table><thead><tr><th>Nama Kategori</th><th style="text-align:right">Aksi</th></tr></thead>
            <tbody id="categories-tbody">${renderCategoryRows(categories)}</tbody></table>
          </div>
        </div>
      </div>
    `;
  } catch (e) {
    $('page-content').innerHTML = `<div class="empty-state"><p>${esc(e.message)}</p></div>`;
  }
}

async function saveStoreInfo() {
  const name = $('si-name').value.trim();
  if (!name) { toast('Nama toko wajib diisi', 'error'); return; }
  try {
    await API.put('/settings', { name, phone: $('si-phone').value.trim(), address: $('si-address').value.trim(), instagram: $('si-ig').value.trim() });
    $('store-name-sidebar').textContent = name;
    toast('Informasi toko berhasil disimpan', 'success');
  } catch (e) { toast(e.message, 'error'); }
}

function renderDiscountPresetRows(list) {
  if (!list.length) return `<tr><td colspan="4" style="text-align:center;padding:30px;color:var(--c-text-faint)">Belum ada preset diskon</td></tr>`;
  return list.map(d => `
    <tr>
      <td class="font-medium">${esc(d.name)}</td>
      <td><span class="badge ${d.type === 'percentage' ? 'badge-blue' : 'badge-amber'}">${d.type === 'percentage' ? 'Persentase' : 'Nominal'}</span></td>
      <td class="font-semibold">${d.type === 'percentage' ? d.value + '%' : idr(d.value)}</td>
      <td>
        <div class="td-actions">
          <button class="btn btn-icon btn-secondary btn-icon-sm" onclick="openDiscountPresetModal(${d.id})" title="Edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn btn-icon btn-danger-ghost btn-icon-sm" onclick="deleteDiscountPreset(${d.id})" title="Hapus">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function openDiscountPresetModal(id) {
  const d = id ? state.discounts.find(x => x.id === id) : null;
  openModal({
    title: d ? 'Edit Preset Diskon' : 'Tambah Preset Diskon',
    body: `
      <div class="form-grid">
        <div class="field-group"><label>Nama *</label><input type="text" id="dp-name" value="${esc(d?.name || '')}" placeholder="Nama preset" /></div>
        <div class="form-row">
          <div class="field-group"><label>Tipe *</label><select id="dp-type"><option value="percentage" ${d?.type==='percentage'?'selected':''}>Persentase</option><option value="fixed" ${d?.type==='fixed'?'selected':''}>Nominal Tetap</option></select></div>
          <div class="field-group"><label>Nilai *</label><input type="number" id="dp-value" value="${d?.value || ''}" placeholder="10 atau 50000" min="1" /></div>
        </div>
        <div class="field-group"><label>Keterangan</label><input type="text" id="dp-desc" value="${esc(d?.description || '')}" placeholder="Deskripsi singkat" /></div>
      </div>
    `,
    footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveDiscountPreset(${id || ''})">Simpan</button>`,
  });
}

async function saveDiscountPreset(id) {
  const name = $('dp-name').value.trim();
  const type = $('dp-type').value;
  const value = parseFloat($('dp-value').value);
  const description = $('dp-desc').value.trim();
  if (!name || !value) { toast('Nama dan nilai wajib diisi', 'error'); return; }
  try {
    if (id) { await API.put(`/discounts/${id}`, { name, type, value, description }); toast('Preset diperbarui', 'success'); }
    else { await API.post('/discounts', { name, type, value, description }); toast('Preset ditambahkan', 'success'); }
    closeModal();
    renderSettings();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteDiscountPreset(id) {
  try {
    await API.delete(`/discounts/${id}`);
    toast('Preset dihapus', 'success');
    const discounts = await API.get('/discounts');
    state.discounts = discounts;
    $('discount-presets-tbody').innerHTML = renderDiscountPresetRows(discounts);
  } catch (e) { toast(e.message, 'error'); }
}

function renderCategoryRows(list) {
  if (!list.length) return `<tr><td colspan="2" style="text-align:center;padding:30px;color:var(--c-text-faint)">Belum ada kategori</td></tr>`;
  return list.map(c => `
    <tr>
      <td class="font-medium">${esc(c.name)}</td>
      <td>
        <div class="td-actions">
          <button class="btn btn-icon btn-danger-ghost btn-icon-sm" onclick="deleteCategory(${c.id}, '${esc(c.name)}')" title="Hapus">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function openCategoryModal() {
  openModal({
    title: 'Tambah Kategori',
    body: `<div class="field-group"><label>Nama Kategori *</label><input type="text" id="cat-name" placeholder="Contoh: Premium Treatment" /></div>`,
    footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveCategory()">Tambah</button>`,
  });
}

async function saveCategory() {
  const name = $('cat-name').value.trim();
  if (!name) { toast('Nama kategori wajib diisi', 'error'); return; }
  try {
    await API.post('/categories', { name });
    toast('Kategori ditambahkan', 'success');
    closeModal();
    renderSettings();
  } catch (e) { toast(e.message, 'error'); }
}

async function deleteCategory(id, name) {
  openModal({
    title: 'Hapus Kategori',
    body: `<div class="confirm-dialog"><div class="confirm-icon danger"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2"/></svg></div><h3 style="font-size:.95rem">Hapus "${esc(name)}"?</h3><p>Treatment dalam kategori ini tidak akan memiliki kategori.</p></div>`,
    footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="confirmDeleteCategory(${id})">Hapus</button>`,
  });
}

async function confirmDeleteCategory(id) {
  try {
    await API.delete(`/categories/${id}`);
    toast('Kategori dihapus', 'success');
    closeModal();
    renderSettings();
  } catch (e) { toast(e.message, 'error'); }
}

// ─── BOOT ──────────────────────────────────────
function bootApp() {
  const user = state.user;
  $('sidebar-user-name').textContent = user.name;
  $('sidebar-user-role').textContent = user.role === 'owner' ? 'Owner' : 'Kasir';
  $('user-avatar').textContent = user.name.charAt(0).toUpperCase();

  document.querySelectorAll('.owner-only').forEach(el => {
    el.style.display = user.role === 'owner' ? '' : 'none';
  });

  $('login-screen').classList.add('hidden');
  $('app').classList.remove('hidden');

  navigate('dashboard');

  API.get('/settings').then(info => {
    if (info.name) $('store-name-sidebar').textContent = info.name;
  }).catch(() => {});
}

// ─── INIT ──────────────────────────────────────
function init() {
  // Restore session
  const savedToken = localStorage.getItem('sks_token');
  const savedUser = localStorage.getItem('sks_user');
  if (savedToken && savedUser) {
    try {
      API.token = savedToken;
      state.user = JSON.parse(savedUser);
      bootApp();
    } catch {
      logout();
    }
  }

  // Login form
  $('login-form').addEventListener('submit', handleLogin);

  // Logout
  $('logout-btn').addEventListener('click', () => {
    openModal({
      title: 'Konfirmasi Keluar',
      body: `<div class="confirm-dialog"><div class="confirm-icon danger"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></div><h3 style="font-size:.95rem">Keluar dari aplikasi?</h3><p>Sesi Anda akan diakhiri.</p></div>`,
      footer: `<button class="btn btn-secondary" onclick="closeModal()">Batal</button><button class="btn btn-danger" onclick="closeModal();logout()">Keluar</button>`,
    });
  });

  // Navigation
  document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.page);
    });
  });

  // Modal close
  $('modal-close').addEventListener('click', closeModal);
  $('modal-overlay').addEventListener('click', (e) => {
    if (e.target === $('modal-overlay')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

document.addEventListener('DOMContentLoaded', init);
