/* ==========================================================================
   MAIN STREET — MODEL: SHOP
   ==========================================================================
   Shop data model. Each shop owns its brand theme, logo, hours, and
   inventory. Supports per-shop visual identity inside the shared platform.
   ========================================================================== */

import {
  dbCreate, dbRead, dbUpdate, dbQuery, dbDelete, auditLog,
} from "../db.js";
import { BACKEND_CONFIG } from "../config.js";

const STORES_USERS = () => BACKEND_CONFIG.STORES.USERS;
const STORES_SCOPS = () => BACKEND_CONFIG.STORES.SHOPS;

/* ------------------------------------------------------------------------
   Validation
   ------------------------------------------------------------------------ */
const validateShop = (data, isUpdate = false) => {
  const errors = [];
  if (!isUpdate) {
    if (!data.name || data.name.trim().length < 2) {
      errors.push("Shop name must be at least 2 characters");
    }
    if (!data.category) {
      errors.push("Category is required");
    }
  }
  if (data.brandTheme && !BACKEND_CONFIG.AVAILABLE_BRAND_THEMES.includes(data.brandTheme)) {
    errors.push("Invalid brand theme");
  }
  return errors;
};

const slugify = (text) => text
  .toLowerCase()
  .trim()
  .replace(/[^\w\s-]/g, "")
  .replace(/[\s_-]+/g, "-")
  .replace(/^-+|-+$/g, "");

/* ------------------------------------------------------------------------
   Shop model methods
   ------------------------------------------------------------------------ */
export const ShopModel = {
  async create(data) {
    const errors = validateShop(data);
    if (errors.length) throw new Error(errors.join(", "));

    // Verify owner exists
    const owner = await dbRead(STORES_USERS(), data.ownerId);
    if (!owner) throw new Error("Owner not found");

    const slug = data.slug || slugify(data.name);
    const existing = await dbQuery(STORES_SCOPS(), "slug", slug);
    if (existing.length) throw new Error("Shop slug already taken");

    const record = await dbCreate(STORES_SCOPS(), {
      ownerId: data.ownerId,
      name: data.name.trim(),
      slug,
      category: data.category,
      description: data.description || "",
      address: data.address || "",
      phone: data.phone || "",
      brandTheme: data.brandTheme || BACKEND_CONFIG.DEFAULT_BRAND_THEME,
      logoUrl: data.logoUrl || null,
      bannerUrl: data.bannerUrl || null,
      isOpen: data.isOpen !== false,
      rating: 0,
      reviewCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await auditLog("CREATE", "shop", record.id, data.ownerId, { name: record.name });
    return record;
  },

  async getById(id) {
    const shop = await dbRead(STORES_SCOPS(), id);
    if (!shop) throw new Error("Shop not found");
    return shop;
  },

  async getBySlug(slug) {
    const results = await dbQuery(STORES_SCOPS(), "slug", slug);
    return results[0] || null;
  },

  async update(id, changes, actorId) {
    const errors = validateShop(changes, true);
    if (errors.length) throw new Error(errors.join(", "));

    if (changes.slug) {
      const existing = await dbQuery(STORES_SCOPS(), "slug", changes.slug);
      if (existing.some((s) => s.id !== id)) {
        throw new Error("Shop slug already taken");
      }
      changes.slug = slugify(changes.slug);
    }

    const record = await dbUpdate(STORES_SCOPS(), id, changes);
    await auditLog("UPDATE", "shop", id, actorId, { changes: Object.keys(changes) });
    return record;
  },

  async delete(id, actorId) {
    await dbDelete(STORES_SCOPS(), id);
    await auditLog("DELETE", "shop", id, actorId);
    return { success: true };
  },

  async list(filters = {}) {
    if (filters.ownerId) {
      return dbQuery(STORES_SCOPS(), "ownerId", filters.ownerId);
    }
    if (filters.category) {
      return dbQuery(STORES_SCOPS(), "category", filters.category);
    }
    return dbAll(STORES_SCOPS());
  },
};

async function dbAll(storeName) {
  const { dbQuery } = await import("../db.js");
  return dbQuery(storeName);
}
