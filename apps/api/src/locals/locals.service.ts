import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { normalizeText } from "@dash/core";
import { Prisma } from "@dash/db";
import { PrismaService } from "../prisma.service.js";
import {
  type CreateLocalInput,
  type HoursInput,
  MAX_LOGO_BYTES,
  slugSchema,
  type UpdateLocalInput,
} from "./locals.schemas.js";

// Lo que arranca un local nuevo: colores neutros y cálidos, y un agente amable. Todo se cambia
// después desde Ajustes.
const DEFAULT_BRANDING = {
  primaryColor: "#c2381f",
  secondaryColor: "#1f3a33",
  backgroundColor: "#f6f2ea",
};
const DEFAULT_TONE = "cálido, cercano, con voseo y breve";

const localSelect = {
  id: true,
  slug: true,
  name: true,
  active: true,
  whatsappPhone: true,
  modules: true,
  orderTypes: true,
  branding: true,
  agentSettings: true,
  timezone: true,
  logoUpdatedAt: true,
  // Para la guía de primeros pasos del panel (¿ya cargó la carta?).
  _count: { select: { products: true } },
  openingHours: {
    orderBy: [{ dayOfWeek: "asc" }, { opensAt: "asc" }],
    select: { dayOfWeek: true, opensAt: true, closesAt: true },
  },
} satisfies Prisma.LocalSelect;

/**
 * Si el local subió su logo, la carta lo pide a la web (/media/<slug>/logo), que lo trae de la
 * API. El ?v= cambia con cada logo nuevo: así nadie ve el viejo guardado en caché.
 */
export function withLogoUrl<T extends { branding: Prisma.JsonValue; logoUpdatedAt: Date | null }>(
  local: T & { slug: string },
) {
  const { logoUpdatedAt, ...rest } = local;
  const branding = (local.branding ?? {}) as Record<string, unknown>;
  if (!logoUpdatedAt) return { ...rest, branding };
  return {
    ...rest,
    branding: { ...branding, logoUrl: `/media/${local.slug}/logo?v=${logoUpdatedAt.getTime()}` },
  };
}

