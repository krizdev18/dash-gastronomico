import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma.service.js";
import type {
  CreateOption,
  CreateOptionGroup,
  UpdateOption,
  UpdateOptionGroup,
} from "./menu.schemas.js";

const withOptions = { options: { orderBy: { position: "asc" } } } as const;

@Injectable()
export class OptionGroupsService {
  constructor(private readonly prisma: PrismaService) {}

  list(localId: string) {
    return this.prisma.db.optionGroup.findMany({
      where: { localId },
      orderBy: { name: "asc" },
      include: withOptions,
    });
  }

  create(localId: string, { options, ...data }: CreateOptionGroup) {
    return this.prisma.db.optionGroup.create({
      data: {
        ...data,
        localId,
        options: {
          create: options.map((option, i) => ({ ...option, position: option.position ?? i })),
        },
      },
      include: withOptions,
    });
  }

  async update(localId: string, id: string, data: UpdateOptionGroup) {
    const current = await this.prisma.db.optionGroup.findUniqueOrThrow({ where: { id, localId } });
    if ((data.minSelect ?? current.minSelect) > (data.maxSelect ?? current.maxSelect)) {
      throw new BadRequestException("minSelect no puede ser mayor que maxSelect");
    }
    return this.prisma.db.optionGroup.update({
      where: { id, localId },
      data,
      include: withOptions,
    });
  }

  /** Se borra de todos los productos que lo usan. Los pedidos ya hechos no cambian. */
  async remove(localId: string, id: string) {
    await this.prisma.db.optionGroup.delete({ where: { id, localId } });
  }

  async addOption(localId: string, groupId: string, data: CreateOption) {
    const group = await this.prisma.db.optionGroup.findUniqueOrThrow({
      where: { id: groupId, localId },
      select: { _count: { select: { options: true } } },
    });
    return this.prisma.db.option.create({
      data: { ...data, position: data.position ?? group._count.options, groupId },
    });
  }

  updateOption(localId: string, groupId: string, id: string, data: UpdateOption) {
    return this.prisma.db.option.update({ where: { id, groupId, group: { localId } }, data });
  }

  async removeOption(localId: string, groupId: string, id: string) {
    await this.prisma.db.option.delete({ where: { id, groupId, group: { localId } } });
  }
}
