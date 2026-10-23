import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { type AuthUser, AuthService } from "./auth.service.js";

export type AuthenticatedRequest = Request & { user?: AuthUser; sessionToken?: string };

export function bearerToken(request: Request): string | undefined {
  const [scheme, token] = request.headers.authorization?.split(" ") ?? [];
  return scheme === "Bearer" && token ? token : undefined;
}

/** Exige una sesión vigente (header `Authorization: Bearer <token>`) y deja el usuario en el request. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(request);
    const user = token ? await this.auth.userFromToken(token) : null;
    if (!user) throw new UnauthorizedException("Iniciá sesión para continuar");
    request.user = user;
    request.sessionToken = token;
    return true;
  }
}
