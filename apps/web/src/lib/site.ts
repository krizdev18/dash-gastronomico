// Datos públicos de Platón: los usan la portada, el pie de página y la política de privacidad.
// Lo que esté vacío no se muestra (así no aparecen datos inventados). Para completar:
// - email: "hola@holaplaton.com"
// - whatsapp: solo dígitos con código de país, como lo usa wa.me: "5491155551234"
// - instagram: el usuario sin la arroba: "platon.app"

export const SITE = {
  name: "Platón",
  tagline: "Tu local, al toque.",
  /** Año del © del pie (fijo: la portada es estática y Next no deja usar la fecha al prerenderizar). */
  year: 2026,
  contact: {
    email: "",
    whatsapp: "",
    instagram: "",
  },
  /** Fecha de la última versión de la política de privacidad y cookies. */
  privacyUpdated: "25 de octubre de 2026",
};

export type ContactLink = {
  label: string;
  value: string;
  href: string;
  kind: "email" | "whatsapp" | "instagram";
};

/** Los canales de contacto que están cargados, listos para mostrar. */
export function contactLinks(): ContactLink[] {
  const { email, whatsapp, instagram } = SITE.contact;
  const links: ContactLink[] = [];
  if (whatsapp) {
    links.push({
      kind: "whatsapp",
      label: "WhatsApp",
      value: `+${whatsapp}`,
      href: `https://wa.me/${whatsapp}?text=${encodeURIComponent("¡Hola! Quiero saber más de Platón para mi local.")}`,
    });
  }
  if (email) links.push({ kind: "email", label: "Email", value: email, href: `mailto:${email}` });
  if (instagram) {
    links.push({
      kind: "instagram",
      label: "Instagram",
      value: `@${instagram}`,
      href: `https://instagram.com/${instagram}`,
    });
  }
  return links;
}
