// Buscar productos y opciones por nombre, como los escribe la gente (o el agente): sin acentos,
// en minúsculas, a medias o con alguna letra de menos. "late con avena" → Latte, "De avena".

/** "Café Kaidō" → "cafe kaido". */
export function normalizeText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Palabras que no ayudan a distinguir ("de", "con"…).
const STOPWORDS = new Set(["de", "del", "la", "el", "los", "las", "con", "y", "un", "una", "al"]);
const words = (text: string) =>
  normalizeText(text)
    .split(" ")
    .filter((word) => word && !STOPWORDS.has(word));

/** Distancia de edición, para perdonar errores de tipeo ("late" ~ "latte"). */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length]!;
}

const similar = (a: string, b: string) =>
  a === b ||
  (a.length >= 4 && b.startsWith(a)) ||
  (b.length >= 4 && a.startsWith(b)) ||
  (Math.min(a.length, b.length) >= 4 && distance(a, b) <= 1);

/** Qué tan bien coincide lo buscado con un nombre (0 = nada, 1 = igual). */
export function nameScore(query: string, name: string) {
  const q = normalizeText(query);
  const n = normalizeText(name);
  if (!q) return 0;
  if (q === n) return 1;
  const qWords = words(query);
  const nWords = words(name);
  if (qWords.length === 0 || nWords.length === 0) return 0;
  // Cuántas palabras de lo buscado aparecen en el nombre, y cuánto del nombre se cubre.
  const found = qWords.filter((word) => nWords.some((candidate) => similar(word, candidate)));
  const covered = nWords.filter((word) => qWords.some((candidate) => similar(word, candidate)));
  if (found.length === 0) return 0;
  return 0.9 * (found.length / qWords.length) * (0.5 + 0.5 * (covered.length / nWords.length));
}

export type NameMatch<T> =
  { status: "found"; item: T } | { status: "ambiguous"; candidates: T[] } | { status: "none" };

/**
 * El elemento cuyo nombre mejor coincide. Si hay varios casi igual de buenos, es ambiguo: mejor
 * preguntarle al cliente ("¿Latte o Latte Frío?") que adivinar.
 */
export function matchByName<T extends { name: string }>(items: T[], query: string): NameMatch<T> {
  const scored = items
    .map((item) => ({ item, score: nameScore(query, item.name) }))
    .filter((entry) => entry.score >= 0.4)
    .sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  if (!best) return { status: "none" };
  if (best.score === 1 || !second || best.score - second.score >= 0.15) {
    return { status: "found", item: best.item };
  }
  return {
    status: "ambiguous",
    candidates: scored
      .filter((entry) => best.score - entry.score < 0.15)
      .map((entry) => entry.item),
  };
}
