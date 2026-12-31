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
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const codes = [...new Set(blobs.map((b) => b.key.slice(0, 2)))].filter((c) => c !== "ZZ");
  const countries = codes.map((c) => names.of(c)).sort((a, b) => a.localeCompare(b));
  return Response.json({ visitors: blobs.length, countries }, { headers: { "cache-control": "no-store" } });
};

export const config = {
  path: "/api/visits",
  method: ["GET", "POST"],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
