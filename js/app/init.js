/* ==========================================================================
   MAIN STREET — APP INITIALIZER
   ==========================================================================
   Bootstraps the backend (IndexedDB + seed data), restores the session from
   localStorage, and exposes a global `MainStreet` API object for page
   controllers to consume.
   ========================================================================== */

import { BackendAPI } from "../backend/api.js";
import { seedDatabase } from "../backend/db.js";

let _currentUser = null;
let _sessionToken = null;
let _initialized = false;

/* ------------------------------------------------------------------------
   Initialize backend + restore session
   ------------------------------------------------------------------------ */
export async function initApp() {
  if (_initialized) return MainStreet;
  _initialized = true;

  // Seed demo data if needed
  await BackendAPI.seed();

  // Restore session
  try {
    _sessionToken = localStorage.getItem("ms_session_token");
  } catch (e) {
    _sessionToken = null;
  }

  if (_sessionToken) {
    try {
      _currentUser = await BackendAPI.auth.validate(_sessionToken);
    } catch (e) {
      _sessionToken = null;
      _currentUser = null;
      localStorage.removeItem("ms_session_token");
    }
  }

  return MainStreet;
}

/* ------------------------------------------------------------------------
   Session helpers
   ------------------------------------------------------------------------ */
export function setSession(token, user) {
  _sessionToken = token;
  _currentUser = user;
  try {
    if (token) localStorage.setItem("ms_session_token", token);
    else localStorage.removeItem("ms_session_token");
  } catch (e) { /* storage unavailable */ }
}

export function getSession() {
  return { token: _sessionToken, user: _currentUser };
}

export function clearSession() {
  _sessionToken = null;
  _currentUser = null;
  try { localStorage.removeItem("ms_session_token"); } catch (e) { /* ignore */ }
}

export function currentUser() {
  return _currentUser;
}

/* ------------------------------------------------------------------------
   Global API surface exposed to pages
   ------------------------------------------------------------------------ */
export const MainStreet = {
  api: BackendAPI,
  init: initApp,
  session: getSession,
  setSession,
  clearSession,
  user: currentUser,
  isAuthenticated: () => !!_currentUser,
  isShopOwner: () => _currentUser && _currentUser.role === "shop_owner",
  isAdmin: () => _currentUser && _currentUser.role === "admin",
  money: BackendAPI.money,
};
