import { cookies, headers } from "next/headers";

// La sesión vive en una cookie httpOnly: el navegador la manda sola y JavaScript no la puede leer.
// La web la reenvía a la API como `Authorization: Bearer`, y la API es la que valida.
export const SESSION_COOKIE = "apunto_session";

export async function getSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** Solo desde una Server Action. */
export async function setSessionCookie(token: string, expiresAt: string) {
  // `secure` según cómo llegó el pedido: en Vercel siempre es HTTPS; en local (http://localhost)
  // algunos navegadores descartan las cookies `secure`, aunque la web corra en modo producción.
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: https,
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

/** Solo desde una Server Action. */
export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}
