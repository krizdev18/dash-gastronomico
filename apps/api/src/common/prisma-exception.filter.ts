import { type ArgumentsHost, Catch } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import { Prisma } from "@dash/db";
import type { Response } from "express";

// Errores de Prisma que son culpa del pedido y no del servidor.
const KNOWN_ERRORS: Record<string, { status: number; message: string }> = {
  P2025: { status: 404, message: "No encontrado" },
  P2002: { status: 409, message: "Ya existe un registro con esos datos" },
  P2003: { status: 409, message: "El registro está referenciado por otros datos" },
};

/** Traduce errores conocidos de Prisma a respuestas HTTP; el resto sigue el manejo por defecto de Nest (500). */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const known = KNOWN_ERRORS[error.code];
    if (!known) return super.catch(error, host);
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(known.status)
      .json({ statusCode: known.status, message: known.message });
  }
}
