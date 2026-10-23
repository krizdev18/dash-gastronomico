// Formas de las respuestas de la API. Los montos llegan como string (Decimal) para no perder precisión.

export type Local = {
  id: string;
  slug: string;
  name: string;
  active: boolean;
  whatsappPhone: string | null;
  /** Identidad visual de cada local. Todos los campos son opcionales. */
  branding: {
    primaryColor?: string;
    secondaryColor?: string;
    tagline?: string;
    logoUrl?: string | null;
  } | null;
};

export type Role = "OWNER" | "MANAGER" | "CASHIER" | "KITCHEN";

/** Usuario con sesión, con los locales a los que puede entrar (GET /auth/me). */
export type Me = {
  id: string;
  email: string;
  name: string;
  memberships: { localId: string; role: Role; local: { name: string; slug: string } }[];
};

export type Category = {
  id: string;
  name: string;
  position: number;
  _count: { products: number };
};

export type Option = {
  id: string;
  groupId: string;
  name: string;
  priceDelta: string;
  available: boolean;
  position: number;
};

export type OptionGroup = {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: Option[];
};

export type Product = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: string;
  categoryId: string | null;
  available: boolean;
  stock: number | null;
  position: number;
  optionGroups: OptionGroup[];
};
