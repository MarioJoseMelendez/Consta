/**
 * Contador anónimo de visitas.
 *
 * No se guardan nombres, IPs ni user agents. Para no contar dos veces a la
 * misma persona se guarda un hash SHA-256 con sal de la IP y el user agent,
 * truncado. El país viene de `CF-IPCountry`, que Cloudflare agrega a cada
 * petición. La IP solo existe en memoria durante el hash.
 */

const DEFAULT_SALT = "consta-visitors-v1";
const KEY_LENGTH = 32;
const COUNTRY_PATTERN = /^[A-Z]{2}$/;
const BOT_PATTERN = /bot|crawler|spider|slurp|headless|preview/i;

function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** País ISO-3166 alpha-2 que Cloudflare calcula para la petición. */
export function visitorCountry(request: Request): string {
  const header = request.headers.get("cf-ipcountry")?.trim().toUpperCase() ?? "";
  if (COUNTRY_PATTERN.test(header)) return header;

  const cf = (request as Request & { cf?: { country?: string } }).cf;
  const country =
    typeof cf?.country === "string" ? cf.country.trim().toUpperCase() : "";
  return COUNTRY_PATTERN.test(country) ? country : "XX";
}

/**
 * Clave estable y anónima para deduplicar personas. La sal evita que el hash
 * de una IP se pueda comparar con una tabla precalculada; en producción debe
 * venir de `VISITOR_SALT`.
 */
export async function visitorKey(
  request: Request,
  salt?: string,
): Promise<string> {
  const ip = request.headers.get("cf-connecting-ip")?.trim() || "unknown";
  const userAgent = request.headers.get("user-agent")?.trim() || "";
  const secret = salt?.trim() || DEFAULT_SALT;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${secret}\n${ip}\n${userAgent}`),
  );
  return hex(digest).slice(0, KEY_LENGTH);
}

/**
 * Registra una visita sin bloquear la respuesta. Nunca lanza: si D1 no está
 * disponible, la página sigue funcionando.
 */
export async function recordVisit(
  db: D1Database | undefined,
  request: Request,
  salt?: string,
): Promise<void> {
  if (!db) return;
  const userAgent = request.headers.get("user-agent") ?? "";
  if (BOT_PATTERN.test(userAgent)) return;

  try {
    const key = await visitorKey(request, salt);
    const country = visitorCountry(request);
    const now = new Date().toISOString();
    await db
      .prepare(
        `INSERT INTO visitors (
          visitor_key, country, first_seen_at, last_seen_at, hits
        ) VALUES (?, ?, ?, ?, 1)
        ON CONFLICT(visitor_key) DO UPDATE SET
          country = excluded.country,
          last_seen_at = excluded.last_seen_at,
          hits = visitors.hits + 1`,
      )
      .bind(key, country, now, now)
      .run();
  } catch (error) {
    console.warn("[consta-api] no se pudo registrar la visita", error);
  }
}
