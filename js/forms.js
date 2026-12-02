/* ==========================================================================
   MAIN STREET — FORMS
   ==========================================================================
   Quantity stepper, add-to-cart loading state, multi-step onboarding
   navigation, and checkout inline validation.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* 01. QUANTITY STEPPER (product detail / cart)                       */
  /* ------------------------------------------------------------------ */
  document.addEventListener("click", function (e) {
    const dec = e.target.closest('[aria-label="Decrease quantity"]');
    const inc = e.target.closest('[aria-label="Increase quantity"]');
    if (!dec && !inc) return;

    const group = dec ? dec.parentElement : inc.parentElement;
    const input = group.querySelector("input[type=number]");
    if (!input) return;

    e.preventDefault();
    let val = parseInt(input.value, 10) || 1;
    const min = parseInt(input.min, 10) || 1;
    const max = parseInt(input.max, 10) || 12;

    if (dec) val = Math.max(min, val - 1);
    if (inc) val = Math.min(max, val + 1);

    input.value = val;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

  /* ------------------------------------------------------------------ */
  /* 02. ADD TO CART (demo: loading state + toast + cart count)         */
  /* ------------------------------------------------------------------ */
  const addToCartForm = document.getElementById("add-to-cart-form");
  const addToCartBtn = document.getElementById("add-to-cart-btn");
  if (addToCartForm && addToCartBtn) {
    addToCartForm.addEventListener("submit", function (e) {
      e.preventDefault();
      const btn = addToCartBtn;
      const original = btn.innerHTML;
      const qtyInput = document.getElementById("qty");
      const qty = parseInt(qtyInput ? qtyInput.value : "1", 10) || 1;

      // Loading micro-interaction
      btn.disabled = true;
      btn.innerHTML =
        '<span class="spinner spinner-sm"></span> Adding&hellip;';
      btn.classList.add("btn--loading");

      setTimeout(function () {
        // Update cart
        try {
          const stored = localStorage.getItem("mainstreet-cart");
          const current = stored ? parseInt(stored, 10) || 0 : 0;
          const next = current + qty;
          localStorage.setItem("mainstreet-cart", String(next));
          const badge = document.getElementById("cart-count");
          if (badge) badge.textContent = next;
        } catch (e) {
          /* ignore */
        }

        // Reset button
        btn.disabled = false;
        btn.innerHTML = original;
        btn.classList.remove("btn--loading");
        btn.classList.add("btn--pressed");
        setTimeout(function () {
          btn.classList.remove("btn--pressed");
        }, 400);

        // Toast
        if (window.MainStreetToast) {
          window.MainStreetToast({
            title: "Added to order",
            message: qty + " item(s) added. Same-day pickup available.",
            type: "success",
            duration: 3500,
          });
        }
      }, 900);
    });
  }

  /* ------------------------------------------------------------------ */
  /* 03. ONBOARDING STEPPER                                             */
  /* ------------------------------------------------------------------ */
  const onboardForm = document.getElementById("onboarding-form");
  const onboardNext = document.getElementById("onboard-next");
  const onboardPrev = document.getElementById("onboard-prev");
  const onboardStep = document.getElementById("onboard-step");

  if (onboardForm && onboardNext) {
    const fieldsets = Array.from(onboardForm.querySelectorAll("fieldset"));
    let current = 0;

    function showStep(index) {
      fieldsets.forEach(function (fs, i) {
        fs.style.display = i === index ? "" : "none";
      });
      onboardStep.textContent = index + 1;
      onboardPrev.disabled = index === 0;
      onboardNext.textContent =
        index === fieldsets.length - 1 ? "Finish" : "Next &#8594;";
      if (index === fieldsets.length - 1) {
        onboardNext.classList.add("btn--primary");
      } else {
        onboardNext.classList.add("btn--primary");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    onboardNext.addEventListener("click", function () {
      const fs = fieldsets[current];
      // Simple required-field validation for current step
      const required = fs.querySelectorAll("[required]");
      let valid = true;
      required.forEach(function (field) {
        if (!field.value.trim()) {
          field.closest(".form-field").classList.add("form-field--invalid");
          valid = false;
        } else {
          field.closest(".form-field").classList.remove("form-field--invalid");
        }
      });
      if (!valid) return;

      if (current < fieldsets.length - 1) {
        current++;
        showStep(current);
      } else {
        // Finish
        onboardNext.disabled = true;
        onboardNext.innerHTML =
          '<span class="spinner spinner-sm"></span> Going live&hellip;';
        setTimeout(function () {
          showStep(fieldsets.length - 1);
          if (window.MainStreetToast) {
            window.MainStreetToast({
              title: "Shop is live",
              message: "Welcome to Main Street. Your storefront is open.",
              type: "success",
            });
          }
        }, 800);
      }
    });

    onboardPrev.addEventListener("click", function () {
      if (current > 0) {
        current--;
        showStep(current);
      }
    });

    showStep(0);
  }

  /* ------------------------------------------------------------------ */
  /* 04. CHECKOUT INLINE VALIDATION                                     */
  /* ------------------------------------------------------------------ */
  const checkoutForm = document.getElementById("checkout-form");
  if (checkoutForm) {
    const fields = checkoutForm.querySelectorAll("[required]");
    fields.forEach(function (field) {
      field.addEventListener("blur", function () {
        if (!field.value.trim()) {
          field.closest(".form-field").classList.add("form-field--invalid");
        } else {
          field.closest(".form-field").classList.remove("form-field--invalid");
        }
      });
      field.addEventListener("input", function () {
        if (field.value.trim()) {
          field.closest(".form-field").classList.remove("form-field--invalid");
        }
      });
    });

    checkoutForm.addEventListener("submit", function (e) {
      e.preventDefault();
      let valid = true;
      fields.forEach(function (field) {
        if (!field.value.trim()) {
          field.closest(".form-field").classList.add("form-field--invalid");
          valid = false;
        }
      });
      if (!valid) {
        if (window.MainStreetToast) {
          window.MainStreetToast({
            title: "Please complete the form",
            message: "Highlighted fields are required.",
            type: "error",
          });
        }
        return;
      }

      const btn = checkoutForm.querySelector('button[type="submit"]');
      const original = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML =
        '<span class="spinner spinner-sm"></span> Placing order&hellip;';

      setTimeout(function () {
        btn.disabled = false;
        btn.innerHTML = original;
        if (window.MainStreetToast) {
          window.MainStreetToast({
            title: "Order placed",
            message: "Your pickup is confirmed at Miller&rsquo;s Bakery.",
            type: "success",
          });
        }
        try {
          localStorage.removeItem("mainstreet-cart");
          const badge = document.getElementById("cart-count");
          if (badge) badge.textContent = 0;
        } catch (e) {
          /* ignore */
        }
      }, 1200);
    });
  }
})();
