import './tracing'; // MUST be line 1 to hook Node.js modules before Fastify/gRPC load
import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { OrderService } from './order.service';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/order.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;
const orderProto = protoDescriptor.order;

const server = new grpc.Server();
const orderService = new OrderService();

server.addService(orderProto.OrderService.service, {
  CreateOrder: orderService.createOrder.bind(orderService),
  ListOrders: orderService.listOrders.bind(orderService),
  GetOrderDetails: orderService.getOrderDetails.bind(orderService),
});

const PORT = process.env.PORT || '50053';
server.bindAsync(`0.0.0.0:${PORT}`, grpc.ServerCredentials.createInsecure(), (err, boundPort) => {
  if (err) {
    console.error('Failed to bind Order Service:', err);
    process.exit(1);
  }
  console.log(`Order Service running on port ${boundPort}`);
});