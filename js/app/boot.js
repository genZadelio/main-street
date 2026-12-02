/* ==========================================================================
   MAIN STREET — APP BOOT (ES module entry)
   ==========================================================================
   Each page includes this as <script type="module">. It initializes the
   IndexedDB backend, restores the session, and exposes window.MainStreet
   with the full backend API so page controllers can call it directly.
   ========================================================================== */

import { initApp, MainStreet } from "./init.js";

// Run boot
(async () => {
  try {
    await initApp();
    // Expose globally for inline handlers and legacy controllers
    window.MainStreet = MainStreet;
    window.dispatchEvent(new CustomEvent("ms:ready", { detail: MainStreet }));
  } catch (err) {
    console.error("Main Street boot failed:", err);
    const el = document.createElement("div");
    el.className = "alert alert--error";
    el.innerHTML = `<strong>Backend init failed:</strong> ${err.message}`;
    document.body.insertBefore(el, document.body.firstChild);
  }
})();
