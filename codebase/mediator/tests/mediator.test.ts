import { describe, it, expect } from 'vitest';
import { mapGrpcToHttpStatus } from '../src/errors';
import { status as GrpcStatus } from '@grpc/grpc-js';

describe('Mediator Error Mapping Unit Tests', () => {
  it('maps gRPC NOT_FOUND to HTTP 404', () => {
    const res = mapGrpcToHttpStatus(GrpcStatus.NOT_FOUND);
    expect(res.status).toBe(404);
    expect(res.code).toBe('NOT_FOUND');
  });

  it('maps gRPC INVALID_ARGUMENT to HTTP 400', () => {
    const res = mapGrpcToHttpStatus(GrpcStatus.INVALID_ARGUMENT);
    expect(res.status).toBe(400);
    expect(res.code).toBe('INVALID_ARGUMENT');
  });

  it('maps gRPC UNAUTHENTICATED to HTTP 401', () => {
    const res = mapGrpcToHttpStatus(GrpcStatus.UNAUTHENTICATED);
    expect(res.status).toBe(401);
    expect(res.code).toBe('UNAUTHENTICATED');
  });

  it('maps gRPC UNAVAILABLE to HTTP 503', () => {
    const res = mapGrpcToHttpStatus(GrpcStatus.UNAVAILABLE);
    expect(res.status).toBe(503);
    expect(res.code).toBe('SERVICE_UNAVAILABLE');
  });
});