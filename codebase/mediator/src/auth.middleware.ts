import { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'devday-jwt-secret-key-2026';

export interface AuthenticatedUser {
  userId: string;
  email: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthenticatedUser;
    requestId?: string;
  }
}

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Missing or malformed Bearer authorization token',
      },
    });
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    request.user = {
      userId: decoded.userId,
      email: decoded.email,
    };
  } catch (err) {
    return reply.status(401).send({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Invalid or expired authentication token',
      },
    });
  }
}