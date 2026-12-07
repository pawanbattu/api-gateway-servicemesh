import { status as GrpcStatus } from '@grpc/grpc-js';
import { pool } from './db';

export class OrderService {
  async createOrder(call: any, callback: any) {
    const { user_id, shipping_address, items } = call.request;

    if (!user_id || !shipping_address || !items || items.length === 0) {
      return callback({
        code: GrpcStatus.INVALID_ARGUMENT,
        message: 'Order user, shipping address, and items are required',
      });
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      let grandTotal = 0;
      for (const item of items) {
        grandTotal += item.unit_price * item.quantity;
      }

      const orderRes = await client.query(
        `INSERT INTO orders (user_id, shipping_address, status, grand_total)
         VALUES ($1, $2, 'PLACED', $3)
         RETURNING id, status, grand_total`,
        [user_id, shipping_address, grandTotal]
      );

      const order = orderRes.rows[0];

      for (const item of items) {
        const itemTotal = item.unit_price * item.quantity;
        await client.query(
          `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, item_total)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [order.id, item.product_id, item.product_name, item.quantity, item.unit_price, itemTotal]
        );

        await client.query(
          `UPDATE products 
           SET stock_quantity = stock_quantity - $1 
           WHERE id = $2 AND stock_quantity >= $1`,
          [item.quantity, item.product_id]
        );
      }

      await client.query('COMMIT');

      return callback(null, {
        order_id: order.id,
        status: order.status,
        grand_total: parseFloat(order.grand_total),
      });
    } catch (err: any) {
      await client.query('ROLLBACK');
      return callback({
        code: GrpcStatus.INTERNAL,
        message: 'Failed to complete order creation: ' + err.message,
      });
    } finally {
      client.release();
    }
  }

  async listOrders(call: any, callback: any) {
    const { user_id } = call.request;

    if (!user_id) {
      return callback({ code: GrpcStatus.INVALID_ARGUMENT, message: 'user_id is required' });
    }

    try {
      const result = await pool.query(
        'SELECT id, status, grand_total, created_at FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
        [user_id]
      );

      const orders = result.rows.map((row) => ({
        order_id: row.id,
        status: row.status,
        grand_total: parseFloat(row.grand_total),
        created_at: row.created_at.toISOString(),
      }));

      return callback(null, { orders });
    } catch (err: any) {
      return callback({ code: GrpcStatus.INTERNAL, message: err.message });
    }
  }

  async getOrderDetails(call: any, callback: any) {
    const { order_id, user_id } = call.request;

    if (!order_id || !user_id) {
      return callback({ code: GrpcStatus.INVALID_ARGUMENT, message: 'order_id and user_id required' });
    }

    try {
      const orderRes = await pool.query(
        'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
        [order_id, user_id]
      );

      if (orderRes.rows.length === 0) {
        return callback({ code: GrpcStatus.NOT_FOUND, message: 'Order not found' });
      }

      const order = orderRes.rows[0];

      const itemsRes = await pool.query(
        'SELECT product_id, product_name, quantity, unit_price, item_total FROM order_items WHERE order_id = $1',
        [order_id]
      );

      const items = itemsRes.rows.map((row) => ({
        product_id: row.product_id,
        product_name: row.product_name,
        quantity: row.quantity,
        unit_price: parseFloat(row.unit_price),
        item_total: parseFloat(row.item_total),
      }));

      return callback(null, {
        order_id: order.id,
        user_id: order.user_id,
        shipping_address: order.shipping_address,
        status: order.status,
        grand_total: parseFloat(order.grand_total),
        created_at: order.created_at.toISOString(),
        items,
      });
    } catch (err: any) {
      return callback({ code: GrpcStatus.INTERNAL, message: err.message });
    }
  }
}