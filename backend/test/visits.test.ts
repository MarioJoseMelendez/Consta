/**
 * Contador anónimo de visitas: país de Cloudflare y hash sin IP.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { visitorCountry, visitorKey } from "../src/visits.ts";

function requestOf(headers: Record<string, string>): Request {
  return new Request("https://consta.test/visit", { headers });
}

test("el país sale de CF-IPCountry y cae a XX", () => {
  assert.equal(
    visitorCountry(requestOf({ "cf-ipcountry": "gt" })),
    "GT",
  );
  assert.equal(visitorCountry(requestOf({})), "XX");
  assert.equal(
    visitorCountry(requestOf({ "cf-ipcountry": "inventado" })),
    "XX",
  );
});

test("la clave de visitante es un hash estable y no contiene la IP", async () => {
  const request = requestOf({
    "cf-connecting-ip": "203.0.113.9",
    "user-agent": "Mozilla/5.0",
  });

  const first = await visitorKey(request, "sal-de-prueba");
  const second = await visitorKey(request, "sal-de-prueba");

  assert.equal(first, second);
  assert.match(first, /^[0-9a-f]{32}$/);
  assert.ok(!first.includes("203"));
  assert.ok(!first.includes("113"));
});

test("otra sal produce otra clave para la misma persona", async () => {
  const request = requestOf({
    "cf-connecting-ip": "203.0.113.9",
    "user-agent": "Mozilla/5.0",
  });

  assert.notEqual(
    await visitorKey(request, "sal-a"),
    await visitorKey(request, "sal-b"),
  );
});
