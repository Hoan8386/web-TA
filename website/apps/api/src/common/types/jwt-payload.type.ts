import type { UserRole } from '@vocab/shared';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export interface CurrentUserPayload {
  id: string;
  email: string;
  role: UserRole;
}
