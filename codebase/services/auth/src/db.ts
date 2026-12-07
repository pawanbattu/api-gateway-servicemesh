import { Pool } from 'pg';

export const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'postgres',
  port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
  database: process.env.POSTGRES_DB || 'devday_ecommerce',
  user: process.env.POSTGRES_USER || 'devday',
  password: process.env.POSTGRES_PASSWORD || 'devday',
  max: 10,
  idleTimeoutMillis: 30000,
});