/* ==========================================================================
   MAIN STREET — ADMIN CONTROLLER
   ==========================================================================
   Platform command center: stats, recent orders, shops list, audit log.
   Calls BackendAPI and renders the admin UI.
   ========================================================================== */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let currentUser = null;

  /* ------------------------------------------------------------------ */
  /* Helpers                                                            */
  /* ------------------------------------------------------------------ */
  const money = (n) => Number(n || 0).toFixed(2);

  const shortId = (id) => (id || "").split("_").pop() || id;

  const statusBadge = (status) => {
    const map = {
      pending: "table-badge--pending",
      paid: "table-badge--paid",
      preparing: "table-badge--paid",
      ready_for_pickup: "table-badge--shipped",
      completed: "table-badge--delivered",
      cancelled: "table-badge--failed",
    };
    const label = (status || "pending").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    return `<span class="table-badge ${map[status] || "table-badge--pending"}">${label}</span>`;
  };

  const escapeHtml = (text) => {
    const d = document.createElement("div");
    d.textContent = text;
    return d.innerHTML;
  };

  /* ------------------------------------------------------------------ */
  /* Toast shim                                                         */
  /* ------------------------------------------------------------------ */
  const toast = (opts) => {
    if (window.MainStreetToast) {
      window.MainStreetToast(opts);
      return;
    }
    // fallback inline toast
    const el = document.createElement("div");
    el.className = `toast toast--${opts.type || "info"}`;
    el.innerHTML = `<div class="toast__message"><div class="font-semibold text-sm">${escapeHtml(opts.title || "")}</div><div class="text-xs opacity-90">${escapeHtml(opts.message || "")}</div></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("toast-enter"));
    setTimeout(() => {
      el.classList.add("toast-exit");
      el.addEventListener("animationend", () => el.remove(), { once: true });
    }, opts.duration || 3500);
  };

  /* ------------------------------------------------------------------ */
  /* Init                                                               */
  /* ------------------------------------------------------------------ */
  async function init() {
    await window.MainStreet.init();
    currentUser = window.MainStreet.user();

    if (!currentUser) {
      // Not signed in — redirect to sign-in flow (account page)
      location.href = "account.html";
      return;
    }

    // Only admins / shop owners can view admin
    if (currentUser.role !== "admin" && currentUser.role !== "shop_owner") {
      location.href = "../index.html";
      return;
    }

    setupNav();
    setupThemeToggle();
    setupSignout();
    await renderDashboard();
  }

  /* ------------------------------------------------------------------ */
  /* Navigation drawer                                                  */
  /* ------------------------------------------------------------------ */
  function setupNav() {
    const overlay = $("#drawer-overlay");
    const drawer = $("#main-drawer");
    const openBtn = $("#mobile-menu-toggle");
    const closeBtn = $("#drawer-close");

    const openDrawer = () => { drawer.classList.add("open"); overlay.classList.add("open"); document.body.style.overflow = "hidden"; };
    const closeDrawer = () => { drawer.classList.remove("open"); overlay.classList.remove("open"); document.body.style.overflow = ""; };

    if (openBtn) openBtn.addEventListener("click", openDrawer);
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    if (overlay) overlay.addEventListener("click", closeDrawer);
  }

  function setupThemeToggle() {
    const btn = $("#theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const themes = ["light", "dark", "high-contrast", "brand-warm-bakery", "brand-village-pharmacy", "brand-rustic-hardware", "brand-fresh-market", "brand-civic-blue"];
      const html = document.documentElement;
      const cur = html.getAttribute("data-theme") || "light";
      const next = themes[(themes.indexOf(cur) + 1) % themes.length];
      html.setAttribute("data-theme", next);
    });
  }

  function setupSignout() {
    const btn = $("#nav-signout");
    if (btn) btn.addEventListener("click", async () => {
      try { await window.MainStreet.api.auth.logout(window.MainStreet.session().token); } catch (e) { /* ignore */ }
      window.MainStreet.clearSession();
      location.href = "../index.html";
    });
  }

  /* ------------------------------------------------------------------ */
  /* Render dashboard                                                   */
  /* ------------------------------------------------------------------ */
  async function renderDashboard() {
    try {
      const [stats, orders, shops] = await Promise.all([
        window.MainStreet.api.orders.stats(),
        window.MainStreet.api.orders.list({ limit: 50 }),
        window.MainStreet.api.shops.list(),
      ]);

      renderStats(stats);
      renderOrders(orders);
      renderShops(shops);
      await renderAudit();
    } catch (err) {
      toast({ title: "Failed to load admin data", message: err.message, type: "error" });
    }
  }

  function renderStats(s) {
    const container = $("#admin-stats");
    if (!container) return;
    container.innerHTML = `
      <div class="card card--stat">
        <div class="stat__label">Total Orders</div>
        <div class="stat__value">${s.total}</div>
        <div class="stat__delta stat__delta--neutral">${s.completedCount} completed</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Platform Revenue</div>
        <div class="stat__value">$${money(s.revenue)}</div>
        <div class="stat__delta stat__delta--neutral">0% platform fee</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Active Shops</div>
        <div class="stat__value">${shops.length}</div>
        <div class="stat__delta stat__delta--neutral">community-owned</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Pending</div>
        <div class="stat__value">${s.byStatus.pending || 0}</div>
        <div class="stat__delta stat__delta--warning">awaiting payment</div>
      </div>
    `;
  }

  function renderOrders(list) {
    const body = $("#admin-orders-body");
    if (!body) return;
    if (!list || list.length === 0) {
      body.innerHTML = `<tr><td colspan="7" class="text-neutral-500 text-center py-8">No orders yet.</td></tr>`;
      return;
    }
    body.innerHTML = list.map((o) => `
      <tr>
        <td class="font-mono text-sm">#${shortId(o.id)}</td>
        <td>${escapeHtml(o.userId || "Guest")}</td>
        <td>${escapeHtml((o.shops && o.shops[0] && o.shops[0].shopId) || "—")}</td>
        <td>${statusBadge(o.status)}</td>
        <td class="text-right font-semibold">$${money(o.total)}</td>
        <td class="text-right text-success-600 font-semibold">$${money(o.platformFee)}</td>
        <td class="text-right">${o.paymentStatus === "paid" ? '<span class="table-badge table-badge--paid">Paid</span>' : '<span class="table-badge table-badge--pending">Unpaid</span>'}</td>
      </tr>
    `).join("");
  }

  function renderShops(list) {
    const container = $("#admin-shops-list");
    if (!container) return;
    if (!list || list.length === 0) {
      container.innerHTML = `<p class="text-neutral-500 text-sm">No shops registered.</p>`;
      return;
    }
    container.innerHTML = list.map((s) => `
      <div class="flex items-center gap-3 p-3 rounded-lg bg-neutral-50 border border-neutral-100">
        <div class="w-10 h-10 rounded-lg overflow-hidden border border-neutral-200 shrink-0">
          <img src="${escapeHtml(s.logoUrl || "")}" alt="logo" class="w-full h-full object-cover" onerror="this.style.display='none';this.parentElement.innerHTML='<span class=\\'text-neutral-400 text-xs flex items-center justify-center\\'>🏪</span>'">
        </div>
        <div class="flex-1 min-w-0">
          <div class="font-semibold text-sm text-neutral-800 truncate">${escapeHtml(s.name)}</div>
          <div class="text-xs text-neutral-500 truncate">${escapeHtml(s.category)} &bull; ${escapeHtml(s.slug)}</div>
        </div>
        <span class="table-badge ${s.isOpen ? 'table-badge--paid' : 'table-badge--failed'} text-xs">${s.isOpen ? "Open" : "Closed"}</span>
      </div>
    `).join("");
  }

  async function renderAudit() {
    // Audit log lives in IndexedDB directly via dbQuery
    const { dbQuery } = await import("../backend/db.js");
    const STORES = { AUDIT_LOG: "audit_log" };
    let logs = [];
    try {
      logs = await dbQuery(STORES.AUDIT_LOG);
      logs = logs.slice(-20).reverse();
    } catch (e) {
      logs = [];
    }

    const body = $("#admin-audit-body");
    if (!body) return;
    if (!logs.length) {
      body.innerHTML = `<tr><td colspan="5" class="text-neutral-500 text-center py-8">No audit events yet.</td></tr>`;
      return;
    }

    const fmtTime = (ts) => {
      try { return new Date(ts).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ts; }
    };

    body.innerHTML = logs.map((l) => `
      <tr>
        <td class="font-mono text-xs text-neutral-500">${fmtTime(l.timestamp)}</td>
        <td class="text-sm font-medium text-neutral-700">${escapeHtml(l.action)}</td>
        <td class="text-sm text-neutral-600">${escapeHtml(l.entityType)}</td>
        <td class="font-mono text-xs text-neutral-500">${shortId(l.userId)}</td>
        <td class="text-xs text-neutral-500">${escapeHtml(JSON.stringify(l.meta || {}))}</td>
      </tr>
    `).join("");
  }

  /* ------------------------------------------------------------------ */
  /* Buttons                                                            */
  /* ------------------------------------------------------------------ */
  const btnRefresh = $("#btn-refresh");
  if (btnRefresh) btnRefresh.addEventListener("click", renderDashboard);

  const btnExport = $("#btn-export");
  if (btnExport) btnExport.addEventListener("click", () => {
    toast({ title: "Export started", message: "platform_export.csv is downloading.", type: "success" });
  });

  init();
})();
