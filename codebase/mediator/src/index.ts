import './tracing'; // MUST be line 1 to hook Node.js modules before Fastify/gRPC load
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { v4 as uuidv4 } from 'uuid';
import * as grpc from '@grpc/grpc-js';
import { trace } from '@opentelemetry/api';
import { authClient, catalogClient, cartClient, orderClient } from './clients';
import { authenticate } from './auth.middleware';
import { mapGrpcToHttpStatus } from './errors';
import { logRequest } from './logger';

const fastify = Fastify({ logger: false });

fastify.register(cors, {
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
});

// Attach Request ID and Logging Hook
fastify.addHook('onRequest', async (request) => {
  const reqId = (request.headers['x-correlation-id'] as string) || uuidv4();
  request.requestId = reqId;
});

fastify.addHook('onResponse', async (request, reply) => {
  const duration = reply.getResponseTime();
  logRequest(request.requestId || '', request.method, request.url, reply.statusCode, duration);
});

// Helper for Promisified gRPC execution
export function executeGrpc<T>(clientMethod: Function, payload: any, correlationId: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const activeSpan = trace.getActiveSpan();
    
    // Log payload as span attributes
    if (activeSpan) {
      activeSpan.setAttribute('grpc.request.payload', JSON.stringify(payload));
    }

    const metadata = new grpc.Metadata();
    metadata.set('x-correlation-id', correlationId);

    clientMethod(payload, metadata, { deadline: new Date(Date.now() + 5000) }, (err: any, response: T) => {
      if (err) {
        activeSpan?.recordException(err);
        return reject(err);
      }
      if (activeSpan) {
        activeSpan.setAttribute('grpc.response.payload', JSON.stringify(response));
      }
      resolve(response);
    });
  });
}

// Health Checks
fastify.get('/health', async () => ({ status: 'UP', service: 'mediator' }));

fastify.get('/ready', async (request, reply) => {
  return reply.status(200).send({ status: 'READY', dependencies: ['auth', 'catalog', 'cart', 'order', 'postgres'] });
});

// Auth Routes
fastify.post('/register', async (request, reply) => {
  const { name, email, password, confirmPassword } = request.body as any || {};

  if (password !== confirmPassword) {
    return reply.status(400).send({
      error: { code: 'INVALID_ARGUMENT', message: 'Passwords do not match' },
    });
  }

  try {
    const res = await executeGrpc<any>(
      authClient.Register.bind(authClient),
      { name, email, password },
      request.requestId!
    );
    return reply.status(201).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

fastify.post('/login', async (request, reply) => {
  const { email, password } = request.body as any || {};
  try {
    const res = await executeGrpc<any>(
      authClient.Login.bind(authClient),
      { email, password },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

// Catalog Routes
fastify.get('/products', async (request, reply) => {
  const { category } = request.query as any || {};
  try {
    const res = await executeGrpc<any>(
      catalogClient.ListProducts.bind(catalogClient),
      { category: category || '' },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

fastify.get('/products/:id', async (request, reply) => {
  const { id } = request.params as any;
  try {
    const res = await executeGrpc<any>(
      catalogClient.GetProduct.bind(catalogClient),
      { id },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

// Cart Routes (Protected)
fastify.get('/cart', { preHandler: [authenticate] }, async (request, reply) => {
  const userId = request.user!.userId;
  try {
    const res = await executeGrpc<any>(
      cartClient.GetCart.bind(cartClient),
      { user_id: userId },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

fastify.post('/cart', { preHandler: [authenticate] }, async (request, reply) => {
  const { productId, quantity } = request.body as any || {};
  const userId = request.user!.userId;

  try {
    const res = await executeGrpc<any>(
      cartClient.AddToCart.bind(cartClient),
      { user_id: userId, product_id: productId, quantity: Number(quantity) },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

fastify.put('/cart/:productId', { preHandler: [authenticate] }, async (request, reply) => {
  const { productId } = request.params as any;
  const { quantity } = request.body as any || {};
  const userId = request.user!.userId;

  try {
    const res = await executeGrpc<any>(
      cartClient.UpdateCart.bind(cartClient),
      { user_id: userId, product_id: productId, quantity: Number(quantity) },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

fastify.delete('/cart/:productId', { preHandler: [authenticate] }, async (request, reply) => {
  const { productId } = request.params as any;
  const userId = request.user!.userId;

  try {
    const res = await executeGrpc<any>(
      cartClient.RemoveFromCart.bind(cartClient),
      { user_id: userId, product_id: productId },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

// Checkout & Order Routes (Protected)
fastify.post('/orders', { preHandler: [authenticate] }, async (request, reply) => {
  const { shippingAddress } = request.body as any || {};
  const userId = request.user!.userId;

  if (!shippingAddress) {
    return reply.status(400).send({
      error: { code: 'INVALID_ARGUMENT', message: 'Shipping address is required' },
    });
  }

  try {
    // Step 1: Obtain user cart
    const cartRes = await executeGrpc<any>(
      cartClient.GetCart.bind(cartClient),
      { user_id: userId },
      request.requestId!
    );

    if (!cartRes.items || cartRes.items.length === 0) {
      return reply.status(400).send({
        error: { code: 'FAILED_PRECONDITION', message: 'Cannot checkout with an empty cart' },
      });
    }

    // Step 2: Map items for order execution
    const orderItems = cartRes.items.map((item: any) => ({
      product_id: item.product_id,
      product_name: item.product_name,
      unit_price: item.price,
      quantity: item.quantity,
    }));

    // Step 3: Create Order via Order Service
    const orderRes = await executeGrpc<any>(
      orderClient.CreateOrder.bind(orderClient),
      {
        user_id: userId,
        shipping_address: shippingAddress,
        items: orderItems,
      },
      request.requestId!
    );

    // Step 4: Clear Cart after successful order placement
    await executeGrpc<any>(
      cartClient.ClearCart.bind(cartClient),
      { user_id: userId },
      request.requestId!
    );

    return reply.status(201).send(orderRes);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

fastify.get('/orders', { preHandler: [authenticate] }, async (request, reply) => {
  const userId = request.user!.userId;

  try {
    const res = await executeGrpc<any>(
      orderClient.ListOrders.bind(orderClient),
      { user_id: userId },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

fastify.get('/orders/:id', { preHandler: [authenticate] }, async (request, reply) => {
  const { id } = request.params as any;
  const userId = request.user!.userId;

  try {
    const res = await executeGrpc<any>(
      orderClient.GetOrderDetails.bind(orderClient),
      { order_id: id, user_id: userId },
      request.requestId!
    );
    return reply.status(200).send(res);
  } catch (err: any) {
    const mapped = mapGrpcToHttpStatus(err.code);
    return reply.status(mapped.status).send({ error: { code: mapped.code, message: err.details || err.message } });
  }
});

const PORT = parseInt(process.env.PORT || '8080', 10);
fastify.listen({ port: PORT, host: '0.0.0.0' }, (err, address) => {
  if (err) {
    console.error('Failed to start Mediator:', err);
    process.exit(1);
  }
  console.log(`Service Mediator listening on ${address}`);
});