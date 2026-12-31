import { randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";

// One empty entry per visitor, named "<country code>/<random id>".
// No IP address, page, time or device is stored. Counting entries (instead of
// updating one shared number) means simultaneous visits are never lost.
export default async (req, context) => {
  const live = context.deploy?.context === "production";
  const store = getStore({ name: live ? "visits" : "visits-preview", consistency: "strong" });

  if (req.method === "POST") {
    const site = req.headers.get("sec-fetch-site");
    if (site && site !== "same-origin") return new Response(null, { status: 403 });
    const code = context.geo?.country?.code;
    await store.set(`${/^[A-Z]{2}$/.test(code || "") ? code : "ZZ"}/${randomUUID()}`, "1", { onlyIfNew: true });
    return new Response(null, { status: 204 });
  }

  const { blobs } = await store.list();
  const tally = {};
  for (const { key } of blobs) {
    const code = key.slice(0, 2);
    if (code !== "ZZ") tally[code] = (tally[code] || 0) + 1;
  }
  const countries = Object.entries(tally)
    .map(([code, visitors]) => ({ code, visitors }))
    .sort((a, b) => b.visitors - a.visitors || a.code.localeCompare(b.code));
  return Response.json({ visitors: blobs.length, countries }, { headers: { "cache-control": "no-store" } });
};

export const config = {
  path: "/api/visits",
  method: ["GET", "POST"],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
