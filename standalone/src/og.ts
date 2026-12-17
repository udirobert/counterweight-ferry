// OpenGame platform surface. Every call degrades outside OpenGame: the local
// mock answers offline, hosted failures are logged and play continues.
import { og } from "@opengamehq/sdk";

let started = false;
let readySent = false;

export function initOg(options: {
  onPause(paused: boolean): void;
  onMute(muted: boolean): void;
  onInvite(code: string | null): void;
  onPlay?(): void;
}): void {
  if (started) return;
  started = true;
  void og.init().then(() => {
    og.onPause(options.onPause);
    og.audio.onHostMute(options.onMute);
    options.onInvite(og.invite.code);
    if (og.env.embedded && options.onPlay) {
      // An already-settled wait means the host auto-started the frame; that is
      // not a Play gesture. Only a wait that genuinely holds, then releases,
      // may become the game's sound opt-in.
      let immediate = true;
      const play = og.waitForPlay();
      void play.then((result) => {
        if (result.ok && !immediate) options.onPlay?.();
      });
      queueMicrotask(() => {
        immediate = false;
      });
    }
  });
}

export function readyOg(): void {
  if (readySent) return;
  readySent = true;
  og.ready();
}

export function inviteCodeForWaybill(waybill: string): string | null {
  if (waybill === "glass") return "GLASS";
  const match = /^bell-0([1-5])$/.exec(waybill);
  return match ? `BELL0${match[1]}` : null;
}

export function waybillForInvite(code: string | null): string | null {
  const match = /^BELL0([1-5])$/.exec(code ?? "");
  return match ? `bell-0${match[1]}` : null;
}

export function challengeLink(waybill: string): string | null {
  const code = inviteCodeForWaybill(waybill);
  return code ? og.invite.link(code) : null;
}

function quiet(promise: Promise<{ ok: boolean; error?: string; reason?: string }>): void {
  void promise.then((result) => {
    if (!result.ok) console.debug("[og]", result.error, result.reason ?? "");
  });
}

export function trackDelivery(input: {
  waybill: string;
  moves: number;
  catches: number;
  mode: string;
}): void {
  const result = input.catches === 0 ? "clean" : `catch_${input.catches}`;
  og.track("delivery", {
    level: input.waybill,
    score: input.moves,
    result,
    mode: input.mode,
  });
  quiet(
    og.leaderboard("fewest_moves").submitRun({
      value: input.moves,
      stats: { catches: input.catches },
      tags: { level: input.waybill },
    })
  );
}

export function trackShare(input: { waybill: string; mode: string }): void {
  og.track("share_copy", { level: input.waybill, mode: input.mode });
}

export function trackSpill(waybill: string, moves: number): void {
  og.track("spill", { level: waybill, score: moves });
}