/** Un link de carta libre a partir del nombre: "Kaidō Café" → kaido-cafe (o kaido-cafe-2…). */
async function freeSlug(prisma: PrismaService, name: string) {
  const base =
    normalizeText(name).replace(/ñ/g, "n").replace(/\s+/g, "-").slice(0, 34).replace(/-+$/, "") ||
    "mi-local";
  for (let n = 1; n < 50; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (!slugSchema.safeParse(candidate).success) continue;
    const taken = await prisma.db.local.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

const slugTaken = () =>
  new ConflictException({
    statusCode: 409,
    message: "Ese link ya lo usa otro local.",
    issues: [{ path: "slug", message: "Ese link ya lo usa otro local" }],
  });
const whatsappTaken = () =>
  new ConflictException({
    statusCode: 409,
    message: "Ese WhatsApp ya está en otro local.",
    issues: [{ path: "whatsappPhone", message: "Ese WhatsApp ya está en otro local" }],
  });
/** Si dos guardan el mismo link en el mismo instante, el segundo choca con la restricción única. */
function raceConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
    ? new ConflictException("Ese link o ese WhatsApp lo acaba de tomar otro local. Probá de nuevo.")
    : error;
}

/** Alta y configuración de locales: lo que el dueño arma solo desde el panel. */
@Injectable()
export class LocalsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(localId: string) {
    const local = await this.prisma.db.local.findUniqueOrThrow({
      where: { id: localId },
      select: localSelect,
    });
    return withLogoUrl(local);
  }

  /** ¿Está libre este link? Si no, sugiere uno parecido. */
  async slugAvailability(wanted: string) {
    const parsed = slugSchema.safeParse(wanted);
    if (!parsed.success) {
      return {
        available: false,
        reason: parsed.error.issues[0]!.message,
        suggestion: await freeSlug(this.prisma, wanted),
      };
    }
    const taken = await this.prisma.db.local.findUnique({
      where: { slug: parsed.data },
      select: { id: true },
    });
    return taken
      ? {
          available: false,
          reason: "Ya lo usa otro local",
          suggestion: await freeSlug(this.prisma, wanted),
        }
      : { available: true };
  }

  /** Crea el local de quien se registró: queda como dueño, con su cuenta. */
  async create(userId: string, input: CreateLocalInput) {
    const slug = input.slug ?? (await freeSlug(this.prisma, input.name));
    await this.assertFree({ slug, whatsappPhone: input.whatsappPhone || undefined });
    try {
      const local = await this.prisma.db.local.create({
        data: {
          name: input.name,
          slug,
          whatsappPhone: input.whatsappPhone || null,
          orderTypes: input.orderTypes,
          modules: input.orderTypes,
          branding: DEFAULT_BRANDING,
          agentSettings: { name: input.name, tone: DEFAULT_TONE },
          account: { create: { name: input.name } },
          memberships: { create: { userId, role: "OWNER" } },
        },
        select: { id: true },
      });
      return this.get(local.id);
    } catch (error) {
      throw raceConflict(error);
    }
  }

  /** Ajustes: solo cambia lo que llega; marca y agente se combinan con lo que ya había. */
  async update(localId: string, input: UpdateLocalInput) {
    const current = await this.prisma.db.local.findUniqueOrThrow({
      where: { id: localId },
      select: { branding: true, agentSettings: true },
    });
    await this.assertFree({
      slug: input.slug,
      whatsappPhone: input.whatsappPhone || undefined,
      exceptId: localId,
    });
    try {
      await this.prisma.db.local.update({
        where: { id: localId },
        data: {
          name: input.name,
          slug: input.slug,
          whatsappPhone:
            input.whatsappPhone === undefined ? undefined : input.whatsappPhone || null,
          ...(input.orderTypes ? { orderTypes: input.orderTypes, modules: input.orderTypes } : {}),
          ...(input.branding
            ? { branding: { ...((current.branding ?? {}) as object), ...input.branding } }
            : {}),
          ...(input.agent
            ? { agentSettings: { ...((current.agentSettings ?? {}) as object), ...input.agent } }
            : {}),
        },
      });
    } catch (error) {
      throw raceConflict(error);
    }
    return this.get(localId);
  }

  /** El link y el WhatsApp son únicos: se avisa cuál choca, con un mensaje para el formulario. */
  private async assertFree(check: { slug?: string; whatsappPhone?: string; exceptId?: string }) {
    const notMe = check.exceptId ? { id: { not: check.exceptId } } : {};
    if (
      check.slug &&
      (await this.prisma.db.local.count({ where: { slug: check.slug, ...notMe } }))
    ) {
      throw slugTaken();
    }
    if (
      check.whatsappPhone &&
      (await this.prisma.db.local.count({
        where: { whatsappPhone: check.whatsappPhone, ...notMe },
      }))
    ) {
      throw whatsappTaken();
    }
  }

  async setHours(localId: string, hours: HoursInput) {
    await this.prisma.db.$transaction([
      this.prisma.db.openingHours.deleteMany({ where: { localId } }),
      this.prisma.db.openingHours.createMany({ data: hours.map((h) => ({ ...h, localId })) }),
    ]);
    return this.get(localId);
  }

  async setLogo(localId: string, dataUrl: string) {
    const [, type, base64] = /^data:(image\/[a-z]+);base64,(.+)$/.exec(dataUrl)!;
    const bytes = Buffer.from(base64!, "base64");
    if (bytes.length > MAX_LOGO_BYTES) {
      throw new BadRequestException("El logo es muy pesado: probá con una imagen más chica.");
    }
    await this.prisma.db.local.update({
      where: { id: localId },
      data: { logo: bytes, logoType: type, logoUpdatedAt: new Date() },
    });
    return this.get(localId);
  }

  async removeLogo(localId: string) {
    await this.prisma.db.local.update({
      where: { id: localId },
      data: { logo: null, logoType: null, logoUpdatedAt: null },
    });
    return this.get(localId);
  }

  /** El logo para la carta pública. */
  async logoBySlug(slug: string) {
    const local = await this.prisma.db.local.findFirst({
      where: { slug, active: true },
      select: { logo: true, logoType: true },
    });
    if (!local?.logo || !local.logoType) throw new NotFoundException("Sin logo");
    return { bytes: Buffer.from(local.logo), type: local.logoType };
  }
}
