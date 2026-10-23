import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { type AuthenticatedRequest, SessionGuard } from "../auth/session.guard.js";

/**
 * Protege las rutas `/locals/:localId/...`: exige sesión (401) y una membresía en ese local.
 * Sin membresía responde 404, igual que si el local no existiera: no revela qué locales hay.
 */
@Injectable()
export class LocalAccessGuard implements CanActivate {
  constructor(private readonly session: SessionGuard) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    await this.session.canActivate(context);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const localId = request.params.localId;
    if (!request.user?.memberships.some((membership) => membership.localId === localId)) {
      throw new NotFoundException("Local no encontrado");
    }
    return true;
  }
}
