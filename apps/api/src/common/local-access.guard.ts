import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Request } from "express";
import { PrismaService } from "../prisma.service.js";

/**
 * Protege las rutas `/locals/:localId/...`: verifica que el local exista.
 * Cuando haya login, acá se va a chequear además que el usuario pertenezca a ese local.
 */
@Injectable()
export class LocalAccessGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { localId } = context.switchToHttp().getRequest<Request<{ localId: string }>>().params;
    const local = await this.prisma.db.local.findUnique({
      where: { id: localId },
      select: { id: true },
    });
    if (!local) throw new NotFoundException("Local no encontrado");
    return true;
  }
}
