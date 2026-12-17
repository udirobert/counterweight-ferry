import * as THREE from "three";

// Slim host standing in for @nilo/entity and @nilo/std. Decorators are
// no-ops: the entity config and property metadata only matter inside Nilo.

export const entity = (..._a: unknown[]) => () => {};
export const property = (..._a: unknown[]) => () => {};

type HudDef = {
  space?: string;
  input?: "panel" | "passive";
  anchor?: "top-left" | "top" | "bottom";
  width?: number | string;
  height?: number | string;
  y?: number;
  visible?: boolean;
  actions?: string[];
  html: string;
  css: string;
};

export interface Panel {
  set(state: Record<string, unknown>): void;
  setVisible(v: boolean): void;
  onAction(name: string, fn: () => void): { dispose(): void };
  press(name: string): void;
}

// One panel, one shadow root — HUD CSS never escapes into the page.
export function createDomPanel(def: HudDef, host: HTMLElement): Panel {
  const box = document.createElement("div");
  const shadow = box.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  // Only real buttons take pointer events; the frame itself never blocks taps.
  style.textContent =
    `[hidden]{display:none!important}` +
    (def.input === "panel" ? `button{pointer-events:auto}` : ``) +
    def.css;
  const slot = document.createElement("div");
  slot.innerHTML = def.html;
  shadow.append(style, slot);
  host.append(box);

  const px = (n: number | undefined) => `${n ?? 0}px`;
  const s = box.style;
  s.position = "fixed";
  s.zIndex = "10";
  s.pointerEvents = "none";
  if (def.anchor === "bottom") {
    s.bottom = "var(--ferry-control-inset, 0px)";
    s.left = "50%";
    s.transform = "translateX(-50%)";
  } else if (def.anchor === "top") {
    s.top = px(def.y);
    s.left = "50%";
    s.transform = "translateX(-50%)";
  } else {
    s.top = "0";
    s.left = "0";
  }
  s.width =
    typeof def.width === "number"
      ? `min(${def.width}px,calc(100vw - 8px))`
      : def.width === "viewport"
        ? "100vw"
        : "auto";
  s.height =
    typeof def.height === "number"
      ? `${def.height}px`
      : def.height === "viewport"
        ? "100vh"
        : "auto";
  s.display = def.visible === false ? "none" : "";

  // Index every binding once; set() never re-queries the tree.
  const texts = new Map<string, Element[]>(),
    hiddens = new Map<string, Element[]>(),
    classes = new Map<string, [string, Element][]>(),
    disableds = new Map<string, Element[]>();
  for (const el of shadow.querySelectorAll("*")) {
    for (const name of el.getAttributeNames()) {
      const key = el.getAttribute(name)!;
      if (name === "data-hud-text") push(texts, key, el);
      else if (name === "data-hud-hidden") push(hiddens, key, el);
      else if (name === "data-hud-disabled") push(disableds, key, el);
      else if (name.startsWith("data-hud-class-"))
        push(classes, key, [name.slice(15), el]);
    }
  }
  function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
    const l = m.get(k);
    if (l) l.push(v);
    else m.set(k, [v]);
  }

  const handlers = new Map<string, () => void>();
  const onClick = (e: Event) => {
    const b = (e.target as Element).closest?.("button[data-hud-action]");
    // aria-disabled controls stay operable so a refused press can explain
    // itself; game logic remains responsible for rejecting the move.
    if (b) handlers.get(b.getAttribute("data-hud-action")!)?.();
  };
  if (def.input === "panel") shadow.addEventListener("click", onClick);

  return {
    set(state) {
      for (const k in state) {
        const v = state[k];
        if (v === undefined) continue;
        for (const el of texts.get(k) ?? []) {
          const t = String(v);
          if (el.textContent !== t) el.textContent = t; // live text isn't re-announced
        }
        for (const el of hiddens.get(k) ?? [])
          (el as HTMLElement).hidden = !!v;
        for (const el of disableds.get(k) ?? [])
          el.setAttribute("aria-disabled", String(!!v));
        for (const [cls, el] of classes.get(k) ?? [])
          el.classList.toggle(cls, !!v);
      }
    },
    setVisible(v) {
      s.display = v ? "" : "none"; // hidden panels leave the tab order too
    },
    onAction(name, fn) {
      handlers.set(name, fn);
      return { dispose: () => handlers.delete(name) };
    },
    press(name) {
      handlers.get(name)?.();
    },
  };
}

// Headless stand-in: same surface, used when there is no document at all.
export function memoryPanel(def: HudDef): Panel {
  const state: Record<string, unknown> = {};
  const handlers = new Map<string, () => void>();
  return {
    state,
    vis: def.visible !== false,
    set(o) {
      Object.assign(state, o);
    },
    setVisible(v) {
      this.vis = v;
    },
    onAction(n, fn) {
      handlers.set(n, fn);
      return { dispose: () => handlers.delete(n) };
    },
    press(n) {
      handlers.get(n)?.();
    },
  } as Panel & { state: Record<string, unknown>; vis: boolean };
}

export function makeInput() {
  const down = new Set<string>(),
    latch = new Set<string>();
  return {
    isDown: (k: string) => down.has(k) || latch.has(k),
    isActionDown: () => false,
    setTouchControls: (_o: unknown) => {},
    pressKey: (k: string) => {
      down.add(k);
      latch.add(k);
    },
    releaseKey: (k: string) => down.delete(k),
    clear: () => {
      down.clear();
      latch.clear();
    },
    tickLatch: () => latch.clear(),
    _down: down,
    _latch: latch,
  };
}

const inertAudio = {
  context: { state: "suspended", currentTime: 0 } as unknown,
};

export class GameModule {
  root = new THREE.Group();
  spawnPlayers = true;
  ui = {
    create: (def: HudDef): Panel =>
      typeof document !== "undefined" && document.body
        ? createDomPanel(def, document.body)
        : memoryPanel(def),
  };
  world = {
    input: makeInput(),
    camera: new THREE.PerspectiveCamera(50, 1, 0.1, 500),
    audio: inertAudio,
    time: { elapsed: 0 },
    // Optional host services: standalone measurement/copy support; absent in Nilo.
    share: undefined as
      | undefined
      | ((text: string) => boolean | Promise<boolean>),
    event: undefined as
      | undefined
      | ((name: string, detail?: Record<string, unknown>) => void),
  };
  track<T>(resource: T): T {
    return resource;
  }
  log(..._a: unknown[]): void {}
  build(): void {}
  start(): void {}
  editUpdate(): void {}
  fixedTick(_dt: number): void {}
  tick(): void {}
  playCameraStart(): [number, number, number] {
    return [0, 5, 10];
  }
}
