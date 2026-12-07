import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { status as GrpcStatus } from '@grpc/grpc-js';
import { pool } from './db';

const JWT_SECRET = 'devday-jwt-secret-key-2026';

export class AuthService {
  async register(call: any, callback: any) {
    const { name, email, password } = call.request;

    if (!name || !email || !password) {
      return callback({
        code: GrpcStatus.INVALID_ARGUMENT,
        message: 'Name, email, and password are required',
      });
    }

    try {
      const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        return callback({
          code: GrpcStatus.ALREADY_EXISTS,
          message: 'User with this email already exists',
        });
      }

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);

      const result = await pool.query(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
        [name, email, passwordHash]
      );

      const user = result.rows[0];
      const token = jwt.sign({ userId: user.id, email: user.email, key: "frontend-web-app" }, JWT_SECRET, { expiresIn: '24h' });
      console.log(`[DEBUG] Signing token with secret: "${JWT_SECRET}"`);
      return callback(null, {
        user_id: user.id,
        name: user.name,
        email: user.email,
        token,
      });
    } catch (err: any) {
      return callback({
        code: GrpcStatus.INTERNAL,
        message: 'Database error during registration: ' + err.message,
      });
    }
  }

  async login(call: any, callback: any) {
    const { email, password } = call.request;

    if (!email || !password) {
      return callback({
        code: GrpcStatus.INVALID_ARGUMENT,
        message: 'Email and password are required',
      });
    }

    try {
      const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      if (result.rows.length === 0) {
        return callback({
          code: GrpcStatus.UNAUTHENTICATED,
          message: 'Invalid email or password',
        });
      }

      const user = result.rows[0];
      const isMatch = await bcrypt.compare(password, user.password_hash);

      if (!isMatch) {
        return callback({
          code: GrpcStatus.UNAUTHENTICATED,
          message: 'Invalid email or password',
        });
      }

      const token = jwt.sign({ userId: user.id, email: user.email, key: "frontend-web-app" }, JWT_SECRET, { expiresIn: '24h' });

      return callback(null, {
        user_id: user.id,
        name: user.name,
        email: user.email,
        token,
      });
    } catch (err: any) {
      return callback({
        code: GrpcStatus.INTERNAL,
        message: 'Database error during login: ' + err.message,
      });
    }
  }
}