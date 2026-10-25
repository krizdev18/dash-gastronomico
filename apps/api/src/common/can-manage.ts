import { ForbiddenException } from "@nestjs/common";
import type { AuthenticatedRequest } from "../auth/session.guard.js";

/** Los ajustes del local (y cómo está armado el salón) los cambian el dueño y el encargado. */
export function assertCanManage(request: AuthenticatedRequest, localId: string) {
  const role = request.user?.memberships.find((m) => m.localId === localId)?.role;
  if (role !== "OWNER" && role !== "MANAGER") {
    throw new ForbiddenException("Solo el dueño o el encargado pueden cambiar los ajustes.");
  }
}
