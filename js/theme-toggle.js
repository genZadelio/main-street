/* ==========================================================================
   MAIN STREET — THEME TOGGLE
   ==========================================================================
   Swaps the <html data-theme="..."> attribute between light, dark,
   high-contrast, and 5 brand themes (warm-bakery, village-pharmacy,
   rustic-hardware, fresh-market, civic-blue). Persists choice in
   localStorage, respects prefers-color-scheme, and updates button states.
   ========================================================================== */

(function () {
  "use strict";

  const THEMES = [
    "light",
    "dark",
    "high-contrast",
    "brand-warm-bakery",
    "brand-village-pharmacy",
    "brand-rustic-hardware",
    "brand-fresh-market",
    "brand-civic-blue",
  ];

  const STORAGE_KEY = "mainstreet-theme";
  const html = document.documentElement;
  const toggleBtn = document.getElementById("theme-toggle");

  // Map label -> theme for settings page buttons
  const themeButtons = document.querySelectorAll('[data-theme]');

  function getStoredTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function setStoredTheme(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      // ignore quota errors
    }
  }

  function getSystemTheme() {
    if (!window.matchMedia) return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function resolveTheme() {
    const stored = getStoredTheme();
    if (stored && THEMES.includes(stored)) return stored;
    return getSystemTheme();
  }

  function applyTheme(theme) {
    if (!THEMES.includes(theme)) theme = "light";
    html.setAttribute("data-theme", theme);
    setStoredTheme(theme);

    // Update main toggle aria-pressed / icon
    if (toggleBtn) {
      const isDark = theme === "dark" || theme === "high-contrast";
      toggleBtn.setAttribute("aria-pressed", String(isDark));
      toggleBtn.setAttribute("title", "Switch theme (" + theme + ")");
    }

    // Highlight selected brand/system button on settings page
    themeButtons.forEach(function (btn) {
      const btnTheme = btn.getAttribute("data-theme");
      if (btnTheme === theme) {
        btn.setAttribute("aria-pressed", "true");
        btn.classList.add("ring-2", "ring-offset-2");
        btn.classList.remove("border-neutral-300");
      } else {
        btn.setAttribute("aria-pressed", "false");
        btn.classList.remove("ring-2", "ring-offset-2");
        btn.classList.add("border-neutral-300");
      }
    });
  }

  function init() {
    applyTheme(resolveTheme());

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        const current = html.getAttribute("data-theme") || "light";
        const idx = THEMES.indexOf(current);
        const next = THEMES[(idx + 1) % THEMES.length];
        applyTheme(next);
      });
    }

    themeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const theme = btn.getAttribute("data-theme");
        applyTheme(theme);
      });
    });

    // Re-resolve if system preference changes (only when no stored choice)
    if (window.matchMedia && !getStoredTheme()) {
      window
        .matchMedia("(prefers-color-scheme: dark)")
        .addEventListener("change", function () {
          applyTheme(getSystemTheme());
        });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
