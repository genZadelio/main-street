/* ==========================================================================
   MAIN STREET — BACKEND API FACADE
   ==========================================================================
   Single entry point that exposes all domain models as namespaced services.
   Frontend controllers call these methods instead of touching IndexedDB
   directly, mirroring a real REST/GraphQL backend.
   ========================================================================== */

import { AuthService } from "./auth.js";
import { UserModel } from "./models/User.js";
import { ShopModel } from "./models/Shop.js";
import { ProductModel } from "./models/Product.js";
import { OrderModel, money as orderMoney } from "./models/Order.js";
import { PaymentModel, money as paymentMoney } from "./models/Payment.js";
import { CartModel, money as cartMoney } from "./models/Cart.js";
import { seedDatabase } from "./db.js";
import { BACKEND_CONFIG, sleep } from "./config.js";

const money = (n) => Number(n || 0).toFixed(2);

/* ------------------------------------------------------------------------
   Backend API object
   ------------------------------------------------------------------------ */
export const BackendAPI = {
  config: BACKEND_CONFIG,

  // Auth namespace
  auth: {
    register: (payload) => AuthService.register(payload),
    login: (payload) => AuthService.login(payload),
    logout: (token) => AuthService.logout(token),
    me: (token) => AuthService.getCurrentUser(token),
    validate: (token) => AuthService.validateToken(token),
    requireRole: (token, roles) => AuthService.requireRole(token, roles),
  },

  // Users namespace
  users: {
    create: (data, actorId) => UserModel.create(data),
    getById: (id) => UserModel.getById(id),
    getByEmail: (email) => UserModel.getByEmail(email),
    update: (id, changes, actorId) => UserModel.update(id, changes, actorId),
    delete: (id, actorId) => UserModel.delete(id, actorId),
    list: (filters) => UserModel.list(filters),
  },

  // Shops namespace
  shops: {
    create: (data, actorId) => ShopModel.create(data),
    getById: (id) => ShopModel.getById(id),
    getBySlug: (slug) => ShopModel.getBySlug(slug),
    update: (id, changes, actorId) => ShopModel.update(id, changes, actorId),
    delete: (id, actorId) => ShopModel.delete(id, actorId),
    list: (filters) => ShopModel.list(filters),
  },

  // Products namespace
  products: {
    create: (data, actorId) => ProductModel.create(data),
    getById: (id) => ProductModel.getById(id),
    update: (id, changes, actorId) => ProductModel.update(id, changes, actorId),
    delete: (id, actorId) => ProductModel.delete(id, actorId),
    list: (filters) => ProductModel.list(filters),
    decrementStock: (id, qty, actorId) => ProductModel.decrementStock(id, qty, actorId),
    incrementStock: (id, qty, actorId) => ProductModel.incrementStock(id, qty, actorId),
  },

  // Carts namespace
  carts: {
    getOrCreate: (userId, sessionId) => CartModel.getOrCreate(userId, sessionId),
    getById: (id) => CartModel.getById(id),
    addItem: (cartId, productId, qty, actorId) => CartModel.addItem(cartId, productId, qty, actorId),
    updateItem: (cartId, productId, qty, actorId) => CartModel.updateItem(cartId, productId, qty, actorId),
    removeItem: (cartId, productId, actorId) => CartModel.removeItem(cartId, productId, actorId),
    clear: (cartId, actorId) => CartModel.clear(cartId, actorId),
    checkout: (cartId, userId, pickupDetails) => CartModel.checkout(cartId, userId, pickupDetails),
  },

  // Orders namespace
  orders: {
    createFromCart: (cartId, userId, pickupDetails) =>
      OrderModel.createFromCart(cartId, userId, pickupDetails),
    getById: (id) => OrderModel.getById(id),
    updateStatus: (id, status, actorId, meta) => OrderModel.updateStatus(id, status, actorId, meta),
    pay: (id, method, actorId) => OrderModel.pay(id, method, actorId),
    cancel: (id, actorId, reason) => OrderModel.cancel(id, actorId, reason),
    list: (filters) => OrderModel.list(filters),
    stats: () => OrderModel.stats(),
  },

  // Payments namespace
  payments: {
    create: (data) => PaymentModel.create(data),
    getById: (id) => PaymentModel.getById(id),
    getByOrderId: (orderId) => PaymentModel.getByOrderId(orderId),
    refund: (id, actorId, reason) => PaymentModel.refund(id, actorId, reason),
    list: (filters) => PaymentModel.list(filters),
  },

  // Utility
  money,
  seed: () => seedDatabase(),
  sleep,
};

export { money };
