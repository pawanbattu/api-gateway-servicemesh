import './tracing'; // MUST be line 1 to hook Node.js modules before Fastify/gRPC load
import path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { AuthService } from './auth.service';

const PROTO_PATH = path.resolve(__dirname, '../../../proto/auth.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;
const authProto = protoDescriptor.auth;

const server = new grpc.Server();
const authService = new AuthService();

server.addService(authProto.AuthService.service, {
  Register: authService.register.bind(authService),
  Login: authService.login.bind(authService),
});

const PORT = process.env.PORT || '50051';
server.bindAsync(`0.0.0.0:${PORT}`, grpc.ServerCredentials.createInsecure(), (err, boundPort) => {
  if (err) {
    console.error('Failed to bind Auth gRPC service:', err);
    process.exit(1);
  }
  console.log(`Auth Service gRPC running on port ${boundPort}`);
});