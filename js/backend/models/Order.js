/* ==========================================================================
   MAIN STREET — MODEL: ORDER
   ==========================================================================
   Order data model with full lifecycle: pending -> paid -> preparing ->
   ready_for_pickup -> completed / cancelled. Deducts inventory on payment
   and records platform fee (always $0 on Main Street).
   ========================================================================== */

import {
  dbCreate, dbRead, dbUpdate, dbQuery, dbDelete, auditLog,
} from "../db.js";
import { BACKEND_CONFIG } from "../config.js";
import { ProductModel } from "./Product.js";
import { PaymentModel } from "./Payment.js";

const STORES_SHOPS = () => BACKEND_CONFIG.STORES.SHOPS;
const STORES_PRODUCTS = () => BACKEND_CONFIG.STORES.PRODUCTS;
const STORES_ORDERS = () => BACKEND_CONFIG.STORES.ORDERS;
const STORES_CARTS = () => BACKEND_CONFIG.STORES.CARTS;

/* ------------------------------------------------------------------------
   Status machine
   ------------------------------------------------------------------------ */
const VALID_TRANSITIONS = {
  pending: ["paid", "cancelled"],
  paid: ["preparing", "cancelled"],
  preparing: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

const validateStatusTransition = (from, to) => {
  const allowed = VALID_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw new Error(`Cannot transition order from "${from}" to "${to}"`);
  }
};

/* ------------------------------------------------------------------------
   Number formatting
   ------------------------------------------------------------------------ */
const money = (n) => Number(n || 0).toFixed(2);

/* ------------------------------------------------------------------------
   Order model methods
   ------------------------------------------------------------------------ */
export const OrderModel = {
  async createFromCart(cartId, userId, pickupDetails = {}) {
    const cart = await dbRead(STORES_CARTS(), cartId);
    if (!cart || !cart.items || cart.items.length === 0) {
      throw new Error("Cart is empty");
    }

    // Group items by shop (multi-shop cart support)
    const byShop = new Map();
    let subtotal = 0;
    let totalItems = 0;

    for (const item of cart.items) {
      const product = await dbRead(STORES_PRODUCTS(), item.productId);
      if (!product) throw new Error(`Product not found: ${item.productId}`);
      if (product.stock < item.quantity) {
        throw new Error(`Insufficient stock for "${product.name}"`);
      }

      const lineTotal = product.price * item.quantity;
      subtotal += lineTotal;
      totalItems += item.quantity;

      if (!byShop.has(product.shopId)) {
        byShop.set(product.shopId, {
          shopId: product.shopId,
          items: [],
          subtotal: 0,
        });
      }
      const shopGroup = byShop.get(product.shopId);
      shopGroup.items.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: item.quantity,
        lineTotal,
      });
      shopGroup.subtotal += lineTotal;
    }

    const platformFee = 0; // Main Street: zero platform tax
    const grandTotal = subtotal + platformFee;

    const order = await dbCreate(STORES_ORDERS(), {
      userId,
      cartId,
      status: "pending",
      subtotal: money(subtotal),
      platformFee: money(platformFee),
      total: money(grandTotal),
      totalItems,
      shops: Array.from(byShop.values()),
      pickupDetails: {
        shopId: pickupDetails.shopId || null,
        pickupTime: pickupDetails.pickupTime || null,
        instructions: pickupDetails.instructions || "",
        ...pickupDetails,
      },
      paymentStatus: "unpaid",
      fulfillmentStatus: "pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await auditLog("CREATE", "order", order.id, userId, { total: grandTotal, items: totalItems });
    return order;
  },

  async getById(id) {
    const order = await dbRead(STORES_ORDERS(), id);
    if (!order) throw new Error("Order not found");
    return order;
  },

  async list(filters = {}) {
    if (filters.userId) {
      return dbQuery(STORES_ORDERS(), "userId", filters.userId);
    }
    if (filters.shopId) {
      return dbQuery(STORES_ORDERS(), "shopId", filters.shopId);
    }
    if (filters.status) {
      return dbQuery(STORES_ORDERS(), "status", filters.status);
    }
    return dbAll(STORES_ORDERS());
  },

  async updateStatus(id, newStatus, actorId, meta = {}) {
    const order = await this.getById(id);
    validateStatusTransition(order.status, newStatus);

    const updated = await dbUpdate(STORES_ORDERS(), id, {
      status: newStatus,
      fulfillmentStatus: newStatus,
      updatedAt: new Date().toISOString(),
    });

    await auditLog("UPDATE_STATUS", "order", id, actorId, {
      from: order.status,
      to: newStatus,
      ...meta,
    });
    return updated;
  },

  async pay(id, paymentMethod = "card", actorId) {
    const order = await this.getById(id);
    if (order.paymentStatus === "paid") throw new Error("Order already paid");

    // Deduct inventory
    for (const shopGroup of order.shops) {
      for (const item of shopGroup.items) {
        await ProductModel.decrementStock(item.productId, item.quantity, actorId);
      }
    }

    // Record payment (zero fee)
    const payment = await PaymentModel.create({
      orderId: order.id,
      amount: order.total,
      method: paymentMethod,
      status: "succeeded",
      platformFee: order.platformFee,
    });

    const updated = await dbUpdate(STORES_ORDERS(), id, {
      status: "paid",
      paymentStatus: "paid",
      paidAt: new Date().toISOString(),
      paymentId: payment.id,
      updatedAt: new Date().toISOString(),
    });

    await auditLog("PAY", "order", id, actorId, {
      amount: order.total,
      method: paymentMethod,
      fee: 0,
    });
    return { order: updated, payment };
  },

  async cancel(id, actorId, reason = "") {
    const order = await this.getById(id);
    if (order.status === "cancelled") throw new Error("Order already cancelled");
    if (order.status === "completed") throw new Error("Cannot cancel completed order");

    // Restore inventory if already paid
    if (order.paymentStatus === "paid") {
      for (const shopGroup of order.shops) {
        for (const item of shopGroup.items) {
          await ProductModel.incrementStock(item.productId, item.quantity, actorId);
        }
      }
    }

    const updated = await dbUpdate(STORES_ORDERS(), id, {
      status: "cancelled",
      fulfillmentStatus: "cancelled",
      cancelledAt: new Date().toISOString(),
      cancelReason: reason,
      updatedAt: new Date().toISOString(),
    });

    await auditLog("CANCEL", "order", id, actorId, { reason, previousStatus: order.status });
    return updated;
  },

  async stats() {
    const all = await dbAll(STORES_ORDERS());
    const byStatus = {};
    let revenue = 0;
    let count = 0;
    for (const o of all) {
      byStatus[o.status] = (byStatus[o.status] || 0) + 1;
      if (o.status === "paid" || o.status === "completed") {
        revenue += parseFloat(o.total);
        count++;
      }
    }
    return { total: all.length, byStatus, revenue: money(revenue), completedCount: count };
  },
};

async function dbAll(storeName) {
  const { dbQuery } = await import("../db.js");
  return dbQuery(storeName);
}

export { money };
