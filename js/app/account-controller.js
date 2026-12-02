/* ==========================================================================
   MAIN STREET — ACCOUNT CONTROLLER
   ==========================================================================
   Account settings: profile, appearance themes, shop ownership, danger zone.
   ========================================================================== */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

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
  let selectedTheme = null;

  async function init() {
    await window.MainStreet.init();
    currentUser = window.MainStreet.user();

    const authBox = $("#auth-required");
    const content = $("#account-content");

    if (!currentUser) {
      if (authBox) authBox.style.display = "";
      if (content) content.style.display = "none";
      setupSigninPrompt();
      setupNav();
      setupThemeToggle();
      return;
    }

    if (authBox) authBox.style.display = "none";
    if (content) content.style.display = "";

    setupNav();
    setupThemeToggle();
    await loadAccount();
    setupProfileEdit();
    setupShopActions();
    setupDangerZone();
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

    // Theme tiles on settings page
    $$('[data-theme]').forEach((tile) => {
      tile.addEventListener("click", () => {
        const theme = tile.getAttribute("data-theme");
        document.documentElement.setAttribute("data-theme", theme);
        selectedTheme = theme;
        highlightThemeTile(theme);
        toast({ title: "Theme preview", message: `Switched to ${theme}.`, type: "info", duration: 1500 });
      });
    });
    highlightThemeTile(document.documentElement.getAttribute("data-theme") || "light");
  }

  function highlightThemeTile(theme) {
    $$('[data-theme]').forEach((t) => {
      const active = t.getAttribute("data-theme") === theme;
      t.classList.toggle("ring-2", active);
      t.classList.toggle("ring-offset-2", active);
      t.classList.toggle("border-neutral-300", !active);
    });
  }

  async function loadAccount() {
    try {
      const user = await window.MainStreet.api.users.getById(currentUser.id);
      currentUser = user;
      window.MainStreet.setSession(window.MainStreet.session().token, user);

      $("#account-name").textContent = escapeHtml(user.name || "—");
      $("#account-email").textContent = escapeHtml(user.email || "—");
      $("#account-role").textContent = (user.role || "customer").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      if ($("#account-avatar")) $("#account-avatar").src = user.avatar || "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=120&q=80";

      // Shop ownership
      const shops = await window.MainStreet.api.shops.list({ ownerId: user.id });
      const shopStatus = $("#account-shop-status");
      const shopActions = $("#account-shop-actions");
      if (shops && shops.length > 0) {
        const s = shops[0];
        shopStatus.innerHTML = `<div class="flex items-center gap-3"><span class="table-badge table-badge--paid text-xs">Active shop</span><div><div class="font-semibold text-sm">${escapeHtml(s.name)}</div><div class="text-xs text-neutral-500">${escapeHtml(s.category)} &bull; ${escapeHtml(s.slug)}</div></div></div>`;
        if (shopActions) shopActions.style.display = "";
      } else {
        shopStatus.innerHTML = `<p class="text-neutral-500">You don&rsquo;t own a shop yet. Register one below to sell on Main Street.</p>`;
        if (shopActions) shopActions.style.display = "";
      }
    } catch (err) {
      toast({ title: "Failed to load account", message: err.message, type: "error" });
    }
  }

  function setupSigninPrompt() {
    const btn = $("#signin-prompt-account");
    if (btn) btn.addEventListener("click", (e) => { e.preventDefault(); location.href = "account.html"; });
  }

  function setupProfileEdit() {
    const modal = $("#edit-profile-modal");
    const openBtn = $("#btn-edit-profile");
    const closeBtn = $("#edit-profile-close");
    const cancelBtn = $("#edit-profile-cancel");
    const form = $("#edit-profile-form");

    const openModal = () => {
      $("#edit-name").value = currentUser.name || "";
      $("#edit-email").value = currentUser.email || "";
      $("#edit-avatar").value = currentUser.avatar || "";
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
    };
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
        btn.innerHTML = `<span class="spinner spinner-sm"></span> Saving&hellip;`;
        try {
          await window.MainStreet.api.users.update(currentUser.id, {
            name: $("#edit-name").value.trim(),
            email: $("#edit-email").value.trim(),
            avatar: $("#edit-avatar").value.trim() || null,
          }, currentUser.id);
          await loadAccount();
          closeModal();
          toast({ title: "Profile saved", message: "Your changes are live.", type: "success" });
        } catch (err) {
          toast({ title: "Save failed", message: err.message, type: "error" });
        } finally {
          btn.disabled = false;
          btn.innerHTML = original;
        }
      });
    }
  }

  function setupShopActions() {
    const btnCreate = $("#btn-create-shop");
    const modal = $("#create-shop-modal");
    const closeBtn = $("#create-shop-close");
    const cancelBtn = $("#create-shop-cancel");
    const form = $("#create-shop-form");

    const openModal = () => {
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
    };
    const closeModal = () => { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); };

    if (btnCreate) btnCreate.addEventListener("click", openModal);
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
    if (modal) modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });

    // Theme tile selection inside create-shop modal
    $$('#create-shop-modal [data-theme]').forEach((t) => {
      t.addEventListener("click", () => {
        selectedTheme = t.getAttribute("data-theme");
        $("#new-shop-theme").value = selectedTheme;
        $$('#create-shop-modal [data-theme]').forEach((x) => {
          const active = x.getAttribute("data-theme") === selectedTheme;
          x.classList.toggle("ring-2", active);
          x.classList.toggle("ring-offset-2", active);
          x.classList.toggle("border-neutral-300", !active);
        });
      });
    });

    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        const original = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner spinner-sm"></span> Opening shop&hellip;`;
        try {
          await window.MainStreet.api.shops.create({
            ownerId: currentUser.id,
            name: $("#new-shop-name").value.trim(),
            category: $("#new-shop-category").value,
            brandTheme: selectedTheme || "brand-warm-bakery",
          }, currentUser.id);
          closeModal();
          toast({ title: "Shop opened!", message: "Your storefront is live on Main Street.", type: "success" });
          setTimeout(() => location.reload(), 800);
        } catch (err) {
          toast({ title: "Failed to open shop", message: err.message, type: "error" });
        } finally {
          btn.disabled = false;
          btn.innerHTML = original;
        }
      });
    }
  }

  function setupDangerZone() {
    const btn = $("#btn-delete-account");
    if (btn) btn.addEventListener("click", async () => {
      if (!confirm("This permanently deletes your account and all data. Continue?")) return;
      try {
        await window.MainStreet.api.auth.logout(window.MainStreet.session().token);
        window.MainStreet.clearSession();
        toast({ title: "Account deleted", message: "Your data has been removed.", type: "success" });
        location.href = "../index.html";
      } catch (err) {
        toast({ title: "Delete failed", message: err.message, type: "error" });
      }
    });
  }

  init();
})();
