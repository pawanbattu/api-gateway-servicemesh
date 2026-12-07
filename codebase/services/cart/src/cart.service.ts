import { status as GrpcStatus } from '@grpc/grpc-js';
import { pool } from './db';

export class CartService {
  private async getOrCreateCart(userId: string): Promise<string> {
    const res = await pool.query('SELECT id FROM carts WHERE user_id = $1', [userId]);
    if (res.rows.length > 0) {
      return res.rows[0].id;
    }
    const insertRes = await pool.query(
      'INSERT INTO carts (user_id) VALUES ($1) RETURNING id',
      [userId]
    );
    return insertRes.rows[0].id;
  }

  private async fetchFormattedCart(userId: string, cartId: string) {
    const query = `
      SELECT ci.product_id, ci.quantity, p.name as product_name, p.price, p.image_url, p.stock_quantity
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      WHERE ci.cart_id = $1
    `;
    const result = await pool.query(query, [cartId]);

    let subtotal = 0;
    const items = result.rows.map((row) => {
      const price = parseFloat(row.price);
      const itemTotal = price * row.quantity;
      subtotal += itemTotal;
      return {
        product_id: row.product_id,
        product_name: row.product_name,
        price,
        quantity: row.quantity,
        item_total: itemTotal,
        image_url: row.image_url,
      };
    });

    return {
      user_id: userId,
      items,
      subtotal,
    };
  }

  async addToCart(call: any, callback: any) {
    const { user_id, product_id, quantity } = call.request;

    if (!user_id || !product_id || !quantity || quantity <= 0) {
      return callback({
        code: GrpcStatus.INVALID_ARGUMENT,
        message: 'Valid user_id, product_id, and positive quantity required',
      });
    }

    try {
      const prodRes = await pool.query('SELECT stock_quantity FROM products WHERE id = $1', [product_id]);
      if (prodRes.rows.length === 0) {
        return callback({ code: GrpcStatus.NOT_FOUND, message: 'Product does not exist' });
      }

      if (prodRes.rows[0].stock_quantity < quantity) {
        return callback({
          code: GrpcStatus.FAILED_PRECONDITION,
          message: `Insufficient stock available for requested quantity`,
        });
      }

      const cartId = await this.getOrCreateCart(user_id);

      await pool.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity)
         VALUES ($1, $2, $3)
         ON CONFLICT (cart_id, product_id)
         DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
        [cartId, product_id, quantity]
      );

      const cart = await this.fetchFormattedCart(user_id, cartId);
      return callback(null, cart);
    } catch (err: any) {
      return callback({ code: GrpcStatus.INTERNAL, message: err.message });
    }
  }

  async getCart(call: any, callback: any) {
    const { user_id } = call.request;
    if (!user_id) {
      return callback({ code: GrpcStatus.INVALID_ARGUMENT, message: 'user_id is required' });
    }

    try {
      const cartId = await this.getOrCreateCart(user_id);
      const cart = await this.fetchFormattedCart(user_id, cartId);
      return callback(null, cart);
    } catch (err: any) {
      return callback({ code: GrpcStatus.INTERNAL, message: err.message });
    }
  }

  async updateCart(call: any, callback: any) {
    const { user_id, product_id, quantity } = call.request;

    if (!user_id || !product_id || quantity === undefined) {
      return callback({ code: GrpcStatus.INVALID_ARGUMENT, message: 'Invalid payload' });
    }

    try {
      const cartId = await this.getOrCreateCart(user_id);

      if (quantity <= 0) {
        await pool.query('DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2', [cartId, product_id]);
      } else {
        const prodRes = await pool.query('SELECT stock_quantity FROM products WHERE id = $1', [product_id]);
        if (prodRes.rows[0].stock_quantity < quantity) {
          return callback({ code: GrpcStatus.FAILED_PRECONDITION, message: 'Requested quantity exceeds stock' });
        }

        await pool.query(
          'UPDATE cart_items SET quantity = $1 WHERE cart_id = $2 AND product_id = $3',
          [quantity, cartId, product_id]
        );
      }

      const cart = await this.fetchFormattedCart(user_id, cartId);
      return callback(null, cart);
    } catch (err: any) {
      return callback({ code: GrpcStatus.INTERNAL, message: err.message });
    }
  }

  async removeFromCart(call: any, callback: any) {
    const { user_id, product_id } = call.request;
    try {
      const cartId = await this.getOrCreateCart(user_id);
      await pool.query('DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2', [cartId, product_id]);
      const cart = await this.fetchFormattedCart(user_id, cartId);
      return callback(null, cart);
    } catch (err: any) {
      return callback({ code: GrpcStatus.INTERNAL, message: err.message });
    }
  }

  async clearCart(call: any, callback: any) {
    const { user_id } = call.request;
    try {
      const cartId = await this.getOrCreateCart(user_id);
      await pool.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
      return callback(null, { success: true });
    } catch (err: any) {
      return callback({ code: GrpcStatus.INTERNAL, message: err.message });
    }
  }
}