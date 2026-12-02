/* ==========================================================================
   MAIN STREET — ORDERS CONTROLLER
   ==========================================================================
   Customer order history page. Requires authentication. Fetches orders for
   the current user, renders stats + table, and opens a detail modal.
   ========================================================================== */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  const money = (n) => Number(n || 0).toFixed(2);
  const shortId = (id) => (id || "").split("_").pop() || id;

  const statusLabel = (status) => (status || "pending").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const statusBadgeClass = (status) => {
    const map = {
      pending: "table-badge--pending",
      paid: "table-badge--paid",
      preparing: "table-badge--paid",
      ready_for_pickup: "table-badge--shipped",
      completed: "table-badge--delivered",
      cancelled: "table-badge--failed",
    };
    return `table-badge ${map[status] || "table-badge--pending"}`;
  };

  let currentUser = null;
  let orders = [];

  const toast = (opts) => {
    if (window.MainStreetToast) {
      window.MainStreetToast(opts);
      return;
    }
    console.log("toast:", opts.title, opts.message);
  };

  async function init() {
    await window.MainStreet.init();
    currentUser = window.MainStreet.user();

    const authBox = $("#auth-required");
    const content = $("#orders-content");

    if (!currentUser) {
      if (authBox) authBox.style.display = "";
      if (content) content.style.display = "none";
      setupSigninPrompt();
      return;
    }

    if (authBox) authBox.style.display = "none";
    if (content) content.style.display = "";

    setupNav();
    setupThemeToggle();
    setupSignout();
    setupRefresh();
    setupModal();
    await loadOrders();
  }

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
    const themes = ["light", "dark", "high-contrast", "brand-warm-bakery", "brand-village-pharmacy", "brand-rustic-hardware", "brand-fresh-market", "brand-civic-blue"];
    btn.addEventListener("click", () => {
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

  function setupSigninPrompt() {
    const btn = $("#signin-prompt");
    if (btn) btn.addEventListener("click", (e) => { e.preventDefault(); location.href = "account.html"; });
  }

  function setupRefresh() {
    const btn = $("#btn-refresh-orders");
    if (btn) btn.addEventListener("click", loadOrders);
  }

  function setupModal() {
    const overlay = $("#order-modal-overlay");
    const closeBtn = $("#modal-order-close");
    const closeFooter = $("#modal-order-close-footer");
    const closeModal = () => { overlay.classList.remove("open"); overlay.setAttribute("aria-hidden", "true"); };
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (closeFooter) closeFooter.addEventListener("click", closeModal);
    if (overlay) overlay.addEventListener("click", (e) => { if (e.target === overlay) closeModal(); });
  }

  async function loadOrders() {
    try {
      orders = await window.MainStreet.api.orders.list({ userId: currentUser.id });
      orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      renderStats();
      renderTable();
      renderPagination();
    } catch (err) {
      toast({ title: "Failed to load orders", message: err.message, type: "error" });
    }
  }

  function renderStats() {
    const container = $("#orders-stats");
    if (!container) return;
    const total = orders.length;
    const completed = orders.filter((o) => o.status === "completed").length;
    const pending = orders.filter((o) => o.status === "pending" || o.status === "paid").length;
    const revenue = orders.reduce((sum, o) => sum + (o.status === "completed" ? parseFloat(o.total) : 0), 0);

    container.innerHTML = `
      <div class="card card--stat">
        <div class="stat__label">Total Orders</div>
        <div class="stat__value">${total}</div>
        <div class="stat__delta stat__delta--neutral">all time</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Completed</div>
        <div class="stat__value">${completed}</div>
        <div class="stat__delta stat__delta--success">picked up</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Pending</div>
        <div class="stat__value">${pending}</div>
        <div class="stat__delta stat__delta--warning">awaiting pickup</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Spent</div>
        <div class="stat__value">$${money(revenue)}</div>
        <div class="stat__delta stat__delta--neutral">0% platform fee</div>
      </div>
    `;
  }

  function renderTable() {
    const body = $("#orders-body");
    if (!body) return;
    if (!orders.length) {
      body.innerHTML = `<tr><td colspan="7" class="text-neutral-500 text-center py-8">No orders yet. Start shopping on Main Street!</td></tr>`;
      return;
    }
    body.innerHTML = orders.map((o) => {
      const shopName = (o.shops && o.shops[0]) ? o.shops[0].shopId : "—";
      return `
        <tr>
          <td class="font-mono text-sm">#${shortId(o.id)}</td>
          <td>${escapeHtml(shopName)}</td>
          <td class="font-mono text-sm text-neutral-500">${new Date(o.createdAt).toLocaleDateString()}</td>
          <td class="text-sm text-neutral-600">${o.totalItems} item${o.totalItems !== 1 ? "s" : ""}</td>
          <td class="text-right font-semibold">$${money(o.total)}</td>
          <td>${statusBadgeLabel(o.status)}</td>
          <td><button class="btn btn--icon btn--sm" onclick="window.ordersViewDetail('${escapeHtml(o.id)}')" title="View details"><svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg></button></td>
        </tr>
      `;
    }).join("");
  }

  function statusBadgeLabel(status) {
    const map = {
      pending: ["Pending", "table-badge--pending"],
      paid: ["Paid", "table-badge--paid"],
      preparing: ["Preparing", "table-badge--paid"],
      ready_for_pickup: ["Ready", "table-badge--shipped"],
      completed: ["Completed", "table-badge--delivered"],
      cancelled: ["Cancelled", "table-badge--failed"],
    };
    const [label, cls] = map[status] || [statusLabel(status), "table-badge--pending"];
    return `<span class="table-badge ${cls}">${label}</span>`;
  }

  function renderPagination() {
    const container = $("#orders-pagination");
    if (!container) return;
    container.innerHTML = `
      <a href="#" class="pagination-ellipsis">&lt;</a>
      <a href="#" class="active">1</a>
      <a href="#">2</a>
      <a href="#">&gt;</a>
    `;
  }

  window.ordersViewDetail = async (id) => {
    try {
      const order = await window.MainStreet.api.orders.getById(id);
      const body = $("#modal-order-body");
      const title = $("#modal-order-title");
      title.textContent = `Order #${shortId(order.id)}`;

      const itemsHtml = order.shops.flatMap((sg) => sg.items.map((i) => `
        <tr>
          <td class="text-neutral-500">${escapeHtml(i.name)}</td>
          <td class="text-neutral-500 text-center">${i.quantity}</td>
          <td class="text-right text-neutral-600">$${money(i.lineTotal)}</td>
        </tr>
      `)).join("");

      const pickup = order.pickupDetails || {};

      body.innerHTML = `
        <div class="grid grid-cols-1 gap-6">
          <div class="bg-neutral-50 rounded-xl p-5">
            <div class="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Order summary</div>
            <table class="table w-full" style="margin:0;">
              <tbody>
                <tr><td class="text-sm text-neutral-600">Subtotal</td><td class="text-sm text-right font-semibold">$${money(order.subtotal)}</td></tr>
                <tr><td class="text-sm text-neutral-600">Platform fee</td><td class="text-sm text-right text-success-600 font-semibold">$${money(order.platformFee)}</td></tr>
                <tr><td class="text-sm font-semibold text-neutral-800">Total</td><td class="text-sm text-right font-bold">$${money(order.total)}</td></tr>
                <tr><td class="text-sm text-neutral-500">Payment</td><td class="text-sm text-right">${order.paymentStatus === "paid" ? '<span class="table-badge table-badge--paid text-xs">Paid</span>' : '<span class="table-badge table-badge--pending text-xs">Unpaid</span>'}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="bg-neutral-50 rounded-xl p-5">
            <div class="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Items</div>
            <table class="table w-full" style="margin:0;">
              <thead><tr><th class="text-xs text-neutral-500">Item</th><th class="text-xs text-neutral-500 text-center">Qty</th><th class="text-xs text-neutral-500 text-right">Line total</th></tr></thead>
              <tbody>${itemsHtml}</tbody>
            </table>
          </div>
          <div class="bg-neutral-50 rounded-xl p-5">
            <div class="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Pickup</div>
            <p class="text-sm text-neutral-700 mb-1">${escapeHtml(pickup.shopId || "—")}</p>
            <p class="text-sm text-neutral-700 mb-1">${escapeHtml(pickup.pickupTime || "As soon as ready")}</p>
            <p class="text-sm text-neutral-600">${escapeHtml(pickup.instructions || "No special instructions")}</p>
          </div>
        </div>
      `;

      const overlay = $("#order-modal-overlay");
      overlay.classList.add("open");
      overlay.setAttribute("aria-hidden", "false");
    } catch (err) {
      toast({ title: "Failed to load order", message: err.message, type: "error" });
    }
  };

  const escapeHtml = (text) => {
    const d = document.createElement("div");
    d.textContent = text;
    return d.innerHTML;
  };

  init();
})();
