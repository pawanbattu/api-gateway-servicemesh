import './tracing'; // MUST be line 1 to hook Node.js modules before Fastify/gRPC load
import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { CatalogService } from './catalog.service';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/catalog.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;
const catalogProto = protoDescriptor.catalog;

const server = new grpc.Server();
const catalogService = new CatalogService();

server.addService(catalogProto.CatalogService.service, {
  ListProducts: catalogService.listProducts.bind(catalogService),
  GetProduct: catalogService.getProduct.bind(catalogService),
});

const PORT = process.env.PORT || '50054';
server.bindAsync(`0.0.0.0:${PORT}`, grpc.ServerCredentials.createInsecure(), (err, boundPort) => {
  if (err) {
    console.error('Failed to bind Catalog Service:', err);
    process.exit(1);
  }
  console.log(`Catalog Service running on port ${boundPort}`);
});