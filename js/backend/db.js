/* ==========================================================================
   MAIN STREET — BACKEND DATABASE LAYER (IndexedDB)
   ==========================================================================
   Client-side "database" that mimics a REST backend. All data persists in
   IndexedDB. Wraps every operation in the simulated latency from config so
   the UI feels like it is talking to a real server.
   ========================================================================== */

import {
  BACKEND_CONFIG,
  sleep,
  clone,
  generateId,
} from "./config.js";

const { DB_NAME, DB_VERSION, STORES } = BACKEND_CONFIG;

/* ------------------------------------------------------------------------
   Open / upgrade database
   ------------------------------------------------------------------------ */
const openDb = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // Users
      if (!db.objectStoreNames.contains(STORES.USERS)) {
        const store = db.createObjectStore(STORES.USERS, { keyPath: "id" });
        store.createIndex("email", "email", { unique: true });
        store.createIndex("role", "role", { unique: false });
      }

      // Shops
      if (!db.objectStoreNames.contains(STORES.SHOPS)) {
        const store = db.createObjectStore(STORES.SHOPS, { keyPath: "id" });
        store.createIndex("ownerId", "ownerId", { unique: false });
        store.createIndex("slug", "slug", { unique: true });
        store.createIndex("category", "category", { unique: false });
      }

      // Products
      if (!db.objectStoreNames.contains(STORES.PRODUCTS)) {
        const store = db.createObjectStore(STORES.PRODUCTS, { keyPath: "id" });
        store.createIndex("shopId", "shopId", { unique: false });
        store.createIndex("category", "category", { unique: false });
        store.createIndex("inStock", "inStock", { unique: false });
      }

      // Orders
      if (!db.objectStoreNames.contains(STORES.ORDERS)) {
        const store = db.createObjectStore(STORES.ORDERS, { keyPath: "id" });
        store.createIndex("userId", "userId", { unique: false });
        store.createIndex("shopId", "shopId", { unique: false });
        store.createIndex("status", "status", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }

      // Carts
      if (!db.objectStoreNames.contains(STORES.CARTS)) {
        const store = db.createObjectStore(STORES.CARTS, { keyPath: "id" });
        store.createIndex("userId", "userId", { unique: false });
        store.createIndex("sessionId", "sessionId", { unique: false });
      }

      // Payments
      if (!db.objectStoreNames.contains(STORES.PAYMENTS)) {
        const store = db.createObjectStore(STORES.PAYMENTS, { keyPath: "id" });
        store.createIndex("orderId", "orderId", { unique: false });
        store.createIndex("status", "status", { unique: false });
      }

      // Sessions
      if (!db.objectStoreNames.contains(STORES.SESSIONS)) {
        const store = db.createObjectStore(STORES.SESSIONS, { keyPath: "id" });
        store.createIndex("userId", "userId", { unique: false });
        store.createIndex("expiresAt", "expiresAt", { unique: false });
      }

      // Audit log
      if (!db.objectStoreNames.contains(STORES.AUDIT_LOG)) {
        db.createObjectStore(STORES.AUDIT_LOG, { keyPath: "id", autoIncrement: true });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

/* ------------------------------------------------------------------------
   Transaction helper — get a store inside a promise
   ------------------------------------------------------------------------ */
const withStore = async (storeName, mode = "readonly") => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    tx.oncomplete = () => resolve(store);
    tx.onerror = () => reject(tx.error);
  });
};

/* ------------------------------------------------------------------------
   Generic CRUD (create / read / update / delete / query)
   ------------------------------------------------------------------------ */

export const dbCreate = async (storeName, data) => {
  await sleep();
  const store = await withStore(storeName, "readwrite");
  const record = { ...data, id: generateId(storeName.slice(0, 3)), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  return new Promise((resolve, reject) => {
    const req = store.add(record);
    req.onsuccess = () => resolve(clone(record));
    req.onerror = () => reject(req.error);
  });
};

export const dbRead = async (storeName, id) => {
  await sleep();
  const store = await withStore(storeName);
  return new Promise((resolve, reject) => {
    const req = store.get(id);
    req.onsuccess = () => resolve(clone(req.result));
    req.onerror = () => reject(req.error);
  });
};

export const dbUpdate = async (storeName, id, changes) => {
  await sleep();
  const store = await withStore(storeName, "readwrite");
  const existing = await new Promise((resolve, reject) => {
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  if (!existing) throw new Error(`Record not found in ${storeName}: ${id}`);
  const updated = { ...existing, ...changes, updatedAt: new Date().toISOString() };
  return new Promise((resolve, reject) => {
    const req = store.put(updated);
    req.onsuccess = () => resolve(clone(updated));
    req.onerror = () => reject(req.error);
  });
};

export const dbDelete = async (storeName, id) => {
  await sleep();
  const store = await withStore(storeName, "readwrite");
  return new Promise((resolve, reject) => {
    const req = store.delete(id);
    req.onsuccess = () => resolve({ success: true, id });
    req.onerror = () => reject(req.error);
  });
};

export const dbQuery = async (storeName, indexName, value, opts = {}) => {
  await sleep();
  const store = await withStore(storeName);
  const { direction = "next", limit } = opts;
  return new Promise((resolve, reject) => {
    const index = indexName ? store.index(indexName) : store;
    const range = value !== undefined ? IDBKeyRange.only(value) : null;
    const req = index.openCursor(range, direction);
    const results = [];
    req.onsuccess = (event) => {
      const cursor = event.target.result;
      if (cursor) {
        results.push(clone(cursor.value));
        if (limit && results.length >= limit) {
          return resolve(results);
        }
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    req.onerror = () => reject(req.error);
  });
};

export const dbAll = async (storeName) => {
  return dbQuery(storeName);
};

/* ------------------------------------------------------------------------
   Audit log — every write leaves a trace (backend-style auditing)
   ------------------------------------------------------------------------ */
export const auditLog = async (action, entityType, entityId, userId, meta = {}) => {
  try {
    await dbCreate(STORES.AUDIT_LOG, {
      action,
      entityType,
      entityId,
      userId,
      meta,
      timestamp: new Date().toISOString(),
    });
  } catch (e) {
    // Audit failure must never break the main flow
    console.warn("Audit log write failed:", e.message);
  }
};

/* ------------------------------------------------------------------------
   Seed data — populate with demo shops/products if empty
   ------------------------------------------------------------------------ */
export const seedDatabase = async () => {
  const users = await dbAll(STORES.USERS);
  if (users.length > 0) return; // already seeded

  const now = new Date().toISOString();

  // Demo shop owner
  const owner = await dbCreate(STORES.USERS, {
    name: "Ada Miller",
    email: "ada@millersbakery.local",
    role: "shop_owner",
    passwordHash: "$2b$10$demo", // placeholder; real app would hash
    avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=96&q=80",
    createdAt: now,
    updatedAt: now,
  });

  // Demo shop
  const shop = await dbCreate(STORES.SHOPS, {
    ownerId: owner.id,
    name: "Miller's Bakery",
    slug: "millers-bakery",
    category: "Bakery",
    description: "Family-run since 1984. Heritage grain, wood-fired oven.",
    address: "12 Maple Ave",
    phone: "(555) 014-2200",
    brandTheme: "brand-warm-bakery",
    logoUrl: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=96&q=80",
    bannerUrl: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1200&q=80",
    isOpen: true,
    rating: 4.9,
    reviewCount: 128,
    createdAt: now,
    updatedAt: now,
  });

  // Demo products
  const products = [
    {
      shopId: shop.id,
      name: "Country Sourdough Loaf",
      category: "Bread",
      description: "Artisan hearth bread, wood-fired, heritage wheat.",
      price: 8.50,
      stock: 24,
      inStock: true,
      imageUrl: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80",
      tags: ["Local", "In stock"],
      createdAt: now,
      updatedAt: now,
    },
    {
      shopId: shop.id,
      name: "Almond Croissant",
      category: "Pastry",
      description: "Butter-laminated, 2-pack.",
      price: 6.00,
      stock: 12,
      inStock: true,
      imageUrl: "https://images.unsplash.com/photo-1556228578-0d85b6f3fb36?w=600&q=80",
      tags: ["In stock"],
      createdAt: now,
      updatedAt: now,
    },
    {
      shopId: shop.id,
      name: "Cardamom Morning Buns",
      category: "Pastry",
      description: "Limited batch, 4-pack.",
      price: 12.00,
      stock: 3,
      inStock: true,
      imageUrl: "https://images.unsplash.com/photo-1517881317147-d39ae4a16c85?w=600&q=80",
      tags: ["Low stock"],
      createdAt: now,
      updatedAt: now,
    },
    {
      shopId: shop.id,
      name: "Dark Rye Loaf",
      category: "Bread",
      description: "Seeded, 800g.",
      price: 7.50,
      stock: 8,
      inStock: true,
      imageUrl: "https://images.unsplash.com/photo-1581579242853-9f5a333f70e1?w=600&q=80",
      tags: ["In stock"],
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const p of products) {
    await dbCreate(STORES.PRODUCTS, p);
  }

  await auditLog("SEED", "database", "all", owner.id, { shops: 1, products: products.length });
  return { owner, shop, products };
};
