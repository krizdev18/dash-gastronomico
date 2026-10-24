import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { hashPassword, needsRehash, Prisma, verifyPassword, type Role } from "@dash/db";
import { PrismaService } from "../prisma.service.js";

const SESSION_DAYS = 30;
// Bloqueo por intentos fallidos seguidos. Vive en la base: vale igual con una o con varias
// instancias de la API, y no frena a varios empleados que entran bien con la misma cuenta.
const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 60_000;

export type LoginResult =
  { status: "ok"; token: string; expiresAt: Date } | { status: "invalid" } | { status: "locked" };

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  memberships: { localId: string; role: Role; local: { name: string; slug: string } }[];
};

/** El token viaja al cliente; en la base solo queda su hash. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

// Hash de una contraseña cualquiera: si el email no existe se verifica contra este,
// así el tiempo de respuesta no revela qué emails tienen cuenta.
let decoyHash: Promise<string> | undefined;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await this.prisma.db.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (user?.lockedUntil && user.lockedUntil > new Date()) return { status: "locked" };

    decoyHash ??= hashPassword(randomBytes(16).toString("hex"));
    const valid = await verifyPassword(password, user?.passwordHash ?? (await decoyHash));
    if (!user) return { status: "invalid" };

    if (!valid) {
      const { failedLogins } = await this.prisma.db.user.update({
        where: { id: user.id },
        data: { failedLogins: { increment: 1 } },
        select: { failedLogins: true },
      });
      if (failedLogins >= MAX_FAILED_LOGINS) {
        await this.prisma.db.user.update({
          where: { id: user.id },
          data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) },
        });
      }
      return { status: "invalid" };
    }

    // Si la contraseña se guardó con parámetros viejos, se aprovecha que la tenemos para actualizarla.
    const passwordHash = needsRehash(user.passwordHash) ? await hashPassword(password) : undefined;
    await this.prisma.db.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null, passwordHash },
    });
    return { status: "ok", ...(await this.createSession(user.id)) };
  }

  /**
   * Alta de un usuario nuevo (el dueño de un local que se registra solo). Queda con la sesión
   * iniciada; después crea su local. Devuelve null si ya hay una cuenta con ese email.
   */
  async register(name: string, email: string, password: string) {
    try {
      const user = await this.prisma.db.user.create({
        data: {
          name,
          email: email.trim().toLowerCase(),
          passwordHash: await hashPassword(password),
        },
      });
      return this.createSession(user.id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return null;
      }
      throw error;
    }
  }

  private async createSession(userId: string) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    await this.prisma.db.session.create({
      data: { tokenHash: hashToken(token), userId, expiresAt },
    });
    return { token, expiresAt };
  }

  async logout(token: string) {
    await this.prisma.db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  /** Usuario de una sesión vigente, con sus sedes; null si el token no sirve. */
  async userFromToken(token: string): Promise<AuthUser | null> {
    const session = await this.prisma.db.session.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        expiresAt: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            memberships: {
              orderBy: { createdAt: "asc" },
              select: { localId: true, role: true, local: { select: { name: true, slug: true } } },
            },
          },
        },
      },
    });
    if (!session) return null;
    if (session.expiresAt <= new Date()) {
      await this.prisma.db.session.delete({ where: { id: session.id } }).catch(() => undefined);
      return null;
    }
    return session.user;
  }
}
