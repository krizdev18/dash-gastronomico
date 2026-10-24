import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { type AuthenticatedRequest, SessionGuard } from "../auth/session.guard.js";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import {
  type CreateLocalInput,
  createLocalSchema,
  type HoursInput,
  hoursSchema,
  logoSchema,
  type UpdateLocalInput,
  updateLocalSchema,
} from "./locals.schemas.js";
import { LocalsService } from "./locals.service.js";

/** Los ajustes del local los cambian el dueño y el encargado; caja y cocina, no. */
function assertCanManage(request: AuthenticatedRequest, localId: string) {
  const role = request.user?.memberships.find((m) => m.localId === localId)?.role;
  if (role !== "OWNER" && role !== "MANAGER") {
    throw new ForbiddenException("Solo el dueño o el encargado pueden cambiar los ajustes.");
  }
}

/** Alta y ajustes del local, para el panel. */
@Controller("locals")
export class LocalsController {
  constructor(private readonly locals: LocalsService) {}

  /** Mientras escribe el nombre o el link, el panel pregunta si está libre. */
  @Get("slug-disponible")
  @UseGuards(SessionGuard)
  slugAvailability(@Query("slug") slug = "") {
    return this.locals.slugAvailability(String(slug).slice(0, 60));
  }

  /** Quien se registró crea su local y queda como dueño. */
  @Post()
  @UseGuards(SessionGuard)
  create(
    @Body(new ZodValidationPipe(createLocalSchema)) body: CreateLocalInput,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.locals.create(request.user!.id, body);
  }

  @Get(":localId")
  @UseGuards(LocalAccessGuard)
  get(@Param("localId") localId: string) {
    return this.locals.get(localId);
  }

  @Patch(":localId")
  @UseGuards(LocalAccessGuard)
  update(
    @Param("localId") localId: string,
    @Body(new ZodValidationPipe(updateLocalSchema)) body: UpdateLocalInput,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.locals.update(localId, body);
  }

  @Put(":localId/hours")
  @UseGuards(LocalAccessGuard)
  setHours(
    @Param("localId") localId: string,
    @Body(new ZodValidationPipe(hoursSchema)) body: HoursInput,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.locals.setHours(localId, body);
  }

  @Put(":localId/logo")
  @UseGuards(LocalAccessGuard)
  setLogo(
    @Param("localId") localId: string,
    @Body(new ZodValidationPipe(logoSchema)) body: { dataUrl: string },
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.locals.setLogo(localId, body.dataUrl);
  }

  @Delete(":localId/logo")
  @UseGuards(LocalAccessGuard)
  removeLogo(@Param("localId") localId: string, @Req() request: AuthenticatedRequest) {
    assertCanManage(request, localId);
    return this.locals.removeLogo(localId);
  }
}

/** El logo del local para la carta pública (la web lo sirve desde /media/<slug>/logo). */
@Controller("menu/:slug/logo")
export class LocalLogoController {
  constructor(private readonly locals: LocalsService) {}

  @Get()
  async logo(@Param("slug") slug: string, @Res() response: Response) {
    const { bytes, type } = await this.locals.logoBySlug(slug);
    // La URL lleva ?v=<fecha del logo>: si cambia el logo cambia la URL, así que se puede guardar mucho.
    response
      .set({ "content-type": type, "cache-control": "public, max-age=31536000, immutable" })
      .send(bytes);
  }
}
