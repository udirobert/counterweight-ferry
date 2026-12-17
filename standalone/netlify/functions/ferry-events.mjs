import { getStore } from "@netlify/blobs";

const EVENTS = new Set(["arrival", "first_input", "delivery", "share_copy"]);
const cleanCode = (value, max = 40) =>
  typeof value === "string"
    ? value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, max)
    : "";
const cleanCount = (value) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.min(999, Math.floor(value))
    : undefined;

export default async (request) => {
  if (request.method === "GET") {
    // Aggregate only: no session ids or event bodies leave the store. The scan
    // cap keeps this lightweight audit endpoint cheap during a small creator test.
    const store = getStore("ferry-events");
    const events = {};
    let scanned = 0, truncated = false;
    try {
      for await (const page of store.list({ paginate: true })) {
        for (const blob of page.blobs) {
          if (++scanned > 5000) { truncated = true; break; }
          const [, event, creator, challenge, mode] = blob.key.split("/");
          if (!event) continue;
          events[event] ??= { total: 0, creators: {}, challenges: {}, modes: {} };
          events[event].total++;
          if (creator) events[event].creators[creator] = (events[event].creators[creator] ?? 0) + 1;
          if (challenge) events[event].challenges[challenge] = (events[event].challenges[challenge] ?? 0) + 1;
          if (mode) events[event].modes[mode] = (events[event].modes[mode] ?? 0) + 1;
        }
        if (truncated) break;
      }
    } catch (error) {
      return Response.json({ error: "summary unavailable", scanned }, { status: 503 });
    }
    return Response.json(
      { scanned, truncated, events, note: "event counts, not unique people" },
      { headers: { "cache-control": "no-store" } }
    );
  }
  if (request.method !== "POST") {
    return new Response("method not allowed", { status: 405 });
  }
  const raw = await request.text();
  if (raw.length > 2048) return new Response("payload too large", { status: 413 });

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return new Response("bad json", { status: 400 });
  }
  if (!input || typeof input !== "object" || !EVENTS.has(input.event)) {
    return new Response("bad event", { status: 400 });
  }

  // Deliberately narrow shape: no IP, user agent, referrer, persistent id or
  // free text is accepted. The random per-page session links only this visit's
  // funnel events and disappears when the page closes.
  const event = {
    v: 1,
    event: input.event,
    session: cleanCode(input.session, 40),
    challenge: cleanCode(input.challenge, 40),
    mode: cleanCode(input.mode, 24),
    receivedAt: new Date().toISOString(),
  };
  for (const key of ["creator", "input"]) {
    const value = cleanCode(input[key], 32);
    if (value) event[key] = value;
  }
  for (const key of ["moves", "catches"]) {
    const value = cleanCount(input[key]);
    if (value !== undefined) event[key] = value;
  }
  if (typeof input.clean === "boolean") event.clean = input.clean;
  if (!event.session || !event.challenge) {
    return new Response("missing required fields", { status: 400 });
  }

  const store = getStore("ferry-events");
  const day = event.receivedAt.slice(0, 10);
  const outcome = `m${event.moves ?? "na"}-c${event.catches ?? "na"}-${event.clean === true ? "clean" : event.clean === false ? "caught" : "na"}`;
  const key = [
    day,
    event.event,
    event.creator || "direct",
    event.challenge,
    event.mode || "unknown",
    outcome,
    crypto.randomUUID(),
  ].join("/");
  await store.setJSON(key, event);
  return new Response(null, { status: 204 });
};
