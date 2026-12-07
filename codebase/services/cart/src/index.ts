import './tracing'; // MUST be line 1 to hook Node.js modules before Fastify/gRPC load
import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { CartService } from './cart.service';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/cart.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;
const cartProto = protoDescriptor.cart;

const server = new grpc.Server();
const cartService = new CartService();

server.addService(cartProto.CartService.service, {
  AddToCart: cartService.addToCart.bind(cartService),
  GetCart: cartService.getCart.bind(cartService),
  UpdateCart: cartService.updateCart.bind(cartService),
  RemoveFromCart: cartService.removeFromCart.bind(cartService),
  ClearCart: cartService.clearCart.bind(cartService),
});

const PORT = process.env.PORT || '50052';
server.bindAsync(`0.0.0.0:${PORT}`, grpc.ServerCredentials.createInsecure(), (err, boundPort) => {
  if (err) {
    console.error('Failed to bind Cart Service:', err);
    process.exit(1);
  }
  console.log(`Cart Service running on port ${boundPort}`);
});