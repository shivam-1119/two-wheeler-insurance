/* ============================================================================
   RideShield — Two-Wheeler Insurance Management System
   Main Application Controller (All 6 Synopsis Modules)
   ============================================================================ */

(function () {
  'use strict';

  const { isoOffset, daysUntil, formatINR, formatDate, escapeHtml, calculatePremium, suggestIdv } = window.RSData;
  const api = window.RSApi;
  const anim = window.RSAnim;

  const state = {
    view: 'dashboard',
    user: null,
    customers: [],
    vehicles: [],
    policies: [],
    claims: [],
    // UI filters
    customerTab: 'customers', // 'customers' | 'vehicles'
    customerSearch: '',
    vehicleSearch: '',
    policySearch: '',
    policyFilter: 'All',
    renewalDays: 30, // 7 | 15 | 30 | 'upcoming' | 'expired'
    claimFilter: 'All',
    claimSearch: '',
    reportType: 'active', // 'active' | 'expiring' | 'claims'
    // Live calculator state
    calc: {
      policy_type: 'Comprehensive',
      mfg_year: new Date().getFullYear() - 1,
      idv: 95000,
      ncb_discount: 20,
      zero_dep: true,
      rsa_addon: true,
      engine_cover: false,
      pa_cover: true,
    },
  };

  const VIEW_META = {
    dashboard: { title: 'Dashboard', subtitle: 'Overview of customers, policies, renewals, and claims' },
    customers: { title: 'Customers & Bikes', subtitle: 'Manage customer profiles and linked two-wheeler records' },
    policies:  { title: 'Policies & Calculator', subtitle: 'Issue policies, renew coverage, and calculate premiums live' },
    renewals:  { title: 'Renewal Alerts', subtitle: 'Track policies expiring in the next 15 to 30 days' },
    claims:    { title: 'Claim Tracker', subtitle: 'Register damage claims and monitor approval workflow' },
    reports:   { title: 'Reports & Export', subtitle: 'Generate, print, or download active, expiring, and claim reports' },
  };

  /* --------------------------------------------------------------------------
     Data Lookups
  -------------------------------------------------------------------------- */
  const getCustomer = (id) => state.customers.find((c) => Number(c.customer_id) === Number(id));
  const getVehicle  = (id) => state.vehicles.find((v) => Number(v.vehicle_id) === Number(id));
  const getPolicy   = (id) => state.policies.find((p) => Number(p.policy_id) === Number(id));

  function enrichPolicy(p) {
    const vehicle = getVehicle(p.vehicle_id);
    const customer = vehicle ? getCustomer(vehicle.customer_id) : null;
    return {
      ...p,
      vehicle,
      customer,
      daysLeft: daysUntil(p.expiry_date),
    };
  }

  function enrichClaim(cl) {
    const policy = getPolicy(cl.policy_id);
    const pFull = policy ? enrichPolicy(policy) : null;
    return { ...cl, policy: pFull };
  }

  function statusBadge(status) {
    const map = {
      Active: 'pill-navy',
      Approved: 'pill-navy',
      Renewed: 'pill-navy-soft',
      'Under Review': 'pill-navy-soft',
      Pending: 'pill-amber',
      Expired: 'pill-outline',
      Rejected: 'pill-outline',
    };
    return `<span class="pill-badge ${map[status] || 'pill-muted'}">${escapeHtml(status)}</span>`;
  }

  function icons(name) {
    const svg = {
      plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg>',
      search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5" stroke-linecap="round"/></svg>',
      edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4L16.5 3.5z" stroke-linejoin="round"/></svg>',
      trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
      print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V3h12v6M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="7"/></svg>',
      download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-2.6-6.4L21 8" stroke-linecap="round"/><path d="M21 3v5h-5" stroke-linecap="round"/></svg>',
      copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>',
      users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="7" r="3.5"/><path d="M2.5 19.5c0-3.3 2.9-6 6.5-6s6.5 2.7 6.5 6" stroke-linecap="round"/><circle cx="17.5" cy="9.5" r="2.5"/></svg>',
      shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L4 5.5v6c0 5.1 3.4 9.6 8 10.5 4.6-.9 8-5.4 8-10.5v-6L12 2z" stroke-linejoin="round"/><path d="M8.5 12l2.3 2.3L15.8 9.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2" stroke-linecap="round"/></svg>',
      doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4" stroke-linecap="round"/></svg>',
      bike: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M5.5 17.5L10 9h5l3.5 8.5M8 13h8M14.5 9l1.5-3h3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    };
    return svg[name] || '';
  }

  /* --------------------------------------------------------------------------
     Initialization & Backend Detection
  -------------------------------------------------------------------------- */
  async function init() {
    anim.initRipples();
    bindStaticEvents();

    const mode = await api.detectMode();
    updateModeUI(mode);

    const sess = await api.getSession();
    if (sess && sess.authenticated) {
      state.user = sess.user;
      await enterApp();
    } else {
      showLogin();
    }
  }

  function updateModeUI(mode) {
    const isMysql = mode === 'mysql';
    const loginDot = document.getElementById('loginModeDot');
    const loginText = document.getElementById('loginModeText');
    const appDot = document.getElementById('appModeDot');
    const appLabel = document.getElementById('appModeLabel');
    const appSub = document.getElementById('appModeSub');

    if (loginDot) loginDot.classList.toggle('connected', isMysql);
    if (loginText) loginText.textContent = isMysql ? 'PHP + MySQL Backend Connected' : 'Instant Demo Mode (Browser Storage)';
    if (appDot) appDot.classList.toggle('connected', isMysql);
    if (appLabel) appLabel.textContent = isMysql ? 'MySQL Connected' : 'Local Demo Mode';
    if (appSub) appSub.textContent = isMysql ? 'Synced with phpMyAdmin DB' : 'Saved locally in browser';
  }

  function showLogin() {
    document.getElementById('loginView').classList.remove('hidden');
    document.getElementById('appShell').classList.add('hidden');
    anim.startLoginCanvas();
  }

  async function enterApp() {
    anim.stopLoginCanvas();
    document.getElementById('loginView').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');

    const name = state.user?.full_name || 'Agency Admin';
    document.getElementById('userDisplayName').textContent = name;
    document.getElementById('userAvatar').textContent = name.charAt(0).toUpperCase();

    await reloadData();
    switchView(state.view);
    requestAnimationFrame(() => updateNavIndicator());
  }

  async function reloadData() {
    const data = await api.bootstrap();
    state.customers = data.customers || [];
    state.vehicles = data.vehicles || [];
    state.policies = data.policies || [];
    state.claims = data.claims || [];
    updateSidebarBadges();
  }

  function updateSidebarBadges() {
    const expiringCount = state.policies.filter((p) => p.status === 'Active' && daysUntil(p.expiry_date) >= 0 && daysUntil(p.expiry_date) <= 30).length;
    const pendingClaims = state.claims.filter((c) => c.status === 'Pending' || c.status === 'Under Review').length;
    const rBadge = document.getElementById('navRenewalBadge');
    const cBadge = document.getElementById('navClaimBadge');
    if (rBadge) rBadge.textContent = String(expiringCount);
    if (cBadge) cBadge.textContent = String(pendingClaims);
  }

  /* --------------------------------------------------------------------------
     Navigation & Static Events
  -------------------------------------------------------------------------- */
  function bindStaticEvents() {
    // Login form
    const loginForm = document.getElementById('loginForm');
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('loginUsername').value.trim();
      const password = document.getElementById('loginPassword').value;
      const errEl = document.getElementById('loginError');
      errEl.classList.add('hidden');

      try {
        const res = await api.login(username, password);
        state.user = res.user;
        anim.toast(`Welcome back, ${res.user.full_name}!`);
        await enterApp();
      } catch (err) {
        errEl.textContent = err.message || 'Login failed.';
        errEl.classList.remove('hidden');
        loginForm.classList.remove('shake');
        void loginForm.offsetWidth;
        loginForm.classList.add('shake');
      }
    });

    document.getElementById('fillDemoBtn').addEventListener('click', () => {
      document.getElementById('loginUsername').value = 'admin';
      document.getElementById('loginPassword').value = 'admin123';
      document.getElementById('loginError').classList.add('hidden');
      anim.toast('Demo credentials filled!');
    });

    document.getElementById('togglePwdBtn').addEventListener('click', () => {
      const inp = document.getElementById('loginPassword');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });

    // Sidebar / Mobile bottom nav buttons
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchView(btn.dataset.view);
        closeSidebar();
      });
    });

    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(el.dataset.nav);
        closeSidebar();
      });
    });

    document.getElementById('menuToggleBtn').addEventListener('click', openSidebar);
    document.getElementById('sidebarCloseBtn').addEventListener('click', closeSidebar);
    document.getElementById('sidebarOverlay').addEventListener('click', closeSidebar);

    document.getElementById('quickNewPolicyBtn').addEventListener('click', () => openPolicyModal());
    document.getElementById('aboutTeamBtn').addEventListener('click', openAboutModal);

    document.getElementById('logoutBtn').addEventListener('click', async () => {
      await api.logout();
      state.user = null;
      closeSidebar();
      showLogin();
      anim.toast('Signed out safely.');
    });

    // Modal close handlers
    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    // Global Search
    const gInput = document.getElementById('globalSearchInput');
    const gRes = document.getElementById('globalSearchResults');
    gInput.addEventListener('input', () => renderGlobalSearch(gInput.value));
    gInput.addEventListener('focus', () => {
      if (gInput.value.trim()) renderGlobalSearch(gInput.value);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#globalSearchWrap')) gRes.classList.add('hidden');
    });

    // Keep sliding indicator aligned on resize
    window.addEventListener('resize', () => updateNavIndicator());
  }

  function openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarOverlay').classList.remove('hidden');
  }

  function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.add('hidden');
  }

  function updateNavIndicator() {
    const nav = document.getElementById('sidebarNav');
    const active = nav.querySelector('.nav-item.active');
    const indicator = document.getElementById('navActiveIndicator');
    anim.moveNavIndicator(nav, active, indicator);
  }

  function switchView(view) {
    if (!VIEW_META[view]) view = 'dashboard';
    state.view = view;

    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    document.querySelectorAll('.m-nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    updateNavIndicator();

    const meta = VIEW_META[view];
    document.getElementById('pageTitle').textContent = meta.title;
    document.getElementById('pageSubtitle').textContent = meta.subtitle;

    const main = document.getElementById('mainContent');
    main.classList.remove('view-enter');
    void main.offsetWidth;
    main.classList.add('view-enter');

    switch (view) {
      case 'dashboard': renderDashboard(main); break;
      case 'customers': renderCustomersView(main); break;
      case 'policies':  renderPoliciesView(main); break;
      case 'renewals':  renderRenewalsView(main); break;
      case 'claims':    renderClaimsView(main); break;
      case 'reports':   renderReportsView(main); break;
    }

    anim.runCounters(main);
    anim.observeReveals(main);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* --------------------------------------------------------------------------
     Global Search
  -------------------------------------------------------------------------- */
  function renderGlobalSearch(rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    const box = document.getElementById('globalSearchResults');
    if (!q) {
      box.classList.add('hidden');
      return;
    }

    const hits = [];
    state.customers.forEach((c) => {
      if (c.name.toLowerCase().includes(q) || c.phone.includes(q) || c.email.toLowerCase().includes(q)) {
        hits.push({
          title: c.name,
          sub: `Customer • ${c.phone}`,
          tag: 'Client',
          onClick: () => openCustomerDetail(c.customer_id),
        });
      }
    });
    state.vehicles.forEach((v) => {
      if (v.reg_no.toLowerCase().includes(q) || v.model_name.toLowerCase().includes(q)) {
        const cust = getCustomer(v.customer_id);
        hits.push({
          title: v.reg_no,
          sub: `${v.model_name} • ${cust ? cust.name : 'Unlinked'}`,
          tag: 'Bike',
          onClick: () => {
            state.customerTab = 'vehicles';
            state.vehicleSearch = v.reg_no;
            switchView('customers');
          },
        });
      }
    });
    state.policies.forEach((p) => {
      if (p.policy_no.toLowerCase().includes(q)) {
        const ep = enrichPolicy(p);
        hits.push({
          title: p.policy_no,
          sub: `${ep.customer?.name || '—'} • ${ep.vehicle?.reg_no || '—'}`,
          tag: p.status,
          onClick: () => openReceiptModal(p.policy_id),
        });
      }
    });

    if (!hits.length) {
      box.innerHTML = `<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:0.84rem;">No records found for “${escapeHtml(rawQuery)}”</div>`;
    } else {
      box.innerHTML = hits.slice(0, 8).map((h, i) => `
        <button type="button" class="search-result-item" data-hit="${i}">
          <div><strong>${escapeHtml(h.title)}</strong><small>${escapeHtml(h.sub)}</small></div>
          <span class="pill-badge pill-navy-soft">${escapeHtml(h.tag)}</span>
        </button>
      `).join('');
      box.querySelectorAll('[data-hit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          hits[Number(btn.dataset.hit)].onClick();
          box.classList.add('hidden');
          document.getElementById('globalSearchInput').value = '';
        });
      });
    }
    box.classList.remove('hidden');
  }

  /* --------------------------------------------------------------------------
     VIEW 1: DASHBOARD
  -------------------------------------------------------------------------- */
  function renderDashboard(main) {
    const activePolicies = state.policies.filter((p) => p.status === 'Active');
    const expiringSoon = activePolicies.filter((p) => {
      const d = daysUntil(p.expiry_date);
      return d >= 0 && d <= 30;
    });
    const pendingClaims = state.claims.filter((c) => c.status === 'Pending' || c.status === 'Under Review');
    const totalPremium = state.policies.reduce((s, p) => s + (Number(p.premium) || 0), 0);
    const approvedClaimValue = state.claims.filter((c) => c.status === 'Approved').reduce((s, c) => s + (Number(c.claim_amount) || 0), 0);

    const compCount = state.policies.filter((p) => p.policy_type === 'Comprehensive').length;
    const tpCount = state.policies.filter((p) => p.policy_type === 'Third-Party').length;

    const upcomingList = expiringSoon
      .map(enrichPolicy)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 4);

    const recentClaims = state.claims.slice(0, 4).map(enrichClaim);

    main.innerHTML = `
      <div class="view-stack">
        <!-- Welcome Hero Strip -->
        <section class="hero-banner reveal">
          <div>
            <h2>Good day, ${escapeHtml(state.user?.full_name || 'Admin')}</h2>
            <p>${expiringSoon.length} polic${expiringSoon.length === 1 ? 'y needs' : 'ies need'} renewal within 30 days &bull; ${pendingClaims.length} claim${pendingClaims.length === 1 ? '' : 's'} awaiting review.</p>
          </div>
          <div class="hero-actions">
            <button class="btn btn-accent btn-sm ripple" id="dashAddCustomer">${icons('plus')}<span>Add Customer</span></button>
            <button class="btn btn-outline-light btn-sm ripple" id="dashAddClaim">${icons('doc')}<span>Register Claim</span></button>
          </div>
        </section>

        <!-- 4 KPI Cards -->
        <section class="kpi-grid">
          <div class="kpi-card reveal">
            <div class="kpi-top">
              <span class="kpi-label">Total Customers</span>
              <span class="kpi-icon">${icons('users')}</span>
            </div>
            <div class="kpi-value" data-count="${state.customers.length}">0</div>
            <div class="kpi-foot">${state.vehicles.length} linked two-wheelers</div>
          </div>

          <div class="kpi-card reveal">
            <div class="kpi-top">
              <span class="kpi-label">Active Policies</span>
              <span class="kpi-icon">${icons('shield')}</span>
            </div>
            <div class="kpi-value" data-count="${activePolicies.length}">0</div>
            <div class="kpi-foot">Collected: <strong>${formatINR(totalPremium)}</strong></div>
          </div>

          <div class="kpi-card kpi-amber reveal">
            <div class="kpi-top">
              <span class="kpi-label">Expiring (30d)</span>
              <span class="kpi-icon">${icons('clock')}</span>
            </div>
            <div class="kpi-value" data-count="${expiringSoon.length}">0</div>
            <div class="kpi-foot">Follow up to protect NCB</div>
          </div>

          <div class="kpi-card kpi-amber reveal">
            <div class="kpi-top">
              <span class="kpi-label">Pending Claims</span>
              <span class="kpi-icon">${icons('doc')}</span>
            </div>
            <div class="kpi-value" data-count="${pendingClaims.length}">0</div>
            <div class="kpi-foot">Approved payouts: <strong>${formatINR(approvedClaimValue)}</strong></div>
          </div>
        </section>

        <!-- Charts Row -->
        <section class="grid-charts">
          <div class="card reveal">
            <div class="card-header">
              <div>
                <h3 class="card-title">Premium Collection Overview</h3>
                <p class="card-subtitle">Total premium value across coverage types &amp; recent months</p>
              </div>
              <span class="pill-badge pill-navy-soft">${state.policies.length} Policies</span>
            </div>
            <div id="dashBarChart" class="chart-wrap"></div>
          </div>

          <div class="card reveal">
            <div class="card-header">
              <div>
                <h3 class="card-title">Policy Coverage Mix</h3>
                <p class="card-subtitle">Comprehensive vs Third-Party split</p>
              </div>
            </div>
            <div id="dashDonutChart" class="chart-wrap"></div>
          </div>
        </section>

        <!-- Bottom Preview Lists -->
        <section class="grid-2">
          <div class="card reveal">
            <div class="card-header">
              <div>
                <h3 class="card-title">Upcoming Renewals</h3>
                <p class="card-subtitle">Expiring within next 30 days</p>
              </div>
              <button class="btn btn-soft btn-xs ripple" id="dashViewRenewals">View All</button>
            </div>
            <div class="mini-list">
              ${upcomingList.length ? upcomingList.map((p) => `
                <div class="mini-item">
                  <div>
                    <strong>${escapeHtml(p.customer?.name || '—')} &bull; ${escapeHtml(p.vehicle?.reg_no || '—')}</strong>
                    <small>${escapeHtml(p.policy_no)} &bull; Expires ${formatDate(p.expiry_date)}</small>
                  </div>
                  <div class="row-actions">
                    <span class="pill-badge ${p.daysLeft <= 15 ? 'pill-amber-solid' : 'pill-amber'}">${p.daysLeft}d left</span>
                    <button class="btn btn-primary btn-xs ripple" data-renew-id="${p.policy_id}">Renew</button>
                  </div>
                </div>
              `).join('') : '<div class="empty-state"><h4>All clear!</h4><p>No policies expiring in the next 30 days.</p></div>'}
            </div>
          </div>

          <div class="card reveal">
            <div class="card-header">
              <div>
                <h3 class="card-title">Recent Claims</h3>
                <p class="card-subtitle">Latest submitted damage / accident claims</p>
              </div>
              <button class="btn btn-soft btn-xs ripple" id="dashViewClaims">View All</button>
            </div>
            <div class="mini-list">
              ${recentClaims.length ? recentClaims.map((c) => `
                <div class="mini-item">
                  <div>
                    <strong>${escapeHtml(c.policy?.customer?.name || '—')} &bull; ${formatINR(c.claim_amount)}</strong>
                    <small>${escapeHtml(c.policy?.vehicle?.reg_no || '—')} &bull; ${formatDate(c.incident_date)}</small>
                  </div>
                  ${statusBadge(c.status)}
                </div>
              `).join('') : '<div class="empty-state"><h4>No claims yet</h4><p>Register a claim whenever an incident occurs.</p></div>'}
            </div>
          </div>
        </section>
      </div>
    `;

    // Render SVG Charts
    const monthlySample = [
      { label: 'Jul', value: Math.round(totalPremium * 0.14) },
      { label: 'Aug', value: Math.round(totalPremium * 0.19) },
      { label: 'Sep', value: Math.round(totalPremium * 0.16) },
      { label: 'Oct', value: Math.round(totalPremium * 0.23) },
      { label: 'Nov', value: Math.round(totalPremium * 0.21) },
      { label: 'Dec', value: Math.round(totalPremium * 0.28), highlight: true },
    ];
    anim.renderBarChart(document.getElementById('dashBarChart'), monthlySample);
    anim.renderDonutChart(
      document.getElementById('dashDonutChart'),
      [
        { label: 'Comprehensive', value: compCount, color: '#0F2942' },
        { label: 'Third-Party', value: tpCount, color: '#D97706' },
      ],
      String(state.policies.length),
      'Total Policies'
    );

    // Wire actions
    document.getElementById('dashAddCustomer').addEventListener('click', () => openCustomerModal());
    document.getElementById('dashAddClaim').addEventListener('click', () => openClaimModal());
    document.getElementById('dashViewRenewals').addEventListener('click', () => switchView('renewals'));
    document.getElementById('dashViewClaims').addEventListener('click', () => switchView('claims'));
    main.querySelectorAll('[data-renew-id]').forEach((b) => {
      b.addEventListener('click', () => openRenewModal(Number(b.dataset.renewId)));
    });
  }

  /* --------------------------------------------------------------------------
     VIEW 2: CUSTOMERS & VEHICLES
  -------------------------------------------------------------------------- */
  function renderCustomersView(main) {
    const isCust = state.customerTab === 'customers';
    const cq = state.customerSearch.trim().toLowerCase();
    const vq = state.vehicleSearch.trim().toLowerCase();

    const filteredCustomers = state.customers.filter((c) => {
      if (!cq) return true;
      return [c.name, c.phone, c.email, c.id_proof, c.address].join(' ').toLowerCase().includes(cq);
    });

    const filteredVehicles = state.vehicles.filter((v) => {
      const cust = getCustomer(v.customer_id);
      if (!vq) return true;
      return [v.reg_no, v.model_name, v.engine_no, v.chassis_no, String(v.mfg_year), cust?.name || ''].join(' ').toLowerCase().includes(vq);
    });

    main.innerHTML = `
      <div class="view-stack">
        <section class="card reveal">
          <div class="toolbar">
            <div class="seg-tabs" role="tablist">
              <button class="seg-tab ${isCust ? 'active' : ''}" id="tabCustomers">Customers (${state.customers.length})</button>
              <button class="seg-tab ${!isCust ? 'active' : ''}" id="tabVehicles">Two-Wheelers (${state.vehicles.length})</button>
            </div>

            <div class="toolbar-group">
              <div class="search-box">
                ${icons('search')}
                <input type="search" id="cvSearchInput" value="${escapeHtml(isCust ? state.customerSearch : state.vehicleSearch)}"
                  placeholder="${isCust ? 'Search name, phone, Aadhaar…' : 'Search reg no., bike model, owner…'}" />
              </div>
              ${isCust
                ? `<button class="btn btn-primary btn-sm ripple" id="addCustomerBtn">${icons('plus')}<span>Add Customer</span></button>`
                : `<button class="btn btn-accent btn-sm ripple" id="addVehicleBtn">${icons('plus')}<span>Add Bike</span></button>`}
            </div>
          </div>

          <div class="table-wrap" style="margin-top:18px;">
            ${isCust ? buildCustomerTable(filteredCustomers) : buildVehicleTable(filteredVehicles)}
          </div>
        </section>
      </div>
    `;

    document.getElementById('tabCustomers').addEventListener('click', () => {
      state.customerTab = 'customers';
      renderCustomersView(main);
    });
    document.getElementById('tabVehicles').addEventListener('click', () => {
      state.customerTab = 'vehicles';
      renderCustomersView(main);
    });

    const searchInput = document.getElementById('cvSearchInput');
    searchInput.addEventListener('input', () => {
      if (isCust) state.customerSearch = searchInput.value;
      else state.vehicleSearch = searchInput.value;
      const cursor = searchInput.selectionStart;
      renderCustomersView(main);
      const ref = document.getElementById('cvSearchInput');
      ref.focus();
      ref.setSelectionRange(cursor, cursor);
    });

    if (isCust) {
      document.getElementById('addCustomerBtn').addEventListener('click', () => openCustomerModal());
      main.querySelectorAll('[data-view-cust]').forEach((b) => b.addEventListener('click', () => openCustomerDetail(Number(b.dataset.viewCust))));
      main.querySelectorAll('[data-add-bike]').forEach((b) => b.addEventListener('click', () => openVehicleModal(null, Number(b.dataset.addBike))));
      main.querySelectorAll('[data-edit-cust]').forEach((b) => b.addEventListener('click', () => openCustomerModal(getCustomer(b.dataset.editCust))));
      main.querySelectorAll('[data-del-cust]').forEach((b) => b.addEventListener('click', () => confirmDelete('Delete Customer?', 'This will also remove all bikes, policies, and claims linked to this customer.', async () => {
        await api.deleteCustomer(Number(b.dataset.delCust));
        await reloadData();
        renderCustomersView(main);
        anim.toast('Customer deleted.');
      })));
    } else {
      document.getElementById('addVehicleBtn').addEventListener('click', () => openVehicleModal());
      main.querySelectorAll('[data-issue-veh]').forEach((b) => b.addEventListener('click', () => openPolicyModal(null, Number(b.dataset.issueVeh))));
      main.querySelectorAll('[data-edit-veh]').forEach((b) => b.addEventListener('click', () => openVehicleModal(getVehicle(b.dataset.editVeh))));
      main.querySelectorAll('[data-del-veh]').forEach((b) => b.addEventListener('click', () => confirmDelete('Delete Two-Wheeler?', 'All policies and claims linked to this vehicle will also be removed.', async () => {
        await api.deleteVehicle(Number(b.dataset.delVeh));
        await reloadData();
        renderCustomersView(main);
        anim.toast('Vehicle deleted.');
      })));
    }
    anim.observeReveals(main);
  }

  function buildCustomerTable(rows) {
    if (!rows.length) {
      return `<div class="empty-state">${icons('users')}<h4>No matching customers</h4><p>Try a different search or click Add Customer.</p></div>`;
    }
    return `
      <table class="data-table">
        <thead>
          <tr>
            <th>Customer</th>
            <th>Contact</th>
            <th>ID Proof (Aadhaar)</th>
            <th>Linked Bikes</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((c) => {
            const bikeCount = state.vehicles.filter((v) => Number(v.customer_id) === Number(c.customer_id)).length;
            return `
              <tr>
                <td>
                  <span class="cell-primary">${escapeHtml(c.name)}</span>
                  <span class="cell-sub">${escapeHtml(c.address || '—')}</span>
                </td>
                <td>
                  <strong>${escapeHtml(c.phone)}</strong>
                  <span class="cell-sub">${escapeHtml(c.email)}</span>
                </td>
                <td><code>${escapeHtml(c.id_proof)}</code></td>
                <td><span class="pill-badge ${bikeCount ? 'pill-navy-soft' : 'pill-muted'}">${bikeCount} Bike${bikeCount === 1 ? '' : 's'}</span></td>
                <td>
                  <div class="row-actions">
                    <button class="icon-btn icon-btn-sm" title="View Profile & Bikes" data-view-cust="${c.customer_id}">${icons('eye')}</button>
                    <button class="btn btn-amber-soft btn-xs ripple" data-add-bike="${c.customer_id}">${icons('plus')}<span>Bike</span></button>
                    <button class="icon-btn icon-btn-sm" title="Edit Customer" data-edit-cust="${c.customer_id}">${icons('edit')}</button>
                    <button class="icon-btn icon-btn-sm" title="Delete Customer" data-del-cust="${c.customer_id}">${icons('trash')}</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  function buildVehicleTable(rows) {
    if (!rows.length) {
      return `<div class="empty-state">${icons('bike')}<h4>No matching vehicles</h4><p>Link a two-wheeler to any registered customer.</p></div>`;
    }
    return `
      <table class="data-table">
        <thead>
          <tr>
            <th>Registration &amp; Model</th>
            <th>Owner</th>
            <th>Engine / Chassis No.</th>
            <th>Mfg Year</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((v) => {
            const cust = getCustomer(v.customer_id);
            return `
              <tr>
                <td>
                  <span class="cell-primary">${escapeHtml(v.reg_no)}</span>
                  <span class="cell-sub">${escapeHtml(v.model_name)}</span>
                </td>
                <td>
                  <strong>${escapeHtml(cust?.name || '—')}</strong>
                  <span class="cell-sub">${escapeHtml(cust?.phone || '')}</span>
                </td>
                <td>
                  <span class="cell-sub" style="margin:0;">E: ${escapeHtml(v.engine_no)}</span>
                  <span class="cell-sub">C: ${escapeHtml(v.chassis_no)}</span>
                </td>
                <td><span class="pill-badge pill-navy-soft">${escapeHtml(v.mfg_year)}</span></td>
                <td>
                  <div class="row-actions">
                    <button class="btn btn-primary btn-xs ripple" data-issue-veh="${v.vehicle_id}">Issue Policy</button>
                    <button class="icon-btn icon-btn-sm" title="Edit Vehicle" data-edit-veh="${v.vehicle_id}">${icons('edit')}</button>
                    <button class="icon-btn icon-btn-sm" title="Delete Vehicle" data-del-veh="${v.vehicle_id}">${icons('trash')}</button>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  /* --------------------------------------------------------------------------
     VIEW 3: POLICIES & LIVE PREMIUM CALCULATOR
  -------------------------------------------------------------------------- */
  function renderPoliciesView(main) {
    const pq = state.policySearch.trim().toLowerCase();
    const rows = state.policies.map(enrichPolicy).filter((p) => {
      if (state.policyFilter !== 'All' && p.status !== state.policyFilter) return false;
      if (!pq) return true;
      return [p.policy_no, p.policy_type, p.customer?.name || '', p.vehicle?.reg_no || '', p.vehicle?.model_name || ''].join(' ').toLowerCase().includes(pq);
    });

    main.innerHTML = `
      <div class="grid-policy-split">
        <!-- Policy Records Table -->
        <section class="card reveal">
          <div class="toolbar">
            <div class="toolbar-group">
              <div class="search-box">
                ${icons('search')}
                <input type="search" id="policySearchInput" value="${escapeHtml(state.policySearch)}" placeholder="Search policy no., reg no., owner…" />
              </div>
              <select id="policyStatusFilter" class="select-compact" aria-label="Filter by status">
                ${['All', 'Active', 'Expired', 'Renewed'].map((st) => `<option value="${st}" ${state.policyFilter === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </div>
            <button class="btn btn-primary btn-sm ripple" id="newPolicyBtn">${icons('plus')}<span>New Policy</span></button>
          </div>

          <div class="table-wrap" style="margin-top:16px;">
            ${rows.length ? `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Policy &amp; Owner</th>
                    <th>Two-Wheeler</th>
                    <th>Type / IDV</th>
                    <th>Premium</th>
                    <th>Expiry</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map((p) => `
                    <tr>
                      <td>
                        <span class="cell-primary">${escapeHtml(p.policy_no)}</span>
                        <span class="cell-sub">${escapeHtml(p.customer?.name || '—')}</span>
                      </td>
                      <td>
                        <strong>${escapeHtml(p.vehicle?.reg_no || '—')}</strong>
                        <span class="cell-sub">${escapeHtml(p.vehicle?.model_name || '')}</span>
                      </td>
                      <td>
                        <span class="pill-badge ${p.policy_type === 'Comprehensive' ? 'pill-navy-soft' : 'pill-amber'}">${escapeHtml(p.policy_type)}</span>
                        <span class="cell-sub">${p.policy_type === 'Comprehensive' ? `IDV ${formatINR(p.idv)}` : 'Liability Only'}</span>
                      </td>
                      <td><strong>${formatINR(p.premium)}</strong><span class="cell-sub">NCB ${p.ncb_discount}%</span></td>
                      <td>${formatDate(p.expiry_date)}</td>
                      <td>${statusBadge(p.status)}</td>
                      <td>
                        <div class="row-actions">
                          <button class="icon-btn icon-btn-sm" title="Receipt & Print" data-receipt-id="${p.policy_id}">${icons('print')}</button>
                          <button class="icon-btn icon-btn-sm" title="Renew Policy" data-renew-id="${p.policy_id}">${icons('refresh')}</button>
                          <button class="icon-btn icon-btn-sm" title="Edit Policy" data-edit-pol="${p.policy_id}">${icons('edit')}</button>
                          <button class="icon-btn icon-btn-sm" title="Delete Policy" data-del-pol="${p.policy_id}">${icons('trash')}</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : `<div class="empty-state">${icons('shield')}<h4>No policies found</h4><p>Adjust your filters or issue a new policy.</p></div>`}
          </div>
        </section>

        <!-- Side-by-Side Live Premium Calculator -->
        <aside class="calc-card reveal">
          <h3 class="card-title" style="color:#fff;">Instant Premium Calculator</h3>
          <p class="card-subtitle">Real-time estimate with IDV, NCB, Add-ons &amp; 18% GST</p>

          <div class="stack-md" style="margin-top:16px;">
            <div class="field">
              <label for="calcType">Policy Type</label>
              <select id="calcType">
                <option value="Comprehensive" ${state.calc.policy_type === 'Comprehensive' ? 'selected' : ''}>Comprehensive (OD + TP)</option>
                <option value="Third-Party" ${state.calc.policy_type === 'Third-Party' ? 'selected' : ''}>Third-Party Liability Only</option>
              </select>
            </div>

            <div class="field" id="calcIdvWrap">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <label for="calcIdvRange">Insured Declared Value (IDV)</label>
                <strong id="calcIdvLabel" style="color:var(--amber-400);font-size:0.88rem;">${formatINR(state.calc.idv)}</strong>
              </div>
              <input type="range" id="calcIdvRange" min="25000" max="350000" step="1000" value="${state.calc.idv}" />
            </div>

            <div class="field" id="calcNcbWrap">
              <label for="calcNcb">No Claim Bonus (NCB Discount)</label>
              <select id="calcNcb">
                ${[0, 20, 25, 35, 45, 50].map((v) => `<option value="${v}" ${Number(state.calc.ncb_discount) === v ? 'selected' : ''}>${v}% Discount</option>`).join('')}
              </select>
            </div>

            <div>
              <label style="display:block;margin-bottom:6px;">Optional Add-ons</label>
              <div class="addon-grid">
                <label class="addon-check" id="calcZeroDepLbl">
                  <input type="checkbox" id="calcZeroDep" ${state.calc.zero_dep ? 'checked' : ''} /> Zero Dep
                </label>
                <label class="addon-check">
                  <input type="checkbox" id="calcRsa" ${state.calc.rsa_addon ? 'checked' : ''} /> RSA (₹299)
                </label>
                <label class="addon-check" id="calcEngineLbl">
                  <input type="checkbox" id="calcEngine" ${state.calc.engine_cover ? 'checked' : ''} /> Engine Cover
                </label>
                <label class="addon-check">
                  <input type="checkbox" id="calcPa" ${state.calc.pa_cover ? 'checked' : ''} /> PA Cover
                </label>
              </div>
            </div>
          </div>

          <div class="calc-total-box">
            <small style="color:rgba(255,255,255,0.72);font-size:0.74rem;text-transform:uppercase;letter-spacing:0.06em;">Estimated Annual Premium</small>
            <div class="calc-total-amount" id="calcTotalDisplay">₹0</div>
            <div class="breakdown-bar">
              <div class="breakdown-seg seg-base" id="segBase" style="width:25%"></div>
              <div class="breakdown-seg seg-od" id="segOd" style="width:35%"></div>
              <div class="breakdown-seg seg-addon" id="segAddon" style="width:22%"></div>
              <div class="breakdown-seg seg-gst" id="segGst" style="width:18%"></div>
            </div>
            <div class="calc-lines" id="calcLines"></div>
          </div>

          <button class="btn btn-accent btn-block ripple" id="useCalcQuoteBtn" style="margin-top:14px;">
            Issue Policy With This Quote
          </button>
        </aside>
      </div>
    `;

    // Bind Policy Filters
    const pSearch = document.getElementById('policySearchInput');
    pSearch.addEventListener('input', () => {
      state.policySearch = pSearch.value;
      const pos = pSearch.selectionStart;
      renderPoliciesView(main);
      const ref = document.getElementById('policySearchInput');
      ref.focus();
      ref.setSelectionRange(pos, pos);
    });
    document.getElementById('policyStatusFilter').addEventListener('change', (e) => {
      state.policyFilter = e.target.value;
      renderPoliciesView(main);
    });
    document.getElementById('newPolicyBtn').addEventListener('click', () => openPolicyModal());
    main.querySelectorAll('[data-receipt-id]').forEach((b) => b.addEventListener('click', () => openReceiptModal(Number(b.dataset.receiptId))));
    main.querySelectorAll('[data-renew-id]').forEach((b) => b.addEventListener('click', () => openRenewModal(Number(b.dataset.renewId))));
    main.querySelectorAll('[data-edit-pol]').forEach((b) => b.addEventListener('click', () => openPolicyModal(getPolicy(b.dataset.editPol))));
    main.querySelectorAll('[data-del-pol]').forEach((b) => b.addEventListener('click', () => confirmDelete('Delete Policy?', 'Any claims linked to this policy will also be removed.', async () => {
      await api.deletePolicy(Number(b.dataset.delPol));
      await reloadData();
      renderPoliciesView(main);
      anim.toast('Policy deleted.');
    })));

    // Bind Live Calculator
    const updateCalcUI = () => {
      const c = state.calc;
      const isTp = c.policy_type === 'Third-Party';
      document.getElementById('calcIdvWrap').classList.toggle('hidden', isTp);
      document.getElementById('calcNcbWrap').classList.toggle('hidden', isTp);
      document.getElementById('calcZeroDepLbl').classList.toggle('hidden', isTp);
      document.getElementById('calcEngineLbl').classList.toggle('hidden', isTp);
      document.getElementById('calcIdvLabel').textContent = formatINR(c.idv);

      const res = calculatePremium(c);
      anim.animateValue(document.getElementById('calcTotalDisplay'), res.total, { duration: 380, prefix: '₹', format: 'inr' });

      const denom = Math.max(1, res.base_tp + Math.max(0, res.own_damage - res.ncb_amount) + res.addons + res.gst);
      document.getElementById('segBase').style.width = `${(res.base_tp / denom) * 100}%`;
      document.getElementById('segOd').style.width = `${(Math.max(0, res.own_damage - res.ncb_amount) / denom) * 100}%`;
      document.getElementById('segAddon').style.width = `${(res.addons / denom) * 100}%`;
      document.getElementById('segGst').style.width = `${(res.gst / denom) * 100}%`;

      document.getElementById('calcLines').innerHTML = `
        <div class="calc-line"><span>Base Third-Party</span><span>${formatINR(res.base_tp)}</span></div>
        ${!isTp ? `<div class="calc-line"><span>Own Damage (1.95%)</span><span>${formatINR(res.own_damage)}</span></div>` : ''}
        ${!isTp && res.ncb_amount > 0 ? `<div class="calc-line discount"><span>NCB Discount (${res.ncb_discount}%)</span><span>- ${formatINR(res.ncb_amount)}</span></div>` : ''}
        <div class="calc-line"><span>Add-ons &amp; PA Cover</span><span>${formatINR(res.addons)}</span></div>
        <div class="calc-line"><span>GST (18%)</span><span>${formatINR(res.gst)}</span></div>
      `;
    };

    document.getElementById('calcType').addEventListener('change', (e) => { state.calc.policy_type = e.target.value; updateCalcUI(); });
    document.getElementById('calcIdvRange').addEventListener('input', (e) => { state.calc.idv = Number(e.target.value); updateCalcUI(); });
    document.getElementById('calcNcb').addEventListener('change', (e) => { state.calc.ncb_discount = Number(e.target.value); updateCalcUI(); });
    document.getElementById('calcZeroDep').addEventListener('change', (e) => { state.calc.zero_dep = e.target.checked; updateCalcUI(); });
    document.getElementById('calcRsa').addEventListener('change', (e) => { state.calc.rsa_addon = e.target.checked; updateCalcUI(); });
    document.getElementById('calcEngine').addEventListener('change', (e) => { state.calc.engine_cover = e.target.checked; updateCalcUI(); });
    document.getElementById('calcPa').addEventListener('change', (e) => { state.calc.pa_cover = e.target.checked; updateCalcUI(); });
    document.getElementById('useCalcQuoteBtn').addEventListener('click', () => openPolicyModal(null, null, { ...state.calc }));

    updateCalcUI();
    anim.observeReveals(main);
  }

  /* --------------------------------------------------------------------------
     VIEW 4: RENEWAL ALERTS (15–30 Days Highlighted)
  -------------------------------------------------------------------------- */
  function renderRenewalsView(main) {
    const all = state.policies.map(enrichPolicy);
    const filtered = all.filter((p) => {
      if (state.renewalDays === 'expired') return p.status === 'Expired' || (p.status === 'Active' && p.daysLeft < 0);
      if (p.status !== 'Active') return false;
      if (state.renewalDays === 'upcoming') return p.daysLeft >= 0;
      return p.daysLeft >= 0 && p.daysLeft <= Number(state.renewalDays);
    }).sort((a, b) => a.daysLeft - b.daysLeft);

    const chips = [
      { key: 7, label: 'Next 7 Days' },
      { key: 15, label: 'Next 15 Days' },
      { key: 30, label: 'Next 30 Days' },
      { key: 'upcoming', label: 'All Upcoming' },
      { key: 'expired', label: 'Expired' },
    ];

    main.innerHTML = `
      <div class="view-stack">
        <section class="card reveal">
          <div class="toolbar">
            <div class="filter-pills">
              ${chips.map((ch) => `<button class="filter-pill ${String(state.renewalDays) === String(ch.key) ? 'active' : ''}" data-rdays="${ch.key}">${ch.label}</button>`).join('')}
            </div>
            <span class="pill-badge pill-navy-soft">${filtered.length} Record${filtered.length === 1 ? '' : 's'}</span>
          </div>
        </section>

        ${filtered.length ? `
          <section class="renewal-grid">
            ${filtered.map((p) => {
              const urgent = p.daysLeft <= 15;
              const barPct = p.daysLeft < 0 ? 100 : Math.max(8, Math.min(100, ((30 - Math.min(30, p.daysLeft)) / 30) * 100));
              return `
                <article class="renewal-card ${urgent ? 'urgent' : ''} reveal">
                  <div class="renewal-head">
                    <div>
                      <strong>${escapeHtml(p.customer?.name || '—')}</strong>
                      <div class="muted-text">${escapeHtml(p.vehicle?.model_name || '—')}</div>
                    </div>
                    <span class="pill-badge ${p.daysLeft < 0 ? 'pill-outline' : urgent ? 'pill-amber-solid' : 'pill-amber'}">
                      ${p.daysLeft < 0 ? `${Math.abs(p.daysLeft)}d overdue` : `${p.daysLeft}d left`}
                    </span>
                  </div>

                  <div class="renewal-meta">
                    <div><small>Reg No.</small><strong>${escapeHtml(p.vehicle?.reg_no || '—')}</strong></div>
                    <div><small>Policy No.</small><strong>${escapeHtml(p.policy_no)}</strong></div>
                    <div><small>Expiry Date</small><strong>${formatDate(p.expiry_date)}</strong></div>
                    <div><small>Last Premium</small><strong>${formatINR(p.premium)}</strong></div>
                  </div>

                  <div>
                    <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-muted);margin-bottom:5px;">
                      <span>Renewal Urgency</span><span>${escapeHtml(p.policy_type)} &bull; NCB ${p.ncb_discount}%</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill ${urgent ? 'amber' : ''}" style="width:${barPct}%"></div>
                    </div>
                  </div>

                  <div class="row-actions" style="justify-content:space-between;width:100%;">
                    <button class="btn btn-outline btn-xs ripple" data-copy-msg="${p.policy_id}">${icons('copy')}<span>Copy Reminder</span></button>
                    <button class="btn btn-primary btn-xs ripple" data-renew-id="${p.policy_id}">${icons('refresh')}<span>Renew Now</span></button>
                  </div>
                </article>
              `;
            }).join('')}
          </section>
        ` : `<section class="card empty-state reveal">${icons('clock')}<h4>No policies in this window</h4><p>Great job keeping customer renewals on schedule!</p></section>`}
      </div>
    `;

    main.querySelectorAll('[data-rdays]').forEach((b) => {
      b.addEventListener('click', () => {
        state.renewalDays = isNaN(b.dataset.rdays) ? b.dataset.rdays : Number(b.dataset.rdays);
        renderRenewalsView(main);
      });
    });
    main.querySelectorAll('[data-renew-id]').forEach((b) => {
      b.addEventListener('click', () => openRenewModal(Number(b.dataset.renewId)));
    });
    main.querySelectorAll('[data-copy-msg]').forEach((b) => {
      b.addEventListener('click', async () => {
        const p = enrichPolicy(getPolicy(b.dataset.copyMsg));
        const msg = `Hello ${p.customer?.name}, reminder from RideShield Insurance: Your ${p.vehicle?.model_name} (${p.vehicle?.reg_no}) policy ${p.policy_no} ${p.daysLeft < 0 ? 'expired on' : 'expires on'} ${formatDate(p.expiry_date)}. Renew early to retain your ${p.ncb_discount}% NCB benefit!`;
        try {
          await navigator.clipboard.writeText(msg);
          anim.toast('SMS / WhatsApp reminder copied!');
        } catch (_) {
          openModal('Renewal Reminder Message', 'Copy and send via SMS or WhatsApp', `<textarea readonly style="width:100%;min-height:110px;padding:12px;border:1.5px solid var(--border);border-radius:10px;">${escapeHtml(msg)}</textarea>`);
        }
      });
    });
    anim.observeReveals(main);
  }

  /* --------------------------------------------------------------------------
     VIEW 5: CLAIM MANAGEMENT
  -------------------------------------------------------------------------- */
  function renderClaimsView(main) {
    const q = state.claimSearch.trim().toLowerCase();
    const statuses = ['All', 'Pending', 'Under Review', 'Approved', 'Rejected'];
    const rows = state.claims.map(enrichClaim).filter((c) => {
      if (state.claimFilter !== 'All' && c.status !== state.claimFilter) return false;
      if (!q) return true;
      return [c.reason, c.policy?.policy_no || '', c.policy?.customer?.name || '', c.policy?.vehicle?.reg_no || ''].join(' ').toLowerCase().includes(q);
    });

    main.innerHTML = `
      <div class="view-stack">
        <section class="card reveal">
          <div class="toolbar">
            <div class="filter-pills">
              ${statuses.map((st) => `<button class="filter-pill ${state.claimFilter === st ? 'active' : ''}" data-cfilter="${st}">${st}</button>`).join('')}
            </div>

            <div class="toolbar-group">
              <div class="search-box">
                ${icons('search')}
                <input type="search" id="claimSearchInput" value="${escapeHtml(state.claimSearch)}" placeholder="Search policy, bike, reason…" />
              </div>
              <button class="btn btn-accent btn-sm ripple" id="newClaimBtn">${icons('plus')}<span>Register Claim</span></button>
            </div>
          </div>

          <div class="table-wrap" style="margin-top:16px;">
            ${rows.length ? `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Claim / Policy</th>
                    <th>Owner &amp; Bike</th>
                    <th>Incident Date</th>
                    <th>Reason</th>
                    <th>Amount</th>
                    <th>Status Workflow</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map((c) => `
                    <tr>
                      <td>
                        <span class="cell-primary">CLM-${String(c.claim_id).padStart(4, '0')}</span>
                        <span class="cell-sub">${escapeHtml(c.policy?.policy_no || '—')}</span>
                      </td>
                      <td>
                        <strong>${escapeHtml(c.policy?.customer?.name || '—')}</strong>
                        <span class="cell-sub">${escapeHtml(c.policy?.vehicle?.reg_no || '—')}</span>
                      </td>
                      <td>${formatDate(c.incident_date)}</td>
                      <td style="max-width:240px;">${escapeHtml(c.reason)}</td>
                      <td><strong>${formatINR(c.claim_amount)}</strong></td>
                      <td>
                        <select class="status-select" data-status="${escapeHtml(c.status)}" data-status-claim="${c.claim_id}" aria-label="Update claim status">
                          ${['Pending', 'Under Review', 'Approved', 'Rejected'].map((st) => `<option value="${st}" ${c.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                        </select>
                      </td>
                      <td>
                        <div class="row-actions">
                          <button class="icon-btn icon-btn-sm" title="View Workflow" data-view-claim="${c.claim_id}">${icons('eye')}</button>
                          <button class="icon-btn icon-btn-sm" title="Edit Claim" data-edit-claim="${c.claim_id}">${icons('edit')}</button>
                          <button class="icon-btn icon-btn-sm" title="Delete Claim" data-del-claim="${c.claim_id}">${icons('trash')}</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : `<div class="empty-state">${icons('doc')}<h4>No claims match this filter</h4><p>Register a damage or accident claim against an active policy.</p></div>`}
          </div>
        </section>
      </div>
    `;

    main.querySelectorAll('[data-cfilter]').forEach((b) => b.addEventListener('click', () => {
      state.claimFilter = b.dataset.cfilter;
      renderClaimsView(main);
    }));
    const sInp = document.getElementById('claimSearchInput');
    sInp.addEventListener('input', () => {
      state.claimSearch = sInp.value;
      const pos = sInp.selectionStart;
      renderClaimsView(main);
      const ref = document.getElementById('claimSearchInput');
      ref.focus();
      ref.setSelectionRange(pos, pos);
    });
    document.getElementById('newClaimBtn').addEventListener('click', () => openClaimModal());

    main.querySelectorAll('[data-status-claim]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const id = Number(sel.dataset.statusClaim);
        const st = sel.value;
        await api.updateClaimStatus(id, st);
        await reloadData();
        sel.dataset.status = st;
        anim.toast(`Claim updated to ${st}`);
        renderClaimsView(main);
      });
    });
    main.querySelectorAll('[data-view-claim]').forEach((b) => b.addEventListener('click', () => openClaimDetail(Number(b.dataset.viewClaim))));
    main.querySelectorAll('[data-edit-claim]').forEach((b) => b.addEventListener('click', () => {
      const c = state.claims.find((x) => Number(x.claim_id) === Number(b.dataset.editClaim));
      openClaimModal(c);
    }));
    main.querySelectorAll('[data-del-claim]').forEach((b) => b.addEventListener('click', () => confirmDelete('Delete Claim Record?', 'This claim entry will be permanently removed.', async () => {
      await api.deleteClaim(Number(b.dataset.delClaim));
      await reloadData();
      renderClaimsView(main);
      anim.toast('Claim deleted.');
    })));
    anim.observeReveals(main);
  }

  /* --------------------------------------------------------------------------
     VIEW 6: REPORTS & EXPORT (Print + CSV)
  -------------------------------------------------------------------------- */
  function getReportData() {
    if (state.reportType === 'active') {
      const rows = state.policies.map(enrichPolicy).filter((p) => p.status === 'Active');
      const total = rows.reduce((s, p) => s + Number(p.premium), 0);
      return {
        title: 'Active Policies Report',
        headers: ['Policy No', 'Customer', 'Phone', 'Bike Reg No', 'Model', 'Type', 'IDV (INR)', 'NCB %', 'Premium (INR)', 'Expiry Date'],
        rows: rows.map((p) => [p.policy_no, p.customer?.name || '', p.customer?.phone || '', p.vehicle?.reg_no || '', p.vehicle?.model_name || '', p.policy_type, p.idv, p.ncb_discount, p.premium, p.expiry_date]),
        summary: [
          { label: 'Active Policies', value: String(rows.length) },
          { label: 'Total Premium Collected', value: formatINR(total), accent: true },
          { label: 'Total IDV Covered', value: formatINR(rows.reduce((s, p) => s + Number(p.idv), 0)) },
        ],
      };
    }
    if (state.reportType === 'expiring') {
      const rows = state.policies.map(enrichPolicy).filter((p) => p.status === 'Active' && p.daysLeft >= 0 && p.daysLeft <= 30).sort((a, b) => a.daysLeft - b.daysLeft);
      const total = rows.reduce((s, p) => s + Number(p.premium), 0);
      return {
        title: 'Expiring Policies Report (Next 30 Days)',
        headers: ['Policy No', 'Customer', 'Phone', 'Bike Reg No', 'Type', 'Days Left', 'Expiry Date', 'Last Premium (INR)'],
        rows: rows.map((p) => [p.policy_no, p.customer?.name || '', p.customer?.phone || '', p.vehicle?.reg_no || '', p.policy_type, p.daysLeft, p.expiry_date, p.premium]),
        summary: [
          { label: 'Policies Expiring (30d)', value: String(rows.length), accent: true },
          { label: 'Potential Renewal Value', value: formatINR(total) },
          { label: 'Urgent (≤ 15 Days)', value: String(rows.filter((r) => r.daysLeft <= 15).length) },
        ],
      };
    }
    const rows = state.claims.map(enrichClaim);
    return {
      title: 'Claim History Report',
      headers: ['Claim ID', 'Policy No', 'Customer', 'Bike Reg No', 'Incident Date', 'Reason', 'Amount (INR)', 'Status'],
      rows: rows.map((c) => [`CLM-${String(c.claim_id).padStart(4, '0')}`, c.policy?.policy_no || '', c.policy?.customer?.name || '', c.policy?.vehicle?.reg_no || '', c.incident_date, c.reason, c.claim_amount, c.status]),
      summary: [
        { label: 'Total Claims', value: String(rows.length) },
        { label: 'Approved Payouts', value: formatINR(rows.filter((r) => r.status === 'Approved').reduce((s, r) => s + Number(r.claim_amount), 0)) },
        { label: 'Pending / Under Review', value: String(rows.filter((r) => r.status === 'Pending' || r.status === 'Under Review').length), accent: true },
      ],
    };
  }

  function renderReportsView(main) {
    const rep = getReportData();
    main.innerHTML = `
      <div class="view-stack">
        <section class="card reveal">
          <div class="toolbar">
            <div class="seg-tabs">
              <button class="seg-tab ${state.reportType === 'active' ? 'active' : ''}" data-rep="active">Active Policies</button>
              <button class="seg-tab ${state.reportType === 'expiring' ? 'active' : ''}" data-rep="expiring">Expiring (30d)</button>
              <button class="seg-tab ${state.reportType === 'claims' ? 'active' : ''}" data-rep="claims">Claim History</button>
            </div>
            <div class="toolbar-group">
              <button class="btn btn-outline btn-sm ripple" id="exportCsvBtn">${icons('download')}<span>Download CSV</span></button>
              <button class="btn btn-primary btn-sm ripple" id="printReportBtn">${icons('print')}<span>Print Report</span></button>
            </div>
          </div>

          <div class="summary-strip" style="margin-top:18px;">
            ${rep.summary.map((s) => `
              <div class="summary-tile ${s.accent ? 'accent-tile' : ''}">
                <small>${escapeHtml(s.label)}</small>
                <strong>${escapeHtml(s.value)}</strong>
              </div>
            `).join('')}
          </div>

          <div class="table-wrap" style="margin-top:18px;">
            ${rep.rows.length ? `
              <table class="data-table">
                <thead><tr>${rep.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
                <tbody>
                  ${rep.rows.map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}
                </tbody>
              </table>
            ` : `<div class="empty-state">${icons('doc')}<h4>No rows in this report</h4></div>`}
          </div>
        </section>
      </div>
    `;

    main.querySelectorAll('[data-rep]').forEach((b) => b.addEventListener('click', () => {
      state.reportType = b.dataset.rep;
      renderReportsView(main);
    }));

    document.getElementById('exportCsvBtn').addEventListener('click', () => {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [rep.headers.map(esc).join(','), ...rep.rows.map((r) => r.map(esc).join(','))].join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rideshield_${state.reportType}_report_${isoOffset(0)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      anim.toast('CSV report downloaded!');
    });

    document.getElementById('printReportBtn').addEventListener('click', () => {
      const area = document.getElementById('printArea');
      area.innerHTML = `
        <div style="padding:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0F2942;padding-bottom:12px;margin-bottom:16px;">
            <div>
              <h2 style="margin:0;color:#0F2942;">RideShield — ${escapeHtml(rep.title)}</h2>
              <p style="margin:4px 0 0;font-size:12px;color:#4C7091;">Generated on ${formatDate(isoOffset(0))} &bull; Two-Wheeler Insurance Management System</p>
            </div>
            <strong style="color:#D97706;">BCA 2026–2027</strong>
          </div>
          <table class="data-table" style="width:100%;">
            <thead><tr>${rep.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
            <tbody>${rep.rows.map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
      `;
      window.print();
    });

    anim.observeReveals(main);
  }

  /* --------------------------------------------------------------------------
     MODALS: Customer, Vehicle, Policy, Renew, Claim, Receipt, Confirm, About
  -------------------------------------------------------------------------- */
  function openModal(title, subtitle, bodyHtml, footerHtml = '', large = false) {
    document.getElementById('modalTitle').textContent = title;
    const sub = document.getElementById('modalSubtitle');
    if (subtitle) { sub.textContent = subtitle; sub.classList.remove('hidden'); }
    else { sub.classList.add('hidden'); }
    document.getElementById('modalBody').innerHTML = bodyHtml;
    const foot = document.getElementById('modalFooter');
    if (footerHtml) { foot.innerHTML = footerHtml; foot.classList.remove('hidden'); }
    else { foot.classList.add('hidden'); }
    document.getElementById('modalDialog').classList.toggle('modal-lg', large);
    document.getElementById('modalBackdrop').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modalBackdrop').classList.add('hidden');
  }

  function confirmDelete(title, message, onConfirm) {
    openModal(
      title,
      'This action cannot be undone',
      `<p style="color:var(--navy-700);font-size:0.94rem;">${escapeHtml(message)}</p>`,
      `<button class="btn btn-outline btn-sm" id="cfmCancel">Cancel</button>
       <button class="btn btn-accent btn-sm ripple" id="cfmOk">Yes, Delete</button>`
    );
    document.getElementById('cfmCancel').addEventListener('click', closeModal);
    document.getElementById('cfmOk').addEventListener('click', async () => {
      try { await onConfirm(); closeModal(); }
      catch (err) { anim.toast(err.message); }
    });
  }

  function openCustomerModal(customer = null) {
    const isEdit = Boolean(customer);
    openModal(
      isEdit ? 'Edit Customer' : 'Add New Customer',
      'Customer personal & KYC identification details',
      `<form id="custForm" class="form-grid">
        <div class="field col-span-2">
          <label>Full Name <span class="req">*</span></label>
          <input name="name" required value="${escapeHtml(customer?.name || '')}" placeholder="e.g. Rohan Sharma" />
        </div>
        <div class="field">
          <label>Phone Number <span class="req">*</span></label>
          <input name="phone" required maxlength="15" pattern="[0-9+\\-\\s]{10,15}" value="${escapeHtml(customer?.phone || '')}" placeholder="10-digit mobile" />
        </div>
        <div class="field">
          <label>Email Address <span class="req">*</span></label>
          <input name="email" type="email" required value="${escapeHtml(customer?.email || '')}" placeholder="name@email.com" />
        </div>
        <div class="field col-span-2">
          <label>Aadhaar / ID Proof Number <span class="req">*</span></label>
          <input name="id_proof" required value="${escapeHtml(customer?.id_proof || '')}" placeholder="XXXX-XXXX-XXXX" />
        </div>
        <div class="field col-span-2">
          <label>Address</label>
          <textarea name="address" placeholder="Street, Area, City, State">${escapeHtml(customer?.address || '')}</textarea>
        </div>
        <div id="custFormErr" class="form-alert col-span-2 hidden"></div>
      </form>`,
      `<button class="btn btn-outline btn-sm" id="modalCancelBtn">Cancel</button>
       <button class="btn btn-primary btn-sm ripple" id="custSaveBtn">${isEdit ? 'Save Changes' : 'Save Customer'}</button>`
    );

    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    document.getElementById('custSaveBtn').addEventListener('click', async () => {
      const form = document.getElementById('custForm');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const payload = Object.fromEntries(fd.entries());
      if (isEdit) payload.customer_id = customer.customer_id;
      try {
        await api.saveCustomer(payload);
        await reloadData();
        closeModal();
        switchView(state.view === 'dashboard' ? 'customers' : state.view);
        anim.toast(isEdit ? 'Customer updated!' : 'Customer added successfully!');
      } catch (err) {
        const er = document.getElementById('custFormErr');
        er.textContent = err.message;
        er.classList.remove('hidden');
      }
    });
  }

  function openCustomerDetail(customerId) {
    const c = getCustomer(customerId);
    if (!c) return;
    const bikes = state.vehicles.filter((v) => Number(v.customer_id) === Number(customerId));
    openModal(
      c.name,
      `Customer Profile • ${bikes.length} linked two-wheeler${bikes.length === 1 ? '' : 's'}`,
      `<div class="detail-grid">
        <div class="detail-item"><small>Phone</small><strong>${escapeHtml(c.phone)}</strong></div>
        <div class="detail-item"><small>Email</small><strong>${escapeHtml(c.email)}</strong></div>
        <div class="detail-item"><small>ID Proof</small><strong>${escapeHtml(c.id_proof)}</strong></div>
        <div class="detail-item"><small>Address</small><strong>${escapeHtml(c.address || '—')}</strong></div>
      </div>
      <h4 style="margin:18px 0 10px;font-size:0.94rem;">Linked Two-Wheelers</h4>
      <div class="mini-list">
        ${bikes.length ? bikes.map((v) => {
          const pol = state.policies.find((p) => Number(p.vehicle_id) === Number(v.vehicle_id) && p.status === 'Active');
          return `
            <div class="mini-item">
              <div>
                <strong>${escapeHtml(v.reg_no)} — ${escapeHtml(v.model_name)}</strong>
                <small>Engine: ${escapeHtml(v.engine_no)} &bull; Year: ${escapeHtml(v.mfg_year)}</small>
              </div>
              ${pol ? statusBadge('Active') : `<button class="btn btn-primary btn-xs" data-cd-issue="${v.vehicle_id}">Issue Policy</button>`}
            </div>
          `;
        }).join('') : '<p class="muted-text">No two-wheelers linked yet.</p>'}
      </div>`,
      `<button class="btn btn-amber-soft btn-sm ripple" id="cdAddBike">${icons('plus')}<span>Link New Bike</span></button>
       <button class="btn btn-primary btn-sm" id="cdClose">Close</button>`,
      true
    );
    document.getElementById('cdClose').addEventListener('click', closeModal);
    document.getElementById('cdAddBike').addEventListener('click', () => openVehicleModal(null, c.customer_id));
    document.querySelectorAll('[data-cd-issue]').forEach((b) => b.addEventListener('click', () => openPolicyModal(null, Number(b.dataset.cdIssue))));
  }

  function openVehicleModal(vehicle = null, presetCustomerId = null) {
    if (!state.customers.length) {
      anim.toast('Add a customer first before linking a bike.');
      openCustomerModal();
      return;
    }
    const isEdit = Boolean(vehicle);
    const selectedCust = vehicle?.customer_id || presetCustomerId || state.customers[0].customer_id;

    openModal(
      isEdit ? 'Edit Two-Wheeler' : 'Add Linked Two-Wheeler',
      'Link vehicle registration, engine & chassis details to a customer',
      `<form id="vehForm" class="form-grid">
        <div class="field col-span-2">
          <label>Owner (Customer) <span class="req">*</span></label>
          <select name="customer_id" required>
            ${state.customers.map((c) => `<option value="${c.customer_id}" ${Number(selectedCust) === Number(c.customer_id) ? 'selected' : ''}>${escapeHtml(c.name)} (${escapeHtml(c.phone)})</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Registration Number <span class="req">*</span></label>
          <input name="reg_no" required value="${escapeHtml(vehicle?.reg_no || '')}" placeholder="MH-09-AB-1234" style="text-transform:uppercase" />
        </div>
        <div class="field">
          <label>Bike / Scooter Model <span class="req">*</span></label>
          <input name="model_name" required value="${escapeHtml(vehicle?.model_name || '')}" placeholder="Honda Activa 6G" />
        </div>
        <div class="field">
          <label>Engine Number <span class="req">*</span></label>
          <input name="engine_no" required value="${escapeHtml(vehicle?.engine_no || '')}" placeholder="JF50ET7823412" style="text-transform:uppercase" />
        </div>
        <div class="field">
          <label>Chassis Number <span class="req">*</span></label>
          <input name="chassis_no" required value="${escapeHtml(vehicle?.chassis_no || '')}" placeholder="ME4JF50ETN7823412" style="text-transform:uppercase" />
        </div>
        <div class="field">
          <label>Manufacturing Year <span class="req">*</span></label>
          <input name="mfg_year" type="number" min="1995" max="${new Date().getFullYear()}" required value="${escapeHtml(vehicle?.mfg_year || new Date().getFullYear())}" />
        </div>
        <div id="vehFormErr" class="form-alert col-span-2 hidden"></div>
      </form>`,
      `<button class="btn btn-outline btn-sm" id="modalCancelBtn">Cancel</button>
       <button class="btn btn-primary btn-sm ripple" id="vehSaveBtn">${isEdit ? 'Save Changes' : 'Save Vehicle'}</button>`
    );

    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    document.getElementById('vehSaveBtn').addEventListener('click', async () => {
      const form = document.getElementById('vehForm');
      if (!form.reportValidity()) return;
      const payload = Object.fromEntries(new FormData(form).entries());
      if (isEdit) payload.vehicle_id = vehicle.vehicle_id;
      try {
        await api.saveVehicle(payload);
        await reloadData();
        closeModal();
        state.customerTab = 'vehicles';
        switchView('customers');
        anim.toast(isEdit ? 'Vehicle updated!' : 'Two-wheeler linked successfully!');
      } catch (err) {
        const er = document.getElementById('vehFormErr');
        er.textContent = err.message;
        er.classList.remove('hidden');
      }
    });
  }

  function openRenewModal(policyId) {
    const old = getPolicy(policyId);
    if (!old) return;
    const ncbSteps = [0, 20, 25, 35, 45, 50];
    const idx = ncbSteps.indexOf(Number(old.ncb_discount));
    const nextNcb = old.policy_type === 'Comprehensive' ? ncbSteps[Math.min(ncbSteps.length - 1, Math.max(1, idx + 1))] : 0;
    const start = isoOffset(0);
    const expiry = isoOffset(365);

    openPolicyModal(null, old.vehicle_id, {
      policy_type: old.policy_type,
      idv: old.policy_type === 'Comprehensive' ? Math.max(25000, Math.round(Number(old.idv) * 0.9 / 1000) * 1000) : 0,
      ncb_discount: nextNcb,
      zero_dep: Boolean(Number(old.zero_dep)),
      rsa_addon: Boolean(Number(old.rsa_addon)),
      engine_cover: Boolean(Number(old.engine_cover)),
      pa_cover: Boolean(Number(old.pa_cover)),
      start_date: start,
      expiry_date: expiry,
      renew_from_policy_id: old.policy_id,
    });
  }

  function openPolicyModal(policy = null, presetVehicleId = null, presetQuote = null) {
    if (!state.vehicles.length) {
      anim.toast('Add a two-wheeler first before issuing a policy.');
      openVehicleModal();
      return;
    }
    const isEdit = Boolean(policy);
    const isRenew = Boolean(presetQuote?.renew_from_policy_id);
    const src = policy || presetQuote || {};
    const vehId = src.vehicle_id || presetVehicleId || state.vehicles[0].vehicle_id;
    const veh = getVehicle(vehId);
    const pType = src.policy_type || 'Comprehensive';
    const startVal = src.start_date || isoOffset(0);
    const expiryVal = src.expiry_date || isoOffset(365);
    const idvVal = pType === 'Third-Party' ? 0 : (Number(src.idv) || suggestIdv(veh?.mfg_year));

    openModal(
      isRenew ? 'Renew Policy' : isEdit ? `Edit Policy ${policy.policy_no}` : 'Issue New Insurance Policy',
      'Premium recalculates automatically with IDV, NCB, Add-ons & 18% GST',
      `<form id="polForm" class="form-grid">
        <div class="field col-span-2">
          <label>Select Two-Wheeler <span class="req">*</span></label>
          <select name="vehicle_id" id="pmVehicle" required>
            ${state.vehicles.map((v) => {
              const cust = getCustomer(v.customer_id);
              return `<option value="${v.vehicle_id}" ${Number(vehId) === Number(v.vehicle_id) ? 'selected' : ''}>${escapeHtml(v.reg_no)} — ${escapeHtml(v.model_name)} (${escapeHtml(cust?.name || '—')})</option>`;
            }).join('')}
          </select>
        </div>
        <div class="field">
          <label>Policy Type <span class="req">*</span></label>
          <select name="policy_type" id="pmType">
            <option value="Comprehensive" ${pType === 'Comprehensive' ? 'selected' : ''}>Comprehensive</option>
            <option value="Third-Party" ${pType === 'Third-Party' ? 'selected' : ''}>Third-Party</option>
          </select>
        </div>
        <div class="field" id="pmIdvField">
          <label>IDV (₹)</label>
          <input name="idv" id="pmIdv" type="number" min="0" step="1000" value="${idvVal}" />
        </div>
        <div class="field" id="pmNcbField">
          <label>NCB Discount (%)</label>
          <select name="ncb_discount" id="pmNcb">
            ${[0, 20, 25, 35, 45, 50].map((v) => `<option value="${v}" ${Number(src.ncb_discount || 0) === v ? 'selected' : ''}>${v}%</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Start Date <span class="req">*</span></label>
          <input name="start_date" type="date" required value="${startVal}" />
        </div>
        <div class="field">
          <label>Expiry Date <span class="req">*</span></label>
          <input name="expiry_date" type="date" required value="${expiryVal}" />
        </div>
        <div class="col-span-2">
          <label style="display:block;font-size:0.84rem;font-weight:600;margin-bottom:6px;">Add-ons</label>
          <div class="addon-grid">
            <label class="addon-check light" id="pmZeroLbl"><input type="checkbox" id="pmZero" ${src.zero_dep ? 'checked' : ''} /> Zero Depreciation</label>
            <label class="addon-check light"><input type="checkbox" id="pmRsa" ${src.rsa_addon ? 'checked' : ''} /> Roadside Assist (₹299)</label>
            <label class="addon-check light" id="pmEngLbl"><input type="checkbox" id="pmEng" ${src.engine_cover ? 'checked' : ''} /> Engine Protector</label>
            <label class="addon-check light"><input type="checkbox" id="pmPa" ${src.pa_cover === false || src.pa_cover === 0 ? '' : 'checked'} /> PA Cover (₹320)</label>
          </div>
        </div>
        <div class="col-span-2" style="background:var(--navy-50);border:1.5px solid var(--border);border-radius:12px;padding:14px 16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:0.9rem;">Live Final Premium (incl. GST)</strong>
            <strong id="pmFinalTotal" style="font-size:1.35rem;color:var(--amber-700);">₹0</strong>
          </div>
          <div id="pmBreakdown" class="calc-lines"></div>
        </div>
        <div id="polFormErr" class="form-alert col-span-2 hidden"></div>
      </form>`,
      `<button class="btn btn-outline btn-sm" id="modalCancelBtn">Cancel</button>
       <button class="btn btn-primary btn-sm ripple" id="polSaveBtn">${isRenew ? 'Confirm Renewal' : isEdit ? 'Update Policy' : 'Issue Policy'}</button>`,
      true
    );

    const refreshPreview = () => {
      const type = document.getElementById('pmType').value;
      const isTp = type === 'Third-Party';
      document.getElementById('pmIdvField').classList.toggle('hidden', isTp);
      document.getElementById('pmNcbField').classList.toggle('hidden', isTp);
      document.getElementById('pmZeroLbl').classList.toggle('hidden', isTp);
      document.getElementById('pmEngLbl').classList.toggle('hidden', isTp);

      const calc = calculatePremium({
        policy_type: type,
        idv: Number(document.getElementById('pmIdv').value) || 0,
        ncb_discount: Number(document.getElementById('pmNcb').value) || 0,
        zero_dep: document.getElementById('pmZero').checked,
        rsa_addon: document.getElementById('pmRsa').checked,
        engine_cover: document.getElementById('pmEng').checked,
        pa_cover: document.getElementById('pmPa').checked,
      });
      document.getElementById('pmFinalTotal').textContent = formatINR(calc.total);
      document.getElementById('pmBreakdown').innerHTML = `
        <div class="calc-line light"><span>Base Third-Party</span><span>${formatINR(calc.base_tp)}</span></div>
        ${!isTp ? `<div class="calc-line light"><span>Own Damage (1.95%)</span><span>${formatINR(calc.own_damage)}</span></div>` : ''}
        ${!isTp && calc.ncb_amount > 0 ? `<div class="calc-line light discount"><span>NCB Discount (${calc.ncb_discount}%)</span><span>- ${formatINR(calc.ncb_amount)}</span></div>` : ''}
        <div class="calc-line light"><span>Add-ons &amp; PA Cover</span><span>${formatINR(calc.addons)}</span></div>
        <div class="calc-line light"><span>GST (18%)</span><span>${formatINR(calc.gst)}</span></div>
      `;
    };

    ['pmType', 'pmIdv', 'pmNcb', 'pmZero', 'pmRsa', 'pmEng', 'pmPa'].forEach((id) => {
      document.getElementById(id).addEventListener('input', refreshPreview);
      document.getElementById(id).addEventListener('change', refreshPreview);
    });
    refreshPreview();

    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    document.getElementById('polSaveBtn').addEventListener('click', async () => {
      const form = document.getElementById('polForm');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const payload = {
        vehicle_id: Number(fd.get('vehicle_id')),
        policy_type: fd.get('policy_type'),
        idv: Number(fd.get('idv')) || 0,
        ncb_discount: Number(fd.get('ncb_discount')) || 0,
        start_date: fd.get('start_date'),
        expiry_date: fd.get('expiry_date'),
        zero_dep: document.getElementById('pmZero').checked ? 1 : 0,
        rsa_addon: document.getElementById('pmRsa').checked ? 1 : 0,
        engine_cover: document.getElementById('pmEng').checked ? 1 : 0,
        pa_cover: document.getElementById('pmPa').checked ? 1 : 0,
      };
      if (isEdit) { payload.policy_id = policy.policy_id; payload.status = policy.status; }
      if (isRenew) { payload.renew_from_policy_id = presetQuote.renew_from_policy_id; }

      try {
        await api.savePolicy(payload);
        await reloadData();
        closeModal();
        switchView(state.view);
        anim.toast(isRenew ? 'Policy renewed successfully!' : isEdit ? 'Policy updated!' : 'New policy issued!');
      } catch (err) {
        const er = document.getElementById('polFormErr');
        er.textContent = err.message;
        er.classList.remove('hidden');
      }
    });
  }

  function openClaimModal(claim = null) {
    const activePols = state.policies.map(enrichPolicy).filter((p) => p.status === 'Active' || Number(p.policy_id) === Number(claim?.policy_id));
    if (!activePols.length) {
      anim.toast('No active policies available to register a claim.');
      return;
    }
    const isEdit = Boolean(claim);

    openModal(
      isEdit ? `Edit Claim CLM-${String(claim.claim_id).padStart(4, '0')}` : 'Register Insurance Claim',
      'Link damage/accident claim against an active policy',
      `<form id="claimForm" class="form-grid">
        <div class="field col-span-2">
          <label>Select Policy <span class="req">*</span></label>
          <select name="policy_id" required>
            ${activePols.map((p) => `<option value="${p.policy_id}" ${Number(claim?.policy_id) === Number(p.policy_id) ? 'selected' : ''}>${escapeHtml(p.policy_no)} — ${escapeHtml(p.vehicle?.reg_no || '')} (${escapeHtml(p.customer?.name || '')})</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Incident Date <span class="req">*</span></label>
          <input name="incident_date" type="date" required value="${escapeHtml(claim?.incident_date || isoOffset(0))}" max="${isoOffset(0)}" />
        </div>
        <div class="field">
          <label>Claim Amount (₹) <span class="req">*</span></label>
          <input name="claim_amount" type="number" min="100" step="100" required value="${escapeHtml(claim?.claim_amount || '')}" placeholder="e.g. 6500" />
        </div>
        <div class="field col-span-2">
          <label>Claim Status</label>
          <select name="status">
            ${['Pending', 'Under Review', 'Approved', 'Rejected'].map((st) => `<option value="${st}" ${(claim?.status || 'Pending') === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
        <div class="field col-span-2">
          <label>Damage / Accident Description <span class="req">*</span></label>
          <textarea name="reason" required placeholder="Briefly describe the incident and damaged parts…">${escapeHtml(claim?.reason || '')}</textarea>
        </div>
      </form>`,
      `<button class="btn btn-outline btn-sm" id="modalCancelBtn">Cancel</button>
       <button class="btn btn-accent btn-sm ripple" id="claimSaveBtn">${isEdit ? 'Update Claim' : 'Submit Claim'}</button>`
    );

    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    document.getElementById('claimSaveBtn').addEventListener('click', async () => {
      const form = document.getElementById('claimForm');
      if (!form.reportValidity()) return;
      const payload = Object.fromEntries(new FormData(form).entries());
      if (isEdit) payload.claim_id = claim.claim_id;
      try {
        await api.saveClaim(payload);
        await reloadData();
        closeModal();
        switchView(state.view);
        anim.toast(isEdit ? 'Claim updated!' : 'Claim registered successfully!');
      } catch (err) {
        anim.toast(err.message);
      }
    });
  }

  function openClaimDetail(claimId) {
    const raw = state.claims.find((c) => Number(c.claim_id) === Number(claimId));
    if (!raw) return;
    const c = enrichClaim(raw);
    const steps = ['Pending', 'Under Review', c.status === 'Rejected' ? 'Rejected' : 'Approved'];
    const curIdx = steps.indexOf(c.status);

    openModal(
      `Claim CLM-${String(c.claim_id).padStart(4, '0')}`,
      `Policy ${c.policy?.policy_no || '—'} • ${c.policy?.vehicle?.reg_no || '—'}`,
      `<div class="claim-stepper">
        ${steps.map((s, i) => `
          <div class="step-node ${i < curIdx ? 'done' : i === curIdx ? 'current' : ''}">
            <div class="step-circle">${i < curIdx ? '✓' : i + 1}</div>
            <small>${escapeHtml(s)}</small>
          </div>
        `).join('')}
      </div>
      <div class="detail-grid">
        <div class="detail-item"><small>Customer</small><strong>${escapeHtml(c.policy?.customer?.name || '—')}</strong></div>
        <div class="detail-item"><small>Bike Model</small><strong>${escapeHtml(c.policy?.vehicle?.model_name || '—')}</strong></div>
        <div class="detail-item"><small>Incident Date</small><strong>${formatDate(c.incident_date)}</strong></div>
        <div class="detail-item"><small>Claim Amount</small><strong>${formatINR(c.claim_amount)}</strong></div>
        <div class="detail-item" style="grid-column:1/-1;"><small>Reason / Damage Notes</small><strong>${escapeHtml(c.reason)}</strong></div>
      </div>`,
      `<button class="btn btn-primary btn-sm" id="clDetailClose">Close</button>`
    );
    document.getElementById('clDetailClose').addEventListener('click', closeModal);
  }

  function openReceiptModal(policyId) {
    const raw = getPolicy(policyId);
    if (!raw) return;
    const p = enrichPolicy(raw);
    const calc = calculatePremium(raw);

    const html = `
      <div class="receipt-sheet">
        <div class="receipt-banner">
          <div>
            <div style="font-weight:800;font-size:1.25rem;letter-spacing:-0.02em;">Ride<span style="color:#F59E0B;">Shield</span> Insurance</div>
            <div style="font-size:0.78rem;opacity:0.8;">Two-Wheeler Policy Certificate &amp; Payment Receipt</div>
          </div>
          <span class="accent-tag">${escapeHtml(p.status)}</span>
        </div>
        <div class="receipt-body">
          <div class="detail-grid">
            <div class="detail-item"><small>Policy Number</small><strong>${escapeHtml(p.policy_no)}</strong></div>
            <div class="detail-item"><small>Policy Type</small><strong>${escapeHtml(p.policy_type)}</strong></div>
            <div class="detail-item"><small>Policyholder</small><strong>${escapeHtml(p.customer?.name || '—')}</strong></div>
            <div class="detail-item"><small>Phone</small><strong>${escapeHtml(p.customer?.phone || '—')}</strong></div>
            <div class="detail-item"><small>Vehicle Model</small><strong>${escapeHtml(p.vehicle?.model_name || '—')}</strong></div>
            <div class="detail-item"><small>Registration No.</small><strong>${escapeHtml(p.vehicle?.reg_no || '—')}</strong></div>
            <div class="detail-item"><small>Valid From</small><strong>${formatDate(p.start_date)}</strong></div>
            <div class="detail-item"><small>Valid Until</small><strong>${formatDate(p.expiry_date)}</strong></div>
            <div class="detail-item"><small>Insured Declared Value</small><strong>${p.policy_type === 'Comprehensive' ? formatINR(p.idv) : 'N/A (Third-Party)'}</strong></div>
            <div class="detail-item"><small>NCB Discount</small><strong>${p.ncb_discount}%</strong></div>
          </div>

          <div class="calc-lines">
            <div class="calc-line light"><span>Base Third-Party Liability</span><span>${formatINR(calc.base_tp)}</span></div>
            ${p.policy_type === 'Comprehensive' ? `<div class="calc-line light"><span>Own Damage Premium</span><span>${formatINR(calc.own_damage)}</span></div>` : ''}
            ${calc.ncb_amount > 0 ? `<div class="calc-line light discount"><span>Less: NCB Discount (${calc.ncb_discount}%)</span><span>- ${formatINR(calc.ncb_amount)}</span></div>` : ''}
            <div class="calc-line light"><span>Selected Add-ons &amp; PA Cover</span><span>${formatINR(calc.addons)}</span></div>
            <div class="calc-line light"><span>GST (18%)</span><span>${formatINR(calc.gst)}</span></div>
          </div>

          <div class="receipt-total-row">
            <span>TOTAL PREMIUM PAID</span>
            <span style="font-size:1.25rem;color:#B45309;">${formatINR(p.premium)}</span>
          </div>

          <div class="receipt-sign-row">
            <span>Issued on ${formatDate(p.start_date)} &bull; Electronically Generated Receipt</span>
            <strong style="color:#0F2942;">Authorized Signatory</strong>
          </div>
        </div>
      </div>
    `;

    openModal(
      `Policy Receipt — ${p.policy_no}`,
      'Preview and print clean A4 policy certificate',
      html,
      `<button class="btn btn-outline btn-sm" id="rcptClose">Close</button>
       <button class="btn btn-primary btn-sm ripple" id="rcptPrint">${icons('print')}<span>Print Receipt</span></button>`,
      true
    );

    document.getElementById('rcptClose').addEventListener('click', closeModal);
    document.getElementById('rcptPrint').addEventListener('click', () => {
      document.getElementById('printArea').innerHTML = html;
      window.print();
    });
  }

  function openAboutModal() {
    openModal(
      'Project Synopsis & Team',
      'Two-Wheeler Insurance Management System (RideShield)',
      `<div class="detail-grid">
        <div class="detail-item"><small>Course &amp; Year</small><strong>BCA — Second Year</strong></div>
        <div class="detail-item"><small>Academic Year</small><strong>2026–2027</strong></div>
        <div class="detail-item" style="grid-column:1/-1;"><small>Submitted By</small><strong>1. Raviraj Gavade &nbsp;&bull;&nbsp; 2. Parth Patil &nbsp;&bull;&nbsp; 3. Gautam Redekar</strong></div>
        <div class="detail-item"><small>Design Palette</small><strong>2-Color: Deep Navy (#0F2942) &amp; Warm Amber (#D97706)</strong></div>
        <div class="detail-item"><small>Tech Stack</small><strong>HTML5, CSS3, JS, PHP, MySQL</strong></div>
        <div class="detail-item" style="grid-column:1/-1;"><small>Database Tables</small><strong>admin, customer, vehicle, policy, claim</strong></div>
      </div>
      <div style="margin-top:16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:var(--amber-50);border:1px solid var(--amber-200);padding:12px 14px;border-radius:10px;">
        <span style="font-size:0.84rem;color:var(--amber-800);"><strong>Demo Data:</strong> Reset sample records anytime in Local Demo Mode.</span>
        <button class="btn btn-amber-soft btn-xs ripple" id="resetDemoBtn">Reset Demo Data</button>
      </div>`,
      `<button class="btn btn-primary btn-sm" id="aboutClose">Done</button>`,
      true
    );
    document.getElementById('aboutClose').addEventListener('click', closeModal);
    document.getElementById('resetDemoBtn').addEventListener('click', async () => {
      if (api.getMode() === 'mysql') {
        anim.toast('Re-import database/schema.sql in phpMyAdmin to reset MySQL data.');
        return;
      }
      api.resetDemoData();
      await reloadData();
      closeModal();
      switchView(state.view);
      anim.toast('Demo sample data restored!');
    });
  }

  // Boot the application
  document.addEventListener('DOMContentLoaded', init);
})();
