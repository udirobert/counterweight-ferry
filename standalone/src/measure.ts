// Privacy-respecting product measurement: no cookies, no persistent visitor id,
// no fingerprinting and no user agent stored by design. A random per-page id is
// used only so arrival, first input, delivery and share can be counted as one
// play session, including whether the recoverable spill is actually reached.
// The creator code comes from the link the visitor opened.

export type FerryMeasureEvent =
  | "arrival"
  | "first_input"
  | "delivery"
  | "share_copy"
  | "spill";

export interface FerryMeasurement {
  event(name: FerryMeasureEvent, detail?: Record<string, unknown>): void;
  readonly creator: string;
  readonly session: string;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function code(value: string): string {
  const clean = value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32);
  return clean;
}

function count(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.min(999, Math.floor(value))
    : undefined;
}

export function createFerryMeasurement(options: {
  search: string;
  challenge(): string;
  mode(): string;
  randomId(): string;
  send(payload: Record<string, unknown>): void;
}): FerryMeasurement {
  const params = new URLSearchParams(options.search);
  const creator = code(params.get("c") ?? "");
  const session = options.randomId();
  const once = new Set<string>();

  return {
    creator,
    session,
    event(name, detail = {}) {
      // Arrival and first input are funnel facts, not repeated interactions.
      if ((name === "arrival" || name === "first_input") && once.has(name)) return;
      once.add(name);
      const payload: Record<string, unknown> = {
        v: 1,
        event: name,
        session,
        challenge: code(text(detail.challenge, 40) || options.challenge()),
        mode: code(text(detail.mode, 24) || options.mode()),
      };
      if (creator) payload.creator = creator;
      const moves = count(detail.moves);
      const catches = count(detail.catches);
      if (moves !== undefined) payload.moves = moves;
      if (catches !== undefined) payload.catches = catches;
      if (typeof detail.clean === "boolean") payload.clean = detail.clean;
      if (typeof detail.input === "string") payload.input = code(detail.input);
      options.send(payload);
    },
  };
}
