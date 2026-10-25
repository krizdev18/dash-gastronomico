import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { z } from "zod";
import type { AuthenticatedRequest } from "../auth/session.guard.js";
import { assertCanManage } from "../common/can-manage.js";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import {
  type CreateAreaInput,
  createAreaSchema,
  type CreateTableInput,
  createTableSchema,
  openTableSchema,
  type PlaceTableInput,
  placeTableSchema,
  tableStatusSchema,
  type UpdateAreaInput,
  updateAreaSchema,
  type UpdateTableInput,
  updateTableSchema,
} from "./tables.schemas.js";
import { TablesService } from "./tables.service.js";

/**
 * El salón del local. Cómo está armado (sectores, mesas y dónde va cada una) lo cambian el dueño y
 * el encargado; abrir, marcar y cerrar mesas, cualquiera del local.
 */
@Controller("locals/:localId")
@UseGuards(LocalAccessGuard)
export class TablesController {
  constructor(private readonly tables: TablesService) {}

  @Get("tables")
  floor(@Param("localId") localId: string) {
    return this.tables.floor(localId);
  }

  @Get("tables/:tableId")
  table(@Param("localId") localId: string, @Param("tableId") tableId: string) {
    return this.tables.table(localId, tableId);
  }

  // ── Armado del salón ──

  @Post("table-areas")
  createArea(
    @Param("localId") localId: string,
    @Body(new ZodValidationPipe(createAreaSchema)) body: CreateAreaInput,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.tables.createArea(localId, body);
  }

  @Patch("table-areas/:areaId")
  updateArea(
    @Param("localId") localId: string,
    @Param("areaId") areaId: string,
    @Body(new ZodValidationPipe(updateAreaSchema)) body: UpdateAreaInput,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.tables.updateArea(localId, areaId, body);
  }

  @Delete("table-areas/:areaId")
  @HttpCode(204)
  deleteArea(
    @Param("localId") localId: string,
    @Param("areaId") areaId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.tables.deleteArea(localId, areaId);
  }

  @Post("tables")
  createTable(
    @Param("localId") localId: string,
    @Body(new ZodValidationPipe(createTableSchema)) body: CreateTableInput,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.tables.createTable(localId, body);
  }

  @Patch("tables/:tableId")
  updateTable(
    @Param("localId") localId: string,
    @Param("tableId") tableId: string,
    @Body(new ZodValidationPipe(updateTableSchema)) body: UpdateTableInput,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.tables.updateTable(localId, tableId, body);
  }

  /** Arrastrar la mesa en el editor del salón. */
  @Post("tables/:tableId/place")
  @HttpCode(200)
  placeTable(
    @Param("localId") localId: string,
    @Param("tableId") tableId: string,
    @Body(new ZodValidationPipe(placeTableSchema)) body: PlaceTableInput,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.tables.placeTable(localId, tableId, body);
  }

  @Delete("tables/:tableId")
  @HttpCode(204)
  deleteTable(
    @Param("localId") localId: string,
    @Param("tableId") tableId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    assertCanManage(request, localId);
    return this.tables.deleteTable(localId, tableId);
  }

  // ── El día a día ──

  @Post("tables/:tableId/open")
  open(
    @Param("localId") localId: string,
    @Param("tableId") tableId: string,
    @Body(new ZodValidationPipe(openTableSchema)) body: z.infer<typeof openTableSchema>,
  ) {
    return this.tables.open(localId, tableId, body.guests);
  }

  @Post("tables/:tableId/status")
  @HttpCode(200)
  setStatus(
    @Param("localId") localId: string,
    @Param("tableId") tableId: string,
    @Body(new ZodValidationPipe(tableStatusSchema)) body: z.infer<typeof tableStatusSchema>,
  ) {
    return this.tables.setStatus(localId, tableId, body.status);
  }

  @Post("tables/:tableId/close")
  @HttpCode(200)
  close(
    @Param("localId") localId: string,
    @Param("tableId") tableId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.tables.close(localId, tableId, { userId: request.user!.id });
  }
}
