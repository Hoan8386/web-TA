import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { ApiResponse } from '@vocab/shared';
import { map, Observable } from 'rxjs';
import { isPaginatedResult } from '../utils/pagination.util';

@Injectable()
export class ResponseInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((payload: unknown): ApiResponse<T> => {
        if (isPaginatedResult(payload)) {
          return {
            success: true,
            data: payload.data as T,
            meta: payload.meta,
          };
        }

        if (
          typeof payload === 'object' &&
          payload !== null &&
          'success' in payload &&
          (payload as { success?: unknown }).success === true &&
          'data' in payload
        ) {
          return payload as ApiResponse<T>;
        }

        return {
          success: true,
          data: (payload === undefined ? null : payload) as T,
        };
      }),
    );
  }
}
