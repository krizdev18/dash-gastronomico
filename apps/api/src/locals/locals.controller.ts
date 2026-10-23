import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { PrismaService } from "../prisma.service.js";

/** Datos del local para el panel de administración. */
@Controller("locals")
export class LocalsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(":localId")
  @UseGuards(LocalAccessGuard)
  get(@Param("localId") localId: string) {
    return this.prisma.db.local.findUniqueOrThrow({
      where: { id: localId },
      select: {
        id: true,
        slug: true,
        name: true,
        active: true,
        whatsappPhone: true,
        modules: true,
        orderTypes: true,
        branding: true,
        timezone: true,
      },
    });
  }
}
