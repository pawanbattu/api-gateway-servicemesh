import { status as GrpcStatus } from '@grpc/grpc-js';
import { pool } from './db';

export class CatalogService {
  async listProducts(call: any, callback: any) {
    const { category } = call.request;
    try {
      let query = 'SELECT * FROM products';
      const params: any[] = [];

      if (category && category.trim() !== '') {
        query += ' WHERE LOWER(category) = LOWER($1)';
        params.push(category);
      }

      query += ' ORDER BY name ASC';
      const result = await pool.query(query, params);

      const products = result.rows.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        price: parseFloat(row.price),
        category: row.category,
        image_url: row.image_url,
        stock_quantity: row.stock_quantity,
        stock_status: row.stock_status,
      }));

      return callback(null, { products });
    } catch (err: any) {
      return callback({
        code: GrpcStatus.INTERNAL,
        message: 'Failed to fetch catalog: ' + err.message,
      });
    }
  }

  async getProduct(call: any, callback: any) {
    const { id } = call.request;

    if (!id) {
      return callback({
        code: GrpcStatus.INVALID_ARGUMENT,
        message: 'Product ID is required',
      });
    }

    try {
      const result = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        return callback({
          code: GrpcStatus.NOT_FOUND,
          message: `Product with ID ${id} not found`,
        });
      }

      const row = result.rows[0];
      return callback(null, {
        product: {
          id: row.id,
          name: row.name,
          description: row.description,
          price: parseFloat(row.price),
          category: row.category,
          image_url: row.image_url,
          stock_quantity: row.stock_quantity,
          stock_status: row.stock_status,
        },
      });
    } catch (err: any) {
      return callback({
        code: GrpcStatus.INTERNAL,
        message: 'Failed to fetch product details: ' + err.message,
      });
    }
  }
}