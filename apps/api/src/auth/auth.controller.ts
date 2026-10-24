import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AuthService } from "./auth.service.js";
import { type AuthenticatedRequest, SessionGuard } from "./session.guard.js";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, "Decinos tu nombre").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Revisá el email")),
  password: z.string().min(8, "La contraseña tiene que tener al menos 8 caracteres").max(200),
});

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Después de 5 intentos fallidos seguidos, la cuenta se bloquea un minuto (ver AuthService). */
  @Post("login")
  @HttpCode(200)
  async login(@Body(new ZodValidationPipe(loginSchema)) body: z.infer<typeof loginSchema>) {
    const result = await this.auth.login(body.email, body.password);
    if (result.status === "locked") {
      throw new HttpException(
        "Demasiados intentos. Esperá un minuto.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    // Mismo mensaje si falla el email o la contraseña: no revela qué cuentas existen.
    if (result.status === "invalid")
      throw new UnauthorizedException("Email o contraseña incorrectos");
    return { token: result.token, expiresAt: result.expiresAt };
  }

  /** Registro abierto: cualquiera crea su cuenta y después su local. Queda con la sesión iniciada. */
  @Post("register")
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: z.infer<typeof registerSchema>,
  ) {
    const session = await this.auth.register(body.name, body.email, body.password);
    if (!session) {
      throw new ConflictException({
        statusCode: 409,
        message: "Ya hay una cuenta con ese email. Probá ingresar.",
        issues: [{ path: "email", message: "Ya hay una cuenta con ese email" }],
      });
    }
    return session;
  }

  @Post("logout")
  @HttpCode(204)
  @UseGuards(SessionGuard)
  async logout(@Req() request: AuthenticatedRequest) {
    await this.auth.logout(request.sessionToken!);
  }

  @Get("me")
  @UseGuards(SessionGuard)
  me(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
