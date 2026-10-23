import {
  Body,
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
