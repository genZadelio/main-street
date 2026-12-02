/* ==========================================================================
   MAIN STREET — MODEL: PRODUCT
   ==========================================================================
   Product data model. Products belong to a shop and carry inventory,
   pricing, photography, and tags. Includes stock-decrement logic for
   order fulfillment.
   ========================================================================== */

import {
  dbCreate, dbRead, dbUpdate, dbQuery, dbDelete, auditLog,
} from "../db.js";
import { BACKEND_CONFIG } from "../config.js";

const STORES_SHOPS = () => BACKEND_CONFIG.STORES.SHOPS;
const STORES_PRODUCTS = () => BACKEND_CONFIG.STORES.PRODUCTS;

/* ------------------------------------------------------------------------
   Validation
   ------------------------------------------------------------------------ */
const validateProduct = (data, isUpdate = false) => {
  const errors = [];
  if (!isUpdate) {
    if (!data.shopId) errors.push("Shop is required");
    if (!data.name || data.name.trim().length < 2) errors.push("Product name must be at least 2 characters");
    if (data.price == null || isNaN(data.price) || data.price < 0) errors.push("Valid price is required");
    if (data.stock == null || isNaN(data.stock) || data.stock < 0) errors.push("Valid stock quantity is required");
  }
  if (data.price != null && (isNaN(data.price) || data.price < 0)) errors.push("Price must be non-negative");
  if (data.stock != null && (isNaN(data.stock) || data.stock < 0)) errors.push("Stock must be non-negative");
  return errors;
};

/* ------------------------------------------------------------------------
   Product model methods
   ------------------------------------------------------------------------ */
export const ProductModel = {
  async create(data) {
    const errors = validateProduct(data);
    if (errors.length) throw new Error(errors.join(", "));

    const shop = await dbRead(STORES_SHOPS(), data.shopId);
    if (!shop) throw new Error("Shop not found");

    const record = await dbCreate(STORES_PRODUCTS(), {
      shopId: data.shopId,
      name: data.name.trim(),
      category: data.category || "General",
      description: data.description || "",
      price: parseFloat(data.price),
      stock: parseInt(data.stock, 10),
      inStock: parseInt(data.stock, 10) > 0,
      imageUrl: data.imageUrl || null,
      tags: Array.isArray(data.tags) ? data.tags : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await auditLog("CREATE", "product", record.id, shop.ownerId, { shopId: shop.id, name: record.name });
    return record;
  },

  async getById(id) {
    const product = await dbRead(STORES_PRODUCTS(), id);
    if (!product) throw new Error("Product not found");
    return product;
  },

  async update(id, changes, actorId) {
    const errors = validateProduct(changes, true);
    if (errors.length) throw new Error(errors.join(", "));

    if (changes.price != null) changes.price = parseFloat(changes.price);
    if (changes.stock != null) {
      changes.stock = parseInt(changes.stock, 10);
      changes.inStock = changes.stock > 0;
    }

    const record = await dbUpdate(STORES_PRODUCTS(), id, changes);
    await auditLog("UPDATE", "product", id, actorId, { changes: Object.keys(changes) });
    return record;
  },

  async delete(id, actorId) {
    await dbDelete(STORES_PRODUCTS(), id);
    await auditLog("DELETE", "product", id, actorId);
    return { success: true };
  },

  async list(filters = {}) {
    if (filters.shopId) {
      return dbQuery(STORES_PRODUCTS(), "shopId", filters.shopId);
    }
    if (filters.category) {
      return dbQuery(STORES_PRODUCTS(), "category", filters.category);
    }
    if (filters.inStock === true) {
      return dbQuery(STORES_PRODUCTS(), "inStock", true);
    }
    return dbAll(STORES_PRODUCTS());
  },

  async decrementStock(id, quantity, actorId) {
    const product = await this.getById(id);
    if (product.stock < quantity) throw new Error("Insufficient stock");
    return this.update(id, { stock: product.stock - quantity }, actorId);
  },

  async incrementStock(id, quantity, actorId) {
    const product = await this.getById(id);
    return this.update(id, { stock: product.stock + quantity, inStock: true }, actorId);
  },
};

async function dbAll(storeName) {
  const { dbQuery } = await import("../db.js");
  return dbQuery(storeName);
}
