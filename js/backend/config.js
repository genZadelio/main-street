/* ==========================================================================
   MAIN STREET — BACKEND CONFIGURATION
   ==========================================================================
   Simulated backend configuration. In a real deployment this would be
   environment variables pointing to an API. Here it drives the local
   IndexedDB "database" and mock network latency.
   ========================================================================== */

export const BACKEND_CONFIG = {
  // Database
  DB_NAME: "mainstreet_db",
  DB_VERSION: 1,
  STORES: {
    USERS: "users",
    SHOPS: "shops",
    PRODUCTS: "products",
    ORDERS: "orders",
    CARTS: "carts",
    PAYMENTS: "payments",
    SESSIONS: "sessions",
    AUDIT_LOG: "audit_log",
  },

  // Simulated network latency (ms) for realistic async feel
  LATENCY: {
    MIN: 200,
    MAX: 800,
  },

  // Platform rules
  PLATFORM_FEE_PERCENT: 0, // Main Street: zero platform tax
  MAX_CART_ITEMS: 50,
  DEFAULT_PICKUP_WINDOW_HOURS: 24,

  // Theme / brand defaults
  DEFAULT_BRAND_THEME: "brand-warm-bakery",
  AVAILABLE_BRAND_THEMES: [
    "brand-warm-bakery",
    "brand-village-pharmacy",
    "brand-rustic-hardware",
    "brand-fresh-market",
    "brand-civic-blue",
  ],

  // Feature flags
  FEATURES: {
    REALTIME_ORDER_TRACKING: true,
    INVENTORY_ALERTS: true,
    MULTI_SHOP_CART: true,
    DARK_MODE: true,
    HIGH_CONTRAST: true,
  },
};

/* ------------------------------------------------------------------------
   Sleep helper — simulates async network round-trips
   ------------------------------------------------------------------------ */
export const sleep = (ms = null) => {
  const { MIN, MAX } = BACKEND_CONFIG.LATENCY;
  const delay = ms ?? Math.floor(Math.random() * (MAX - MIN + 1)) + MIN;
  return new Promise((resolve) => setTimeout(resolve, delay));
};

/* ------------------------------------------------------------------------
   Deep clone utility — prevents accidental reference mutation
   ------------------------------------------------------------------------ */
export const clone = (obj) => JSON.parse(JSON.stringify(obj));

/* ------------------------------------------------------------------------
   ID generator — ULID-ish sortable IDs
   ------------------------------------------------------------------------ */
export const generateId = (prefix = "id") => {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${ts}_${rand}`;
};
