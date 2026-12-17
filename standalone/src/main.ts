import {
  installHarborSound,
  type SoundBuffer,
  type SoundContext,
  type SoundController,
} from "./sound";
import {
  createFerryMeasurement,
  type FerryMeasureEvent,
} from "./measure";
import {
  challengeLink,
  initOg,
  readyOg,
  trackDelivery,
  trackShare,
  trackSpill,
  waybillForInvite,
} from "./og";
import * as THREE from "three";
import { GLTFLoader } from "../node_modules/three/examples/jsm/loaders/GLTFLoader.js";
import Game from "../../nilo/entities/Game";

const canvas = document.getElementById("c") as HTMLCanvasElement;
const errBox = document.getElementById("err") as HTMLElement;
function fail(message: string): void {
  errBox.textContent = message;
  errBox.hidden = false;
}

let hostPaused = false;
let hostMuted = false;
let soundControl: SoundController | undefined;
function syncSoundQuiet(): void {
  soundControl?.setHostQuiet(hostPaused || hostMuted);
}
initOg({
  onPause(paused) {
    hostPaused = paused;
    if (paused) {
      input.clear();
      acc = 0;
    }
    last = performance.now();
    syncSoundQuiet();
  },
  onMute(muted) {
    hostMuted = muted;
    syncSoundQuiet();
  },
  onInvite(code) {
    const waybill = waybillForInvite(code);
    if (waybill && !hasExplicitChallengeLink && !game.hasProgress)
      game.selectBellWaybill(waybill);
    restoreCrossingProgress();
  },
  onPlay() {
    soundControl?.enableFromPlay();
  },
});

let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch {
  fail(
    "Counterweight Ferry needs WebGL2. Try a current desktop browser — no account or download is required."
  );
  throw new Error("WebGL2 unavailable");
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
// The fallback text is only for a browser that cannot run the canvas. Once
// WebGL is alive it must not remain in the accessibility tree as a false error.
canvas.textContent = "";
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  fail("The graphics context was lost. Reload the page to replay the crossing.");
  cancelAnimationFrame(raf);
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16323e); // deep harbor dusk
scene.add(new THREE.HemisphereLight(0x9fb8c0, 0x20303a, 1.05));
const key = new THREE.DirectionalLight(0xffd9a0, 1.15);
key.position.set(-4, 8, 6);
scene.add(key);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  500
);
const game = new Game();
// Deep links: #fog-bell remains the returning-tester alias for the first bell;
// #bell-01 … #bell-05 address individual hand-authored waybills. Creator links
// may add ?capture=creator for the facecam-safe vertical recording layout.
const params = new URLSearchParams(location.search);
const hash = location.hash.replace(/^#/, "");
const hasExplicitChallengeLink = /^bell-0[1-5]$/.test(hash) || hash === "fog-bell";
if (/^bell-0[1-5]$/.test(hash)) {
  game.startingCargo = "bell";
  game.startingChallenge = hash;
} else if (hash === "fog-bell") {
  game.startingCargo = "bell";
  game.startingChallenge = "bell-01";
}
const captureMode = params.get("capture") === "creator";
game.captureMode = captureMode;
// Sled third-body physics is the default for the five bell waybills;
// ?sled=0 keeps the previous flag-off behavior for local comparison.
game.sledPhysics = params.get("sled") !== "0";
document.body.classList.toggle("capture", captureMode);
scene.add(game.root);
game.world.camera = camera;
game.build();
game.start();
// Meshy's generated bell is a packaged static asset, not a runtime service.
// The procedural bell remains as the instant fallback until this local GLB
// has decoded; gameplay never waits on the enhancement.
new GLTFLoader().load(
  new URL("fog-bell.glb", window.location.href).toString(),
  (gltf) => {
    game.installMeshyBell(gltf.scene);
  },
  undefined,
  () => {
    // Fallback geometry is already in place.
  }
);

function randomSession(): string {
  try {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 32);
  } catch {
    return `s${Math.random().toString(36).slice(2, 15)}${Date.now().toString(36)}`;
  }
}
function sendMeasure(payload: Record<string, unknown>): void {
  // OpenGame already measures arrival, first trusted input and play time.
  // Custom events are limited to the two social/gameplay facts the platform
  // cannot infer. The declared leaderboard turns a delivery into a score run.
  const waybill = typeof payload.challenge === "string" ? payload.challenge : "glass";
  const mode = typeof payload.mode === "string" ? payload.mode : "player";
  if (
    payload.event === "delivery" &&
    typeof payload.moves === "number" &&
    typeof payload.catches === "number"
  )
    trackDelivery({ waybill, moves: payload.moves, catches: payload.catches, mode });
  if (payload.event === "share_copy") trackShare({ waybill, mode });
}
const measurement = createFerryMeasurement({
  search: location.search,
  challenge: () => game.waybillId,
  mode: () => (captureMode ? "creator" : "player"),
  randomId: randomSession,
  send: sendMeasure,
});
game.world.event = (name, detail = {}) => {
  measurement.event(name as FerryMeasureEvent, detail);
  if (name === "first_input") soundControl?.enableFromPlay();
  if (name === "spill")
    trackSpill(game.waybillId, typeof detail.moves === "number" ? detail.moves : 0);
};
game.world.share = async (text) => {
  let link = challengeLink(game.waybillId);
  if (!link) {
    const url = new URL(location.href);
    url.search = "";
    url.hash = "";
    const creator = measurement.creator;
    if (creator) url.searchParams.set("c", creator);
    if (game.waybillId !== "glass") url.hash = game.waybillId;
    link = url.toString();
  }
  const copy = `${text}
${link}`;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(copy);
      return true;
    }
    const scratch = document.createElement("textarea");
    scratch.value = copy;
    scratch.setAttribute("readonly", "");
    scratch.style.position = "fixed";
    scratch.style.opacity = "0";
    document.body.append(scratch);
    scratch.select();
    const ok = document.execCommand("copy");
    scratch.remove();
    return ok;
  } catch {
    return false;
  }
};
measurement.event("arrival");

