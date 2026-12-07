import { status as GrpcStatus } from '@grpc/grpc-js';

export function mapGrpcToHttpStatus(grpcCode: number): { status: number; code: string } {
  switch (grpcCode) {
    case GrpcStatus.INVALID_ARGUMENT:
      return { status: 400, code: 'INVALID_ARGUMENT' };
    case GrpcStatus.UNAUTHENTICATED:
      return { status: 401, code: 'UNAUTHENTICATED' };
    case GrpcStatus.PERMISSION_DENIED:
      return { status: 403, code: 'PERMISSION_DENIED' };
    case GrpcStatus.NOT_FOUND:
      return { status: 404, code: 'NOT_FOUND' };
    case GrpcStatus.ALREADY_EXISTS:
      return { status: 409, code: 'ALREADY_EXISTS' };
    case GrpcStatus.FAILED_PRECONDITION:
      return { status: 400, code: 'FAILED_PRECONDITION' };
    case GrpcStatus.UNAVAILABLE:
      return { status: 503, code: 'SERVICE_UNAVAILABLE' };
    default:
      return { status: 500, code: 'INTERNAL_SERVER_ERROR' };
  }
}