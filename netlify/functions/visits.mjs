import { createHash, randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";

// Fingerprint of the owner's private link. The link itself is not in this repository.
const OWNER_HASH = "2951a93b0d80fd8c882892cf69675cbd8ec575c727594016041eed52d7f80cff";
const sha = (text) => createHash("sha256").update(text).digest("hex");

// Home internet addresses in the newer IPv6 format change often, but the first
// half identifies the household, so only that part is compared.
function network(ip) {
  if (!ip || !ip.includes(":")) return ip || "";
  const [head, tail = ""] = ip.split("::");
  const a = head ? head.split(":") : [], b = tail ? tail.split(":") : [];
  const full = ip.includes("::") ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
  return full.slice(0, 4).map((x) => parseInt(x || "0", 16).toString(16)).join(":");
}

// One empty entry per visitor, named "<country code>/<random id>".
// No IP address, page, time or device is stored. Counting entries (instead of
// updating one shared number) means simultaneous visits are never lost.
export default async (req, context) => {
  const live = context.deploy?.context === "production";
  const store = getStore({ name: live ? "visits" : "visits-preview", consistency: "strong" });
  const owner = getStore({ name: live ? "visits-owner" : "visits-owner-preview", consistency: "strong" });
  const place = context.geo?.country?.code;
  const country = /^[A-Z]{2}$/.test(place || "") ? place : "ZZ";
  // only a scrambled form of the owner's own home address is ever kept
  const here = sha(OWNER_HASH + network(context.ip));

  if (req.method === "POST") {
    const site = req.headers.get("sec-fetch-site");
    if (site && site !== "same-origin") return new Response(null, { status: 403 });
    const body = await req.json().catch(() => null);

    // the owner's private link: never count this device again
    if (body?.owner) {
      if (sha(String(body.owner)) !== OWNER_HASH) return new Response(null, { status: 403 });
      if (body.home) await owner.set(`network/${here}`, "1");
      if (body.counted && !context.cookies.get("jo_owner")) {
        const { blobs } = await store.list({ prefix: `${country}/` });
        if (blobs.length) await store.delete(blobs[0].key);
      }
      context.cookies.set({ name: "jo_owner", value: "1", path: "/", maxAge: 34560000, httpOnly: true, secure: true, sameSite: "Lax" });
      return new Response(null, { status: 204 });
    }

    if (context.cookies.get("jo_owner")) return new Response(null, { status: 204 });
    if (await owner.get(`network/${here}`)) return new Response(null, { status: 204 });
    await store.set(`${country}/${randomUUID()}`, "1", { onlyIfNew: true });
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
