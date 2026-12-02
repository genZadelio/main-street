/* ==========================================================================
   MAIN STREET — MODEL: USER
   ==========================================================================
   User data model with validation and auth helpers. Encapsulates all
   business rules around user accounts.
   ========================================================================== */

import {
  dbCreate, dbRead, dbUpdate, dbQuery, dbDelete, auditLog,
} from "../db.js";
import { BACKEND_CONFIG } from "../config.js";

/* ------------------------------------------------------------------------
   Store name accessors (config-driven)
   ------------------------------------------------------------------------ */
const STORES_USERS = () => BACKEND_CONFIG.STORES.USERS;

/* ------------------------------------------------------------------------
   Validation
   ------------------------------------------------------------------------ */
const validateUser = (data, isUpdate = false) => {
  const errors = [];
  if (!isUpdate) {
    if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      errors.push("Valid email is required");
    }
    if (!data.name || data.name.trim().length < 2) {
      errors.push("Name must be at least 2 characters");
    }
    if (!data.password || data.password.length < 8) {
      errors.push("Password must be at least 8 characters");
    }
  }
  if (data.role && !["shop_owner", "customer", "admin"].includes(data.role)) {
    errors.push("Invalid role");
  }
  return errors;
};

/* ------------------------------------------------------------------------
   User model methods
   ------------------------------------------------------------------------ */
export const UserModel = {
  async create(data) {
    const errors = validateUser(data);
    if (errors.length) throw new Error(errors.join(", "));

    const existing = await dbQuery(STORES_USERS(), "email", data.email);
    if (existing.length) throw new Error("Email already registered");

    const record = await dbCreate(STORES_USERS(), {
      name: data.name.trim(),
      email: data.email.toLowerCase(),
      role: data.role || "customer",
      passwordHash: data.password, // placeholder — real app would bcrypt
      avatar: data.avatar || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await auditLog("CREATE", "user", record.id, record.id, { email: record.email });
    return record;
  },

  async getById(id) {
    const user = await dbRead(STORES_USERS(), id);
    if (!user) throw new Error("User not found");
    return user;
  },

  async getByEmail(email) {
    const results = await dbQuery(STORES_USERS(), "email", email.toLowerCase());
    return results[0] || null;
  },

  async update(id, changes, actorId) {
    const errors = validateUser(changes, true);
    if (errors.length) throw new Error(errors.join(", "));

    const record = await dbUpdate(STORES_USERS(), id, changes);
    await auditLog("UPDATE", "user", id, actorId, { changes: Object.keys(changes) });
    return record;
  },

  async delete(id, actorId) {
    await dbDelete(STORES_USERS(), id);
    await auditLog("DELETE", "user", id, actorId);
    return { success: true };
  },

  async list(filters = {}) {
    if (filters.role) {
      return dbQuery(STORES_USERS(), "role", filters.role);
    }
    return dbAll(STORES_USERS());
  },
};

async function dbAll(storeName) {
  const { dbQuery } = await import("../db.js");
  return dbQuery(storeName);
}
