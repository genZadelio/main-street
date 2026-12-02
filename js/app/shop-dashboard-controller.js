/* ==========================================================================
   MAIN STREET — SHOP DASHBOARD CONTROLLER
   ==========================================================================
   Shop owner dashboard: stats, recent orders, inventory alerts, add product.
   ========================================================================== */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  const money = (n) => Number(n || 0).toFixed(2);
  const shortId = (id) => (id || "").split("_").pop() || id;
  const escapeHtml = (text) => { const d = document.createElement("div"); d.textContent = text; return d.innerHTML; };

  const toast = (opts) => {
    if (window.MainStreetToast) {
      window.MainStreetToast(opts);
      return;
    }
    console.log("toast:", opts.title, opts.message);
  };

  let currentUser = null;
  let currentShop = null;

  async function init() {
    await window.MainStreet.init();
    currentUser = window.MainStreet.user();

    const notOwner = $("#shop-not-owner");
    const content = $("#shop-dashboard-content");

    if (!currentUser) {
      if (notOwner) notOwner.style.display = "";
      if (content) content.style.display = "none";
      setupNav();
      setupThemeToggle();
      return;
    }

    // Find shop owned by this user
    try {
      const shops = await window.MainStreet.api.shops.list({ ownerId: currentUser.id });
      if (!shops || shops.length === 0) {
        if (notOwner) notOwner.style.display = "";
        if (content) content.style.display = "none";
        setupNav();
        setupThemeToggle();
        return;
      }
      currentShop = shops[0];

      if (notOwner) notOwner.style.display = "none";
      if (content) content.style.display = "";

      setupNav();
      setupThemeToggle();
      await loadDashboard();
      setupAddProduct();
      setupViewShopBtn();
    } catch (err) {
      toast({ title: "Failed to load shop", message: err.message, type: "error" });
    }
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

  async function loadDashboard() {
    try {
      const [orders, products] = await Promise.all([
        window.MainStreet.api.orders.list(),
        window.MainStreet.api.products.list({ shopId: currentShop.id }),
      ]);

      // Filter orders for this shop
      const shopOrders = orders.filter((o) =>
        o.shops && o.shops.some((sg) => sg.shopId === currentShop.id)
      );
      shopOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const revenue = shopOrders.reduce((sum, o) => o.status === "completed" || o.status === "paid" ? sum + parseFloat(o.total) : sum, 0);
      const pending = shopOrders.filter((o) => o.status === "pending" || o.status === "paid").length;
      const lowStock = products.filter((p) => p.inStock && p.stock <= 5).length;
      const outOfStock = products.filter((p) => !p.inStock).length;

      renderStats({ total: shopOrders.length, revenue, pending, products: products.length, lowStock, outOfStock });
      renderOrders(shopOrders.slice(0, 6));
      renderInventoryAlerts(products.filter((p) => p.stock <= 5 || !p.inStock));
    } catch (err) {
      toast({ title: "Failed to load dashboard", message: err.message, type: "error" });
    }
  }

  function renderStats(s) {
    const container = $("#shop-stats");
    if (!container) return;
    container.innerHTML = `
      <div class="card card--stat">
        <div class="stat__label">Total Orders</div>
        <div class="stat__value">${s.total}</div>
        <div class="stat__delta stat__delta--neutral">${s.products} products</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Revenue</div>
        <div class="stat__value">$${money(s.revenue)}</div>
        <div class="stat__delta stat__delta--neutral">100% to your shop</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Pending</div>
        <div class="stat__value">${s.pending}</div>
        <div class="stat__delta stat__delta--warning">awaiting pickup</div>
      </div>
      <div class="card card--stat">
        <div class="stat__label">Low Stock</div>
        <div class="stat__value">${s.lowStock}</div>
        <div class="stat__delta ${s.outOfStock > 0 ? 'stat__delta--down' : 'stat__delta--neutral'}">${s.outOfStock} out of stock</div>
      </div>
    `;
  }

  function renderOrders(list) {
    const body = $("#shop-orders-body");
    if (!body) return;
    if (!list.length) {
      body.innerHTML = `<tr><td colspan="5" class="text-neutral-500 text-center py-8">No orders yet.</td></tr>`;
      return;
    }
    body.innerHTML = list.map((o) => {
      const statusLabel = (o.status || "pending").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      const statusCls = {
        pending: "table-badge--pending",
        paid: "table-badge--paid",
        preparing: "table-badge--paid",
        ready_for_pickup: "table-badge--shipped",
        completed: "table-badge--delivered",
        cancelled: "table-badge--failed",
      }[o.status] || "table-badge--pending";
      return `
        <tr>
          <td class="font-mono text-sm">#${shortId(o.id)}</td>
          <td class="text-neutral-600">${escapeHtml(o.userId || "Guest")}</td>
          <td class="text-right font-semibold">$${money(o.total)}</td>
          <td><span class="table-badge ${statusCls}">${statusLabel}</span></td>
          <td class="text-right"><button class="btn btn--icon btn--sm" onclick="window.shopViewOrder('${escapeHtml(o.id)}')" title="View"><svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg></button></td>
        </tr>
      `;
    }).join("");
  }

  function renderInventoryAlerts(list) {
    const container = $("#shop-inventory-alerts");
    if (!container) return;
    if (!list.length) {
      container.innerHTML = `<p class="text-xs text-neutral-500 text-center py-4">All stocked up.</p>`;
      return;
    }
    container.innerHTML = list.map((p) => `
      <div class="flex items-center justify-between p-3 rounded-lg bg-neutral-50 border border-neutral-100">
        <div class="flex-1 min-w-0">
          <div class="text-sm font-semibold text-neutral-800 truncate">${escapeHtml(p.name)}</div>
          <div class="text-xs text-neutral-500">${p.stock} left &bull; ${escapeHtml(p.category)}</div>
        </div>
        <span class="table-badge ${p.stock === 0 ? 'table-badge--failed' : 'table-badge--warning'} text-xs">${p.stock === 0 ? "Out" : "Low"}</span>
      </div>
    `).join("");
  }

  function setupAddProduct() {
    const modal = $("#add-product-modal");
    const openBtn = $("#btn-add-product");
    const closeBtn = $("#add-product-close");
    const cancelBtn = $("#add-product-cancel");
    const form = $("#add-product-form");

    const openModal = () => { modal.classList.add("open"); modal.setAttribute("aria-hidden", "false"); };
    const closeModal = () => { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); };

    if (openBtn) openBtn.addEventListener("click", openModal);
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
    if (modal) modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });

    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        const original = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner spinner-sm"></span> Adding product&hellip;`;
        try {
          await window.MainStreet.api.products.create({
            shopId: currentShop.id,
            name: $("#new-product-name").value.trim(),
            category: $("#new-product-category").value,
            description: $("#new-product-desc").value.trim(),
            price: $("#new-product-price").value,
            stock: $("#new-product-stock").value,
            imageUrl: $("#new-product-image").value.trim() || null,
            tags: [],
          }, currentUser.id);
          closeModal();
          toast({ title: "Product added", message: "It&rsquo;s live on your storefront.", type: "success" });
          setTimeout(() => location.reload(), 800);
        } catch (err) {
          toast({ title: "Failed to add product", message: err.message, type: "error" });
        } finally {
          btn.disabled = false;
          btn.innerHTML = original;
        }
      });
    }
  }

  function setupViewShopBtn() {
    const btn = $("#btn-view-shop");
    if (btn && currentShop) {
      btn.href = `shop-detail.html`;
      btn.title = `View ${currentShop.name}`;
    }
  }

  window.shopViewOrder = async (id) => {
    try {
      const order = await window.MainStreet.api.orders.getById(id);
      const itemsHtml = order.shops.flatMap((sg) => sg.items.map((i) => `
        <tr>
          <td class="text-sm text-neutral-600">${escapeHtml(i.name)}</td>
          <td class="text-sm text-center">${i.quantity}</td>
          <td class="text-sm text-right">$${money(i.lineTotal)}</td>
        </tr>
      `)).join("");
      const body = document.createElement("div");
      body.innerHTML = `
        <div class="grid grid-cols-1 gap-4">
          <div class="bg-neutral-50 rounded-xl p-5">
            <div class="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Order</div>
            <table class="table w-full" style="margin:0;">
              <tbody>
                <tr><td class="text-sm text-neutral-600">Total</td><td class="text-sm text-right font-semibold">$${money(order.total)}</td></tr>
                <tr><td class="text-sm text-neutral-600">Platform fee</td><td class="text-sm text-right text-success-600 font-semibold">$${money(order.platformFee)}</td></tr>
                <tr><td class="text-sm text-neutral-600">Your payout</td><td class="text-sm text-right font-bold text-success-600">$${money(order.total)}</td></tr>
              </tbody>
            </table>
          </div>
          <table class="table w-full" style="margin:0;">
            <thead><tr><th class="text-xs text-neutral-500">Item</th><th class="text-xs text-neutral-500 text-center">Qty</th><th class="text-xs text-neutral-500 text-right">Line total</th></tr></thead>
            <tbody>${itemsHtml}</tbody>
          </table>
        </div>
      `;
      // Use a simple alert-style modal via toast if no modal available
      toast({ title: `Order #${shortId(order.id)}`, message: `${order.totalItems} items &bull; $${money(order.total)} &bull; ${order.status}`, type: "info", duration: 6000 });
    } catch (err) {
      toast({ title: "Failed to load order", message: err.message, type: "error" });
    }
  };

  init();
})();
