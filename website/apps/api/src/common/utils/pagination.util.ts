import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import type { PaginationMeta } from '@vocab/shared';

export const PAGINATED_RESPONSE_MARKER = Symbol('PAGINATED_RESPONSE');

export interface PaginatedResult<T> {
  [PAGINATED_RESPONSE_MARKER]: true;
  data: T;
  meta: PaginationMeta;
}

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number,
): PaginationMeta {
  const safeLimit = Math.max(1, limit);
  const safePage = Math.max(1, page);
  const safeTotal = Math.max(0, total);
  return {
    page: safePage,
    limit: safeLimit,
    total: safeTotal,
    totalPages: Math.ceil(safeTotal / safeLimit),
  };
}

export function paginatedResponse<T>(
  data: T,
  meta: PaginationMeta,
): PaginatedResult<T> {
  return {
    [PAGINATED_RESPONSE_MARKER]: true,
    data,
    meta,
  };
}

export function isPaginatedResult(value: unknown): value is PaginatedResult<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    PAGINATED_RESPONSE_MARKER in value
  );
}