// Hosts sometimes recreate an embedded game frame when their layout changes
// (rotation, resizing or opening/closing site chrome). Session storage is
// deliberately scoped to this tab: it rescues the current crossing without
// becoming a persistent player profile.
const PROGRESS_KEY = "counterweight-ferry.progress.v1";
type ProgressStore = Record<string, NonNullable<ReturnType<Game["progressSnapshot"]>>>;
let lastProgressJson = "";
function readProgressStore(): ProgressStore {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(PROGRESS_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
function restoreCrossingProgress(): void {
  if (captureMode) return;
  const entry = readProgressStore()[game.waybillId];
  if (entry && game.restoreProgress(entry))
    lastProgressJson = JSON.stringify(game.progressSnapshot());
}
function persistCrossingProgress(): void {
  if (captureMode) return;
  const snapshot = game.progressSnapshot();
  if (!snapshot) return;
  const json = JSON.stringify(snapshot);
  if (json === lastProgressJson) return;
  lastProgressJson = json;
  try {
    const store = readProgressStore();
    store[snapshot.challenge] = snapshot;
    sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(store));
  } catch {
    // Private browsing or an embedded storage partition can refuse writes.
    // The crossing remains playable; there is no account state to recover.
  }
}

const input = game.world.input;
function resize(): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
addEventListener("resize", resize);
resize();

// Keys feed the same isDown API the game reads, with a one-tick latch so a
// tap shorter than a frame still lands. Repeats don't re-latch.
const GAME_KEYS = new Set([
  "KeyA",
  "KeyD",
  "KeyQ",
  "KeyR",
  "ArrowLeft",
  "ArrowRight",
]);
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (!GAME_KEYS.has(e.code)) return;
  e.preventDefault();
  input.pressKey(e.code);
});
addEventListener("keyup", (e) => input.releaseKey(e.code));

// Sound is opt-in: the toggle is the only thing that creates the context.
// ElevenLabs' generated pass is baked into the package and decoded only after
// that opt-in; the game itself never calls a provider or external service.
const BAKED_AUDIO = [
  "harbor-loop",
  "bell-toll",
  "cleat-catch",
  "sled-release",
  "gull-cry",
  "keeper-open",
  "keeper-caught",
  "keeper-delivered",
] as const;
async function loadBakedAudio(context: SoundContext): Promise<SoundBuffer | null> {
  const audio = game.world.audio as { baked?: Map<string, unknown> };
  audio.baked ??= new Map();
  let harbor: SoundBuffer | null = null;
  await Promise.all(
    BAKED_AUDIO.map(async (name) => {
      try {
        if (!audio.baked!.has(name)) {
          const response = await fetch(`audio/${name}.mp3`);
          if (!response.ok) throw new Error(String(response.status));
          const bytes = await response.arrayBuffer();
          const decoded = context.decodeAudioData
            ? await context.decodeAudioData(bytes)
            : null;
          if (decoded) audio.baked!.set(name, decoded);
        }
        if (name === "harbor-loop")
          harbor = (audio.baked!.get(name) as SoundBuffer | undefined) ?? null;
      } catch {
        // Individual baked sounds are enhancements; the procedural fallback remains.
      }
    })
  );
  return harbor;
}
const SOUND_PREF_KEY = "counterweight-ferry.sound.v1";
function readSoundPreference(): { wanted: boolean; playerChose: boolean } {
  try {
    const parsed = JSON.parse(localStorage.getItem(SOUND_PREF_KEY) ?? "{}");
    return {
      wanted: parsed?.wanted === true,
      playerChose: parsed?.playerChose === true,
    };
  } catch {
    return { wanted: false, playerChose: false };
  }
}
const soundPreference = readSoundPreference();
soundControl = installHarborSound(
  document.getElementById("sound") as HTMLButtonElement,
  document,
  window,
  {
    createContext: () =>
      new (window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext)() as unknown as SoundContext,
    setContext: (c) => {
      (game.world.audio as { context: unknown }).context = c;
    },
    inertContext: game.world.audio.context,
    loadLoop: loadBakedAudio,
    onEnabled: () => game.speakOpeningOnce(),
    initialWanted: soundPreference.wanted,
    initialPlayerChose: soundPreference.playerChose,
    onIntent: (wanted, playerChose) => {
      try {
        localStorage.setItem(
          SOUND_PREF_KEY,
          JSON.stringify({ wanted, playerChose })
        );
      } catch {
        // Sound still works for the session when embedded storage is blocked.
      }
    },
  }
);
syncSoundQuiet();

// Hidden tabs get no banked inputs and no banked time.
addEventListener("blur", () => {
  input.clear();
  acc = 0;
  last = performance.now();
});
document.addEventListener("visibilitychange", () => {
  acc = 0;
  last = performance.now();
  if (document.hidden) input.clear();
});

const STEP = 1 / 60;
let acc = 0,
  last = performance.now(),
  raf = 0;
function frame(now: number): void {
  raf = requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  if (document.hidden) return; // rAF throttles anyway; don't bank time
  if (!hostPaused) {
    acc = Math.min(10 * STEP, acc + dt);
    while (acc >= STEP) {
      game.fixedTick(STEP);
      input.tickLatch(); // a latched tap exists for exactly one tick
      acc -= STEP;
    }
    game.world.time.elapsed += dt;
    game.tick();
    persistCrossingProgress();
  } else {
    acc = 0;
  }
  renderer.render(scene, camera);
  readyOg();
}
raf = requestAnimationFrame(frame);
