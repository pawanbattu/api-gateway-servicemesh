import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';

function loadProto(filename: string) {
  const protoPath = path.resolve(__dirname, `../../proto/${filename}`);
  const packageDefinition = protoLoader.loadSync(protoPath, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  return grpc.loadPackageDefinition(packageDefinition);
}

const authProto = loadProto('auth.proto') as any;
const catalogProto = loadProto('catalog.proto') as any;
const cartProto = loadProto('cart.proto') as any;
const orderProto = loadProto('order.proto') as any;

const AUTH_URL = process.env.AUTH_SERVICE_URL || 'auth-service:50051';
const CATALOG_URL = process.env.CATALOG_SERVICE_URL || 'catalog-service:50054';
const CART_URL = process.env.CART_SERVICE_URL || 'cart-service:50052';
const ORDER_URL = process.env.ORDER_SERVICE_URL || 'order-service:50053';

export const authClient = new authProto.auth.AuthService(AUTH_URL, grpc.credentials.createInsecure());
export const catalogClient = new catalogProto.catalog.CatalogService(CATALOG_URL, grpc.credentials.createInsecure());
export const cartClient = new cartProto.cart.CartService(CART_URL, grpc.credentials.createInsecure());
export const orderClient = new orderProto.order.OrderService(ORDER_URL, grpc.credentials.createInsecure());