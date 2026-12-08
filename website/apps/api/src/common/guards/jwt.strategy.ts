import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DEFAULT_JWT_ACCESS_SECRET } from '../constants/auth.constants';
import type {
  CurrentUserPayload,
  JwtPayload,
} from '../types/jwt-payload.type';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        configService.get<string>('JWT_ACCESS_SECRET') ||
        DEFAULT_JWT_ACCESS_SECRET,
    });
  }

  validate(payload: JwtPayload): CurrentUserPayload {
    if (!payload?.sub || !payload?.email || !payload?.role) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Token xác thực không hợp lệ',
      });
    }

    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }
}
