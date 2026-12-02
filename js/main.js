/* ==========================================================================
   MAIN STREET — MAIN APPLICATION JAVASCRIPT
   ==========================================================================
   Off-canvas drawer, accordions, reveal-on-scroll, cart counter, toast
   notifications, skip-link focus, and form submission toasts.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* 01. OFF-CANVAS DRAWER                                              */
  /* ------------------------------------------------------------------ */
  const overlay = document.getElementById("drawer-overlay");
  const drawer = document.getElementById("main-drawer");
  const openBtn = document.getElementById("mobile-menu-toggle");
  const closeBtn = document.getElementById("drawer-close");

  function openDrawer() {
    if (!drawer || !overlay) return;
    drawer.classList.add("open");
    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    if (openBtn) openBtn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    drawer.focus();
  }

  function closeDrawer() {
    if (!drawer || !overlay) return;
    drawer.classList.remove("open");
    overlay.classList.remove("open");
    overlay.setAttribute("aria-hidden", "true");
    if (openBtn) openBtn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    if (openBtn) openBtn.focus();
  }

  if (openBtn) openBtn.addEventListener("click", openDrawer);
  if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
  if (overlay) overlay.addEventListener("click", closeDrawer);

  // Escape closes drawer
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && drawer && drawer.classList.contains("open")) {
      closeDrawer();
    }
  });

  /* ------------------------------------------------------------------ */
  /* 02. CART COUNTER (demo persistence)                                */
  /* ------------------------------------------------------------------ */
  const cartBadge = document.getElementById("cart-count");
  function setCartCount(n) {
    if (!cartBadge) return;
    cartBadge.textContent = n;
    cartBadge.style.display = n > 0 ? "block" : "block";
  }
  (function initCart() {
    try {
      const stored = localStorage.getItem("mainstreet-cart");
      const count = stored ? parseInt(stored, 10) || 0 : 0;
      setCartCount(count);
    } catch (e) {
      /* ignore */
    }
  })();

  /* ------------------------------------------------------------------ */
  /* 03. ACCORDIONS                                                     */
  /* ------------------------------------------------------------------ */
  const triggers = document.querySelectorAll(".accordion__trigger");
  triggers.forEach(function (trigger) {
    trigger.addEventListener("click", function () {
      const expanded = trigger.getAttribute("aria-expanded") === "true";
      const targetId = trigger.getAttribute("aria-controls");
      const content = document.getElementById(targetId);
      const icon = trigger.querySelector("svg");

      trigger.setAttribute("aria-expanded", String(!expanded));
      if (content) {
        content.classList.toggle("open", !expanded);
      }
      if (icon) {
        icon.style.transform = expanded
          ? "rotate(0deg)"
          : "rotate(180deg)";
        icon.style.transition = "transform 0.25s ease";
      }
    });
  });

  /* ------------------------------------------------------------------ */
  /* 04. REVEAL-ON-SCROLL (IntersectionObserver)                        */
  /* ------------------------------------------------------------------ */
  const revealTargets = document.querySelectorAll(".reveal, .reveal-stagger");
  if ("IntersectionObserver" in window && revealTargets.length) {
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -60px 0px" }
    );
    revealTargets.forEach(function (el) {
      observer.observe(el);
    });
  } else {
    // Fallback: show everything immediately
    revealTargets.forEach(function (el) {
      el.classList.add("revealed");
    });
  }

  /* ------------------------------------------------------------------ */
  /* 05. TOAST NOTIFICATIONS                                            */
  /* ------------------------------------------------------------------ */
  function toast({ title, message, type = "info", duration = 4000 }) {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      document.body.appendChild(container);
    }

    const el = document.createElement("div");
    el.className = "toast toast--" + type;
    el.setAttribute("role", "alert");
    el.setAttribute("aria-live", "polite");

    const icons = {
      success: '<path d="M22 11.08V12a10 10 0 11-5.93-9.126" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="22 4 12 14.01 9 11.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      error: '<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15 9-6 6M9 9l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      warning: '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="9" x2="12" y2="13" fill="none" stroke="currentColor" stroke-width="2"/><line x1="12" y1="17" x2="12.01" y2="17" fill="none" stroke="currentColor" stroke-width="2"/>',
      info: '<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 16v-4M12 8h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    };

    el.innerHTML =
      '<div class="toast__icon"><svg class="w-5 h-5" viewBox="0 0 24 24">' +
      (icons[type] || icons.info) +
      '</svg></div>' +
      '<div class="toast__message"><div class="font-semibold text-sm">' +
      (title || "") +
      '</div><div class="text-xs opacity-90">' +
      (message || "") +
      "</div></div>" +
      '<button class="toast__close" aria-label="Dismiss"><svg class="w-4 h-4" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';

    container.appendChild(el);

    // Animate in
    requestAnimationFrame(function () {
      el.classList.add("toast-enter");
    });

    const dismiss = function () {
      el.classList.add("toast-exit");
      el.addEventListener(
        "animationend",
        function () {
          el.remove();
          if (container.children.length === 0) container.remove();
        },
        { once: true }
      );
    };

    const closeBtnEl = el.querySelector(".toast__close");
    closeBtnEl.addEventListener("click", dismiss);

    setTimeout(dismiss, duration);
  }

  window.MainStreetToast = toast;

  /* ------------------------------------------------------------------ */
  /* 06. SKIP LINK FOCUS POLYFILL (safari)                              */
  /* ------------------------------------------------------------------ */
  const skipLink = document.querySelector(".skip-link");
  if (skipLink) {
    skipLink.addEventListener("click", function (e) {
      const target = document.getElementById(this.getAttribute("href").slice(1));
      if (target) {
        e.preventDefault();
        target.setAttribute("tabindex", "-1");
        target.focus();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* 07. GLOBAL FORM SUBMIT -> TOAST                                    */
  /* ------------------------------------------------------------------ */
  document.addEventListener("submit", function (e) {
    const form = e.target;
    if (form.id === "checkout-form" || form.id === "add-to-cart-form") {
      // handled by forms.js; do not double-toast
      return;
    }
    if (form.dataset.noToast) return;
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const original = btn ? btn.innerHTML : "";
    if (btn) {
      btn.innerHTML = '<span class="spinner spinner-sm"></span> Processing&hellip;';
      btn.disabled = true;
    }
    setTimeout(function () {
      if (btn) {
        btn.innerHTML = original;
        btn.disabled = false;
      }
      toast({
        title: "Received",
        message: "Thanks &mdash; we&rsquo;ve got your submission.",
        type: "success",
      });
    }, 1200);
  });
})();
