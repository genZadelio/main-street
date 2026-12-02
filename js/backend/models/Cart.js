/* ==========================================================================
   MAIN STREET — MODEL: CART
   ==========================================================================
   Shopping cart model. Supports anonymous (session) carts and user-linked
   carts, multi-shop items, and stock validation on add/update.
   ========================================================================== */

import {
  dbCreate, dbRead, dbUpdate, dbQuery, dbDelete, auditLog,
} from "../db.js";
import { BACKEND_CONFIG } from "../config.js";

const STORES_PRODUCTS = () => BACKEND_CONFIG.STORES.PRODUCTS;
const STORES_CARTS = () => BACKEND_CONFIG.STORES.CARTS;

const money = (n) => Number(n || 0).toFixed(2);

/* ------------------------------------------------------------------------
   Cart model methods
   ------------------------------------------------------------------------ */
export const CartModel = {
  async getOrCreate(userId = null, sessionId = null) {
    let cart = null;

    if (userId) {
      const userCarts = await dbQuery(STORES_CARTS(), "userId", userId);
      cart = userCarts.find((c) => !c.checkedOut);
    }
    if (!cart && sessionId) {
      const sessionCarts = await dbQuery(STORES_CARTS(), "sessionId", sessionId);
      cart = sessionCarts.find((c) => !c.checkedOut);
    }
    if (!cart) {
      cart = await dbCreate(STORES_CARTS(), {
        userId: userId || null,
        sessionId: sessionId || null,
        items: [],
        checkedOut: false,
        subtotal: money(0),
        itemCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    return cart;
  },

  async getById(id) {
    const cart = await dbRead(STORES_CARTS(), id);
    if (!cart) throw new Error("Cart not found");
    return cart;
  },

  async addItem(cartId, productId, quantity = 1, actorId) {
    const cart = await this.getById(cartId);
    const product = await dbRead(STORES_PRODUCTS(), productId);
    if (!product) throw new Error("Product not found");
    if (!product.inStock || product.stock < quantity) {
      throw new Error(`Insufficient stock for "${product.name}"`);
    }

    const existingIdx = cart.items.findIndex((i) => i.productId === productId);
    const newItems = [...cart.items];
    if (existingIdx >= 0) {
      newItems[existingIdx].quantity += quantity;
      if (newItems[existingIdx].quantity > product.stock) {
        throw new Error(`Cannot add more than ${product.stock} of "${product.name}"`);
      }
      newItems[existingIdx].lineTotal = product.price * newItems[existingIdx].quantity;
    } else {
      newItems.push({
        productId,
        name: product.name,
        price: product.price,
        quantity,
        lineTotal: product.price * quantity,
      });
    }

    if (newItems.length > BACKEND_CONFIG.MAX_CART_ITEMS) {
      throw new Error(`Cart limit of ${BACKEND_CONFIG.MAX_CART_ITEMS} items reached`);
    }

    const subtotal = money(newItems.reduce((sum, i) => sum + i.lineTotal, 0));
    const itemCount = newItems.reduce((sum, i) => sum + i.quantity, 0);

    const updated = await dbUpdate(STORES_CARTS(), cartId, {
      items: newItems,
      subtotal,
      itemCount,
      updatedAt: new Date().toISOString(),
    });

    await auditLog("ADD_TO_CART", "cart", cartId, actorId, {
      productId,
      quantity,
      subtotal,
    });
    return updated;
  },

  async updateItem(cartId, productId, quantity, actorId) {
    const cart = await this.getById(cartId);
    const product = await dbRead(STORES_PRODUCTS(), productId);
    if (!product) throw new Error("Product not found");
    if (quantity < 0) throw new Error("Quantity must be non-negative");
    if (quantity > 0 && product.stock < quantity) {
      throw new Error(`Insufficient stock for "${product.name}"`);
    }

    const newItems = [...cart.items];
    const idx = newItems.findIndex((i) => i.productId === productId);
    if (idx < 0) {
      if (quantity === 0) return cart;
      newItems.push({
        productId,
        name: product.name,
        price: product.price,
        quantity,
        lineTotal: product.price * quantity,
      });
    } else if (quantity === 0) {
      newItems.splice(idx, 1);
    } else {
      newItems[idx].quantity = quantity;
      newItems[idx].lineTotal = product.price * quantity;
    }

    const subtotal = money(newItems.reduce((sum, i) => sum + i.lineTotal, 0));
    const itemCount = newItems.reduce((sum, i) => sum + i.quantity, 0);

    const updated = await dbUpdate(STORES_CARTS(), cartId, {
      items: newItems,
      subtotal,
      itemCount,
      updatedAt: new Date().toISOString(),
    });

    await auditLog("UPDATE_CART_ITEM", "cart", cartId, actorId, {
      productId,
      quantity,
      subtotal,
    });
    return updated;
  },

  async removeItem(cartId, productId, actorId) {
    return this.updateItem(cartId, productId, 0, actorId);
  },

  async clear(cartId, actorId) {
    const updated = await dbUpdate(STORES_CARTS(), cartId, {
      items: [],
      subtotal: money(0),
      itemCount: 0,
      updatedAt: new Date().toISOString(),
    });
    await auditLog("CLEAR_CART", "cart", cartId, actorId);
    return updated;
  },

  async checkout(cartId, userId, pickupDetails = {}) {
    const cart = await this.getById(cartId);
    if (!cart.items || cart.items.length === 0) throw new Error("Cart is empty");

    // Mark cart checked out
    await dbUpdate(STORES_CARTS(), cartId, {
      checkedOut: true,
      updatedAt: new Date().toISOString(),
    });

    // Create order
    const OrderModel = (await import("./Order.js")).OrderModel;
    const order = await OrderModel.createFromCart(cartId, userId, pickupDetails);

    await auditLog("CHECKOUT", "cart", cartId, userId, {
      orderId: order.id,
      total: order.total,
    });
    return { cart, order };
  },
};

async function dbAll(storeName) {
  const { dbQuery } = await import("../db.js");
  return dbQuery(storeName);
}

export { money };
