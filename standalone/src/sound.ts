// Opt-in harbor sound: a single controller owns the AudioContext lifecycle.
// The button click is the only intent source; every async continuation is
// gated on a revision so stale resumes can never stomp a newer intent.
//
// Injectable seams keep this testable headless: the context factory and the
// sink for the live context are passed in, not imported.

export interface SoundContext {
  state: string;
  currentTime: number;
  sampleRate: number;
  destination: unknown;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  createBuffer(channels: number, length: number, rate: number): SoundBuffer;
  createBufferSource(): SoundSourceNode;
  createBiquadFilter(): SoundNode & { type: string; frequency: { value: number } };
  createGain(): SoundNode & { gain: { value: number } };
  createOscillator(): SoundSourceNode & { frequency: { value: number } };
  decodeAudioData?(data: ArrayBuffer): Promise<SoundBuffer>;
}
export interface SoundBuffer {
  getChannelData(channel: number): Float32Array;
}
interface SoundNode {
  connect(node: unknown): void;
}
interface SoundSourceNode extends SoundNode {
  buffer?: SoundBuffer | null;
  loop?: boolean;
  start(): void;
  stop(): void;
}
export interface SoundButton {
  textContent: string;
  setAttribute(name: string, value: string): void;
  addEventListener(type: string, fn: () => void): void;
}
export interface SoundDocument {
  hidden: boolean;
  addEventListener(type: string, fn: () => void): void;
}
export interface SoundWindow {
  addEventListener(type: string, fn: () => void): void;
}
export interface SoundOptions {
  createContext(): SoundContext;
  setContext(context: unknown): void;
  inertContext: unknown;
  loadLoop?(context: SoundContext): Promise<SoundBuffer | null>;
  onEnabled?(): void;
  initialWanted?: boolean;
  initialPlayerChose?: boolean;
  onIntent?(wanted: boolean, playerChose: boolean): void;
}
export interface SoundController {
  setHostQuiet(quiet: boolean): void;
  enableFromPlay(): void;
}

export function installHarborSound(
  button: SoundButton,
  doc: SoundDocument,
  win: SoundWindow,
  opts: SoundOptions
): SoundController {
  let ctx: SoundContext | null = null;
  let buffer: SoundBuffer | null = null;
  let loopLoad: Promise<SoundBuffer | null> | null = null;
  let loopBaked = false;
  let lapStarted = false;
  let wanted = opts.initialWanted === true; // the player's latest intent, set synchronously
  let playerChose = opts.initialPlayerChose === true;
  let rev = 0; // every intent change invalidates in-flight resumes
  let pageHidden = false;
  let hostQuiet = false;
  // A stored intention is not itself a user gesture. Only Play, a game input
  // or the sound button may create the first context after a reload.
  let playUnlocked = false;

  function lapBuffer(): SoundBuffer {
    // One procedurally generated 2s mono hush, generated once per context.
    const b = ctx!.createBuffer(1, ctx!.sampleRate * 2, ctx!.sampleRate);
    const d = b.getChannelData(0);
    let v = 0;
    for (let i = 0; i < d.length; i++) {
      v = v * 0.985 + (Math.random() - 0.5) * 0.3;
      d[i] = v;
    }
    return b;
  }
  function startLap(): void {
    if (!ctx || lapStarted) return;
    buffer ??= lapBuffer();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = loopBaked ? 0.16 : 0.018;
    if (loopBaked) {
      src.connect(g);
    } else {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 420;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.13;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.008;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      src.connect(lp);
      lp.connect(g);
      lfo.start();
    }
    g.connect(ctx.destination);
    src.start();
    lapStarted = true; // the graph stays connected across suspends
  }
  function quiet(): void {
    opts.setContext(opts.inertContext);
    if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
    // The lap graph stays wired; suspend silences it without a rebuild.
  }
  function label(): void {
    const on = wanted && !!ctx;
    button.textContent = on
      ? "Sound: on"
      : wanted
        ? "Sound: ready"
        : playerChose
          ? "Sound: off"
          : "Hear the harbor";
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("data-sound", on ? "on" : "off");
    button.setAttribute("data-invite", String(!playerChose && !wanted));
  }
  async function reconcile(): Promise<void> {
    const r = ++rev;
    if (!wanted || doc.hidden || pageHidden || hostQuiet || (!ctx && !playUnlocked)) {
      quiet();
      label();
      return;
    }
    try {
      ctx ??= opts.createContext();
      await ctx.resume();
      // Newer intent wins even when the revision matches: a live lap graph
      // must be silenced now, not left audible behind a stale resume.
      if (!wanted || doc.hidden || pageHidden || hostQuiet) {
        quiet();
        return;
      }
      if (r !== rev) return;
      if (!buffer && opts.loadLoop) {
        loopLoad ??= opts.loadLoop(ctx).catch(() => null);
        buffer = await loopLoad;
        loopBaked = !!buffer;
        if (r !== rev || !wanted || doc.hidden || pageHidden || hostQuiet) return;
      }
      opts.setContext(ctx);
      startLap();
      opts.onEnabled?.();
      label();
    } catch {
      if (r !== rev) return;
      wanted = false;
      quiet();
      button.textContent = "Sound: unavailable";
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("data-sound", "unavailable");
      button.setAttribute("data-invite", "false");
    }
  }

  button.addEventListener("click", () => {
    playUnlocked = true;
    playerChose = true;
    wanted = !wanted;
    opts.onIntent?.(wanted, playerChose);
    void reconcile();
  });
  doc.addEventListener("visibilitychange", () => {
    void reconcile();
  });
  win.addEventListener("pagehide", () => {
    pageHidden = true;
    void reconcile(); // invalidates in-flight resumes, then quiets
  });
  win.addEventListener("pageshow", () => {
    pageHidden = false;
    void reconcile();
  });
  label();
  return {
    setHostQuiet(quieted: boolean) {
      if (hostQuiet === quieted) return;
      hostQuiet = quieted;
      void reconcile();
    },
    enableFromPlay(): void {
      // OpenGame Play or the first game input is itself a user gesture. This
      // is not a hidden unlock: a player who never plays hears nothing, and
      // the first explicit Sound click still wins over this default.
      playUnlocked = true;
      if (playerChose && !wanted) return;
      if (!wanted) {
        wanted = true;
        opts.onIntent?.(wanted, playerChose);
      }
      void reconcile();
    },
  };
}
