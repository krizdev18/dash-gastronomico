import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

// Parámetros de scrypt de la lista de OWASP. N=2^15, r=8, p=3 es equivalente en seguridad a
// N=2^17, r=8, p=1, pero usa 32 MB por hash en vez de 128 MB: con varios logins a la vez
// (o en una función serverless) la variante de 128 MB se quedaba sin memoria.
// Los parámetros quedan guardados en cada hash: los viejos siguen validando y se actualizan
// en el próximo ingreso (ver needsRehash).
const PARAMS = { N: 2 ** 15, r: 8, p: 3 };
const KEY_LENGTH = 64;
const maxmem = (N: number, r: number) => 256 * N * r; // memoria que necesita scrypt, con margen

/** Devuelve "scrypt$N$r$p$sal$hash" (sal y hash en base64). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, KEY_LENGTH, {
    ...PARAMS,
    maxmem: maxmem(PARAMS.N, PARAMS.r),
  });
  return [
    "scrypt",
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString("base64"),
    hash.toString("base64"),
  ].join("$");
}

/** Compara en tiempo constante. Un hash con formato inválido nunca valida. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, n, r, p, salt, hash] = stored.split("$");
  if (algorithm !== "scrypt" || !n || !r || !p || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const params = { N: Number(n), r: Number(r), p: Number(p) };
  const actual = await scryptAsync(password, Buffer.from(salt, "base64"), expected.length, {
    ...params,
    maxmem: maxmem(params.N, params.r),
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** True si el hash usa parámetros distintos de los actuales y conviene recalcularlo. */
export function needsRehash(stored: string): boolean {
  const [algorithm, n, r, p] = stored.split("$");
  return (
    algorithm !== "scrypt" ||
    Number(n) !== PARAMS.N ||
    Number(r) !== PARAMS.r ||
    Number(p) !== PARAMS.p
  );
}
