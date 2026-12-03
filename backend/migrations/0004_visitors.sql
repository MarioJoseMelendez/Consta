-- Contador anónimo de personas que entran al sitio.
--
-- No se guardan nombres, IPs ni user agents. Para no contar dos veces a la
-- misma persona se guarda un hash SHA-256 con sal de la petición, truncado,
-- junto con el país que Cloudflare reporta en CF-IPCountry. Una fila por
-- persona; `hits` suma las visitas de esa persona.

CREATE TABLE IF NOT EXISTS visitors (
  visitor_key TEXT PRIMARY KEY,
  country TEXT NOT NULL DEFAULT 'XX',
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS visitors_country ON visitors (country);
CREATE INDEX IF NOT EXISTS visitors_first_seen ON visitors (first_seen_at);
