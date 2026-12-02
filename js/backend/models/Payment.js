/* ==========================================================================
   MAIN STREET — MODEL: PAYMENT
   ==========================================================================
   Payment record model. On Main Street the platform fee is always $0 —
   100% of the payment goes to the shop. Refunds supported for cancelled orders.
   ========================================================================== */

import {
  dbCreate, dbRead, dbUpdate, dbQuery, dbDelete, auditLog,
} from "../db.js";
import { BACKEND_CONFIG } from "../config.js";

const STORES_ORDERS = () => BACKEND_CONFIG.STORES.ORDERS;
const STORES_PAYMENTS = () => BACKEND_CONFIG.STORES.PAYMENTS;

const money = (n) => Number(n || 0).toFixed(2);

/* ------------------------------------------------------------------------
   Payment model methods
   ------------------------------------------------------------------------ */
export const PaymentModel = {
  async create(data) {
    if (!data.orderId) throw new Error("Order is required");
    if (data.amount == null || isNaN(data.amount) || data.amount < 0) {
      throw new Error("Valid amount is required");
    }

    const order = await dbRead(STORES_ORDERS(), data.orderId);
    if (!order) throw new Error("Order not found");

    const record = await dbCreate(STORES_PAYMENTS(), {
      orderId: data.orderId,
      amount: money(data.amount),
      method: data.method || "card",
      status: data.status || "succeeded",
      platformFee: money(BACKEND_CONFIG.PLATFORM_FEE_PERCENT > 0
        ? (parseFloat(data.amount) * BACKEND_CONFIG.PLATFORM_FEE_PERCENT) / 100
        : 0),
      shopPayout: money(parseFloat(data.amount)), // 100% to shop
      transactionId: `txn_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await auditLog("CREATE", "payment", record.id, order.userId, {
      orderId: order.id,
      amount: record.amount,
      fee: record.platformFee,
    });
    return record;
  },

  async getById(id) {
    const payment = await dbRead(STORES_PAYMENTS(), id);
    if (!payment) throw new Error("Payment not found");
    return payment;
  },

  async getByOrderId(orderId) {
    const results = await dbQuery(STORES_PAYMENTS(), "orderId", orderId);
    return results[0] || null;
  },

  async refund(id, actorId, reason = "") {
    const payment = await this.getById(id);
    if (payment.status === "refunded") throw new Error("Payment already refunded");

    const updated = await dbUpdate(STORES_PAYMENTS(), id, {
      status: "refunded",
      refundedAt: new Date().toISOString(),
      refundReason: reason,
      updatedAt: new Date().toISOString(),
    });

    // Also cancel the order
    const order = await dbRead(STORES_ORDERS(), payment.orderId);
    if (order) {
      await dbUpdate(STORES_ORDERS(), order.id, {
        status: "cancelled",
        fulfillmentStatus: "cancelled",
        cancelledAt: new Date().toISOString(),
        cancelReason: `Payment refunded: ${reason}`,
        updatedAt: new Date().toISOString(),
      });
    }

    await auditLog("REFUND", "payment", id, actorId, {
      orderId: payment.orderId,
      amount: payment.amount,
      reason,
    });
    return updated;
  },

  async list(filters = {}) {
    if (filters.orderId) {
      return dbQuery(STORES_PAYMENTS(), "orderId", filters.orderId);
    }
    if (filters.status) {
      return dbQuery(STORES_PAYMENTS(), "status", filters.status);
    }
    return dbAll(STORES_PAYMENTS());
  },
};

async function dbAll(storeName) {
  const { dbQuery } = await import("../db.js");
  return dbQuery(storeName);
}

export { money };
