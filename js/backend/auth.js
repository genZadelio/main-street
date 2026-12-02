/* ==========================================================================
   MAIN STREET — AUTH / SESSION SERVICE
   ==========================================================================
   Authentication layer on top of the User model. Issues sessions, validates
   them, and exposes current-user helpers. Passwords are placeholder-hashed
   in this demo; a real backend would use bcrypt/argon2 + HTTPS.
   ========================================================================== */

import { UserModel } from "./models/User.js";
import { dbCreate, dbRead, dbUpdate, dbQuery, dbDelete, auditLog } from "./db.js";
import { BACKEND_CONFIG, generateId, sleep, clone } from "./config.js";

const STORES_SESSIONS = () => BACKEND_CONFIG.STORES.SESSIONS;

/* ------------------------------------------------------------------------
   Session TTL
   ------------------------------------------------------------------------ */
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/* ------------------------------------------------------------------------
   Auth service
   ------------------------------------------------------------------------ */
export const AuthService = {
  async register({ name, email, password, role = "customer", avatar }) {
    await sleep();
    const user = await UserModel.create({ name, email, password, role, avatar });
    const session = await this.createSession(user.id);
    await auditLog("REGISTER", "user", user.id, user.id);
    return { user: clone(user), session: clone(session), token: session.id };
  },

  async login({ email, password }) {
    await sleep();
    const user = await UserModel.getByEmail(email);
    if (!user) throw new Error("Invalid email or password");

    // Placeholder password check — in production compare bcrypt hashes
    if (user.passwordHash !== password) {
      throw new Error("Invalid email or password");
    }

    const session = await this.createSession(user.id);
    await auditLog("LOGIN", "user", user.id, user.id);
    return { user: clone(user), session: clone(session), token: session.id };
  },

  async logout(token) {
    await sleep();
    if (token) {
      const sessions = await dbQuery(STORES_SESSIONS(), "id", token);
      for (const s of sessions) {
        await dbDelete(STORES_SESSIONS(), s.id);
      }
    }
    await auditLog("LOGOUT", "session", token || "unknown", "system");
    return { success: true };
  },

  async createSession(userId) {
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    const session = await dbCreate(STORES_SESSIONS(), {
      userId,
      token: generateId("sess"),
      expiresAt,
      createdAt: new Date().toISOString(),
    });
    return session;
  },

  async validateToken(token) {
    if (!token) return null;
    await sleep(50); // lighter check
    const sessions = await dbQuery(STORES_SESSIONS(), "id", token);
    const session = sessions[0];
    if (!session) return null;
    if (new Date(session.expiresAt) < new Date()) {
      await dbDelete(STORES_SESSIONS(), session.id);
      return null;
    }
    const user = await UserModel.getById(session.userId);
    return clone(user);
  },

  async getCurrentUser(token) {
    return this.validateToken(token);
  },

  async requireRole(token, allowedRoles) {
    const user = await this.validateToken(token);
    if (!user) throw new Error("Authentication required");
    if (!allowedRoles.includes(user.role)) {
      throw new Error("Insufficient permissions");
    }
    return user;
  },

  async destroyExpiredSessions() {
    await sleep();
    const all = await dbQuery(STORES_SESSIONS());
    const now = new Date();
    for (const s of all) {
      if (new Date(s.expiresAt) < now) {
        await dbDelete(STORES_SESSIONS(), s.id);
      }
    }
  },
};

export { SESSION_TTL_MS };
