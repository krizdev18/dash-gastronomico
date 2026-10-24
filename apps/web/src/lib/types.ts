// Formas de las respuestas de la API. Los montos llegan como string (Decimal) para no perder precisión.

export type Local = {
  id: string;
  slug: string;
  name: string;
  active: boolean;
  whatsappPhone: string | null;
  timezone: string;
  modules: ("DELIVERY" | "TAKEAWAY" | "DINE_IN" | "RESERVATIONS")[];
  orderTypes: ("DELIVERY" | "TAKEAWAY" | "DINE_IN")[];
  /** Identidad visual de cada local. Todos los campos son opcionales. */
  branding: {
    primaryColor?: string;
    secondaryColor?: string;
    backgroundColor?: string;
    tagline?: string;
    instagram?: string;
    logoUrl?: string | null;
  } | null;
  /** Cómo atiende el agente de WhatsApp. */
  agentSettings: {
    name?: string;
    tone?: string;
    address?: string;
    deliveryInfo?: string;
    closedMessage?: string;
  } | null;
  openingHours: OpeningHours[];
  _count: { products: number };
};

export type Role = "OWNER" | "MANAGER" | "CASHIER" | "KITCHEN";

export type OrderStatus =
  | "RECEIVED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY"
  | "ON_THE_WAY"
  | "DELIVERED"
  | "REJECTED"
  | "CANCELLED";
export type BoardColumn = "pending" | "preparing" | "ready" | "on_the_way" | "delivered";

/** Pedido del tablero (GET /locals/:id/orders). La columna y las acciones las calcula la API con @dash/core. */
export type BoardOrder = {
  id: string;
  number: number;
  type: "DELIVERY" | "TAKEAWAY" | "DINE_IN";
  status: OrderStatus;
  source: "WHATSAPP" | "MENU" | "STAFF";
  deliveryAddress: string | null;
  notes: string | null;
  total: string;
  createdAt: string;
  /** El nombre con el que se hizo el pedido; los de mostrador pueden no tener teléfono. */
  customer: { name: string | null; phone: string | null } | null;
  items: {
    productName: string;
    quantity: number;
    unitPrice: string;
    options: { group: string; option: string; priceDelta: number }[];
    notes: string | null;
  }[];
  column: BoardColumn | null;
  /** Columnas a las que se puede arrastrar. */
  reachableColumns: BoardColumn[];
  allowedTransitions: OrderStatus[];
};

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

// ── Carta online (rutas públicas /menu/<slug>) ──

export type CartaBranding = {
  primaryColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
  tagline?: string;
  logoUrl?: string | null;
  instagram?: string;
  website?: string;
};

export type OpeningHours = { dayOfWeek: number; opensAt: string; closesAt: string };

export type PublicProduct = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: string;
  optionGroups: {
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    options: { id: string; name: string; priceDelta: string }[];
  }[];
};

/** GET /menu/:slug */
export type PublicMenu = {
  local: {
    slug: string;
    name: string;
    whatsappPhone: string | null;
    timezone: string;
    branding: CartaBranding | null;
    orderTypes: ("DELIVERY" | "TAKEAWAY" | "DINE_IN")[];
    openingHours: OpeningHours[];
  };
  categories: { id: string | null; name: string; products: PublicProduct[] }[];
};

/** GET /menu/:slug/orders/:code: lo que ve el cliente de su pedido. */
export type TrackedOrder = {
  number: number;
  type: "DELIVERY" | "TAKEAWAY" | "DINE_IN";
  status: OrderStatus;
  deliveryAddress: string | null;
  notes: string | null;
  total: string;
  createdAt: string;
  customerName: string | null;
  items: {
    productName: string;
    quantity: number;
    unitPrice: string;
    options: { group: string; option: string; priceDelta: number }[];
    notes: string | null;
  }[];
  events: { toStatus: OrderStatus; createdAt: string }[];
};

/** GET /locals/:id/customers?q=… */
export type CustomerMatch = {
  id: string;
  name: string | null;
  phone: string;
  address: string | null;
  /** Cuántos pedidos hizo. */
  orders: number;
};
