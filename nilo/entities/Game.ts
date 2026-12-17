import { entity, property } from "@nilo/entity";
import { GameModule } from "@nilo/std";
import * as THREE from "three";
import {
  buildHarbor,
  DECK_Y,
  SURFACE,
  CARGO_OFFSET,
  STATION_STEP,
  RAMP_END,
  LANDING_X,
  BELL_SAFE_DEGREES,
} from "../shared/FerryHarbor";
import {
  ferryHud,
  retryHud,
  spillHud,
  controlHud,
  previewHud,
  creatorHud,
} from "../shared/FerryHud";

const KEYS = [
  "KeyA",
  "ArrowLeft",
  "KeyD",
  "ArrowRight",
  "KeyQ",
  "KeyR",
] as const;
const RAD = Math.PI / 180;
const LEGEND = "←/→ or A/D step · Q switch · R retry";
// The shore shot: raised broadside on the quay, dock on screen-right, both
// workers and the two landing marks inside one level horizon.
const SHORE_EYE = [-10, 8.9, 20] as const;
const SHORE_LOOK = [2.3, 2.6, 0.1] as const;
// Social capture is deliberately tighter and lower: the quiet top band is for
// the creator's facecam, while the ferry and dock dominate the lower frame.
const CREATOR_EYE = [-7.6, 7.7, 17] as const;
const CREATOR_LOOK = [3.0, 3.15, 0.1] as const;

type BellWaybill = {
  id: string;
  title: string;
  porterTilt: number;
  handTilt: number;
  safeDegrees: number;
  startPorter: number;
  startHand: number;
  par: number;
  brief: string;
  spill?: boolean;
  sway?: number;
  swell?: number;
  ratchet?: boolean;
  sled?: boolean;
  sledTilt?: number;
  startSled?: number;
};

// Five hand-authored waybills. They vary starting trim, step weight and the
// width of the safe band so move order — not merely a new total — is the test.
const BELL_WAYBILLS: BellWaybill[] = [
  {
    id: "bell-01",
    title: "First hang",
    porterTilt: 6,
    handTilt: 6,
    safeDegrees: BELL_SAFE_DEGREES,
    startPorter: 0,
    startHand: 0,
    par: 6,
    brief: "Keep the plumb line between the brass notches.",
  },
  {
    id: "bell-02",
    title: "Counterweight first",
    porterTilt: 6,
    handTilt: 6,
    safeDegrees: 7,
    startPorter: 1,
    startHand: 0,
    par: 5,
    brief: "The plumb already leans toward a brass notch, and the sling is live. Read it before pushing.",
    sway: 0.32,
  },
  {
    id: "bell-03",
    title: "Ratchet sling",
    porterTilt: 4,
    handTilt: 4,
    safeDegrees: 5,
    startPorter: 0,
    startHand: 0,
    par: 6,
    brief: "The ratchet only runs toward shore, and the sling keeps swinging. Commit in the right order.",
    sway: 0.72,
    ratchet: true,
  },
  {
    id: "bell-04",
    title: "Swell tide",
    porterTilt: 5,
    handTilt: 6,
    safeDegrees: 7,
    startPorter: 0,
    startHand: 0,
    par: 5,
    brief: "The harbor breathes through the cut, and the sling is live. Time the slack water; the brass pack bites hard.",
    swell: 1.8,
    sway: 0.3,
  },
  {
    id: "bell-05",
    title: "Read the plumb",
    porterTilt: 5,
    handTilt: 7,
    safeDegrees: 6,
    startPorter: 0,
    startHand: 0,
    par: 5,
    brief: "No cleat, a live sling, and moving water. Pass a brass notch and the bell slips.",
    spill: true,
    sway: 0.36,
    swell: 1.1,
  },
];

// Consequence layer build 1: the bell/sled is its own body behind the
// `sledPhysics` flag across the five bell waybills. The glass crossing and the
// live flag-off waybills are untouched. Tilt is Mara's station plus Bram's
// station plus the sled's own weight; the sled rolls with the physical deck
// angle, and Mara can push, brace or release but never pull. The brake clamps
// the sled dead at the cost of a catch. Hard landings, misaligned rolling
// arrivals and stern-rail slams crack the bell; three cracks split it.
type SledMark = "Soft landing" | "Hands off" | "One push";
const SLED_WAYBILLS: BellWaybill[] = [
  {
    id: "bell-01",
    title: "Walk it",
    porterTilt: 1,
    handTilt: 6,
    sledTilt: 4,
    safeDegrees: 12,
    startPorter: 0,
    startHand: -1,
    startSled: 0.6,
    par: 6,
    brief: "The sled stays on her runners while Mara has the handle. Walk her to the ramp, then trim her level.",
    sled: true,
  },
  {
    id: "bell-02",
    title: "She rolls",
    porterTilt: 2,
    handTilt: 7,
    sledTilt: 4,
    safeDegrees: 9,
    startPorter: 1,
    startHand: 0,
    startSled: 1.5,
    par: 4,
    brief: "Trim before you push, then let go: the tilted deck carries her to the plate. Level her before the lip.",
    sled: true,
  },
  {
    id: "bell-03",
    title: "Let her run",
    porterTilt: 1,
    handTilt: 7,
    sledTilt: 5,
    safeDegrees: 10,
    startPorter: 1,
    startHand: 0,
    startSled: 1.6,
    par: 3,
    brief: "The bell rides free. Let go and the deck rolls her to the plate; trim her level before the lip to land soft.",
    sled: true,
  },
  {
    id: "bell-04",
    title: "Swell tide",
    porterTilt: 1,
    handTilt: 8,
    sledTilt: 5,
    safeDegrees: 11,
    startPorter: 1,
    startHand: 0,
    startSled: 1.6,
    par: 3,
    brief: "The harbor breathes under the sled. Let her run with the swell, and trim her level near the crest.",
    sled: true,
    swell: 1.5,
  },
  {
    id: "bell-05",
    title: "Read the plumb",
    porterTilt: 1,
    handTilt: 7,
    sledTilt: 5,
    safeDegrees: 11,
    startPorter: 1,
    startHand: 0,
    startSled: 1.6,
    par: 3,
    brief: "No cleat, and moving water. If the plumb passes a brass notch on this sled, the bell goes into the shallows.",
    sled: true,
    spill: true,
    swell: 0.8,
  },
];
const SLED_GRAVITY = 0.25; // station/s^2 per degree of physical deck tilt
const SLED_DRAG = 0.35;
const SLED_FRICTION = 0.08;
const SLED_CONTACT_EPS = 0.05;
const SLED_AHEAD = 0.25;
const SLED_PLATE_S = 3;
const SLED_PLATE_EPS = 0.02;
const SOFT_ARRIVAL_SPEED = 1.55; // rolled arrivals faster than this are hard
const SLED_RAIL_SLAM_SPEED = 0.9; // stern-rail impact speed that cracks
const SLED_HANDS_OFF_SPAN = 0.75; // untouched run into the plate for the mark

@entity({ worldModule: "game" })
export default class Game extends GameModule {
  override spawnPlayers = false;
  @property({ type: "toggle", category: "Testing" }) diagnostics = false;
  @property({
    type: "toggle",
    category: "Testing",
    label: "Sled third-body prototype",
  })
  sledPhysics = false;
  @property({
    type: "toggle",
    category: "Accessibility",
    label: "Hold crew poses",
  })
  holdCrewPoses = false;
  private harbor!: ReturnType<typeof buildHarbor>;
  private hud?: ReturnType<GameModule["ui"]["create"]>;
  private retry?: ReturnType<GameModule["ui"]["create"]>;
  private spillCard?: ReturnType<GameModule["ui"]["create"]>;
  private controls?: ReturnType<GameModule["ui"]["create"]>;
  private preview?: ReturnType<GameModule["ui"]["create"]>;
  private film?: ReturnType<GameModule["ui"]["create"]>;
  private lastHud = "";
  private held = new Array<boolean>(6).fill(false);
  private porter = 0;
  private hand = 0;
  private activePorter = true;
  private moves = 0;
  private angle = 0;
  private porterX = 0;
  private handX = 0;
  private steady = 0;
  private slide = 0;
  private phase: "balance" | "slide" | "delivered" | "spilled" = "balance";
  private lowReported = false;
  private hint = 0;
  private edgeCue = "";
  private lastMover: "porter" | "hand" | null = null;
  private homecoming = 0;
  private hornAnswered = false;
  private repeatRun = false;
  private preparing = false;
  private prepTime = 0;
  private invited = false;
  private inviteTime = -1;
  private calm = false;
  private wakeAt = -1;
  private wakeX = 0;
  private wakeZ = 0;
  private phrasePrev = 0;
  private phraseFired = new Array<boolean>(4).fill(false);
  private keeperOpeningPlayed = false;
  private nextGullAt = 24;
  private previewPending = true;
  private readonly cargoStart = new THREE.Vector3();
  // Second crossing: the fog bell is heavier, its sled catches past the
  // plumb's brass notches, and only rebalancing frees it.
  startingCargo: "glass" | "bell" = "glass";
  startingChallenge = "bell-01";
  captureMode = false;
  private waybillIndex = 0;
  private fogBell = false;
  private catches = 0;
  private trimStreak = 0;
  private sway = 0;
  private swayVelocity = 0;
  private crossingTime = 0;
  private cleatState = false;
  private sledPos = 0;
  private sledV = 0;
  private handleHeld = false;
  private landingGrade: "" | "soft" | "hard" = "";
  private arrivalSpeed = 0;
  private cracks = 0;
  private pushes = 0;
  private handsOffFrom: number | null = null;
  private handsOff = false;
  private crackCue = "";
  private jolt = 0;
  private split = false;
  private rollTone = 0;
  private chipStates: {
    mesh: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    t: number;
  }[] = [];
  private freedCue = "";
  private spillTime = 0;
  private spillDir = 1;
  private spillShown = false;
  private get waybill(): BellWaybill {
    return this.sledPhysics
      ? SLED_WAYBILLS[this.waybillIndex]
      : BELL_WAYBILLS[this.waybillIndex];
  }
  private get sledActive(): boolean {
    return this.sledPhysics && this.fogBell && this.waybill.sled === true;
  }
  get waybillId(): string {
    return this.fogBell ? this.waybill.id : "glass";
  }
  progressSnapshot(): {
    challenge: string;
    porter: number;
    hand: number;
    activePorter: boolean;
    moves: number;
    catches: number;
    sway: number;
    swayVelocity: number;
    crossingTime: number;
    sledPos?: number;
    sledV?: number;
    handleHeld?: boolean;
    cracks?: number;
    pushes?: number;
    handsOffFrom?: number | null;
    handsOff?: boolean;
    landingGrade?: "" | "soft" | "hard";
    arrivalSpeed?: number;
  } | null {
    if (this.phase !== "balance") return null;
    return {
      challenge: this.waybillId,
      porter: this.porter,
      hand: this.hand,
      activePorter: this.activePorter,
      moves: this.moves,
      catches: this.catches,
      sway: this.sway,
      swayVelocity: this.swayVelocity,
      crossingTime: this.crossingTime,
      ...(this.sledActive
        ? {
            sledPos: this.sledPos,
            sledV: this.sledV,
            handleHeld: this.handleHeld,
            cracks: this.cracks,
            pushes: this.pushes,
            handsOffFrom: this.handsOffFrom,
            handsOff: this.handsOff,
            landingGrade: this.landingGrade,
            arrivalSpeed: this.arrivalSpeed,
          }
        : {}),
    };
  }
  restoreProgress(snapshot: {
    challenge?: unknown;
    porter?: unknown;
    hand?: unknown;
    activePorter?: unknown;
    moves?: unknown;
    catches?: unknown;
    sway?: unknown;
    swayVelocity?: unknown;
    crossingTime?: unknown;
    sledPos?: unknown;
    sledV?: unknown;
    handleHeld?: unknown;
    cracks?: unknown;
    pushes?: unknown;
    handsOffFrom?: unknown;
    handsOff?: unknown;
    landingGrade?: unknown;
    arrivalSpeed?: unknown;
  }): boolean {
    const porter = Number(snapshot.porter);
    const hand = Number(snapshot.hand);
    const moves = Number(snapshot.moves);
    const catches = Number(snapshot.catches);
    if (
      snapshot.challenge !== this.waybillId ||
      this.phase !== "balance" ||
      !Number.isInteger(porter) ||
      porter < 0 ||
      porter > 3 ||
      !Number.isInteger(hand) ||
      hand < -3 ||
      hand > 0 ||
      typeof snapshot.activePorter !== "boolean" ||
      !Number.isInteger(moves) ||
      moves < 0 ||
      moves > 999 ||
      !Number.isInteger(catches) ||
      catches < 0 ||
      catches > 99
    )
      return false;
    this.porter = porter;
    this.hand = hand;
    this.activePorter = snapshot.activePorter;
    this.moves = moves;
    this.catches = catches;
    this.sway = Number.isFinite(Number(snapshot.sway)) ? Number(snapshot.sway) : 0;
    this.swayVelocity = Number.isFinite(Number(snapshot.swayVelocity))
      ? Number(snapshot.swayVelocity)
      : 0;
    this.crossingTime = Number.isFinite(Number(snapshot.crossingTime))
      ? Math.max(0, Number(snapshot.crossingTime))
      : 0;
    if (this.sledActive) {
      const sledPos = Number(snapshot.sledPos);
      const sledV = Number(snapshot.sledV);
      const cracks = Number(snapshot.cracks ?? 0);
      const pushes = Number(snapshot.pushes ?? 0);
      const handoffRaw = snapshot.handsOffFrom;
      const handsOffFrom =
        handoffRaw === null || handoffRaw === undefined
          ? null
          : Number(handoffRaw);
      const landingGrade =
        snapshot.landingGrade === "soft" || snapshot.landingGrade === "hard"
          ? snapshot.landingGrade
          : "";
      const arrivalSpeed = Number(snapshot.arrivalSpeed ?? 0);
      if (
        !Number.isFinite(sledPos) ||
        sledPos < 0 ||
        sledPos > SLED_PLATE_S ||
        !Number.isFinite(sledV) ||
        Math.abs(sledV) > 20 ||
        typeof snapshot.handleHeld !== "boolean" ||
        !Number.isInteger(cracks) ||
        cracks < 0 ||
        cracks > 2 ||
        !Number.isInteger(pushes) ||
        pushes < 0 ||
        pushes > 999 ||
        (handsOffFrom !== null &&
          (!Number.isFinite(handsOffFrom) ||
            handsOffFrom < 0 ||
            handsOffFrom > SLED_PLATE_S)) ||
        typeof snapshot.handsOff !== "boolean" ||
        !Number.isFinite(arrivalSpeed) ||
        arrivalSpeed < 0
      )
        return false;
      this.sledPos = sledPos;
      this.sledV = sledV;
      this.handleHeld = snapshot.handleHeld;
      this.cracks = cracks;
      this.pushes = pushes;
      this.handsOffFrom = handsOffFrom;
      this.handsOff = snapshot.handsOff;
      // Legacy greybox snapshots predate the consequence layer.
      if (snapshot.landingGrade === undefined) {
        this.landingGrade = "";
        this.arrivalSpeed = 0;
      } else {
        this.landingGrade = landingGrade;
        this.arrivalSpeed = arrivalSpeed;
      }
    }
    this.trimStreak = 0;
    this.porterX = porter * STATION_STEP;
    this.handX = hand * STATION_STEP;
    this.angle = this.targetTilt();
    this.cleatState = this.cleatHeld(); // restoring a held brake must not recount it
    this.steady = 0;
    this.lowReported = false;
    this.hint = 0;
    this.edgeCue = "";
    this.freedCue = "";
    this.lastMover = null;
    this.lastHud = "";
    this.updateScene();
    this.frameCamera();
    this.updateHud();
    return true;
  }
  get waybillNumber(): number {
    return this.fogBell ? this.waybillIndex + 2 : 1;
  }
  get waybillCount(): number {
    return BELL_WAYBILLS.length + 1;
  }
  get hasProgress(): boolean {
    return this.moves > 0 || this.phase !== "balance";
  }
  selectBellWaybill(id: string): boolean {
    const index = BELL_WAYBILLS.findIndex((w) => w.id === id);
    if (index < 0) return false;
    this.fogBell = true;
    this.waybillIndex = index;
    this.reset(false);
    return true;
  }
  installMeshyBell(model: THREE.Object3D): boolean {
    if (!this.harbor?.bellModelSlot) return false;
    const brass = new THREE.MeshStandardMaterial({
      color: "#c8872b",
      roughness: 0.42,
      metalness: 0.08,
    });
    const iron = new THREE.MeshStandardMaterial({
      color: "#18282d",
      roughness: 0.72,
      metalness: 0.05,
    });
    this.track(brass);
    this.track(iron);
    const makeBell = (targetHeight: number): THREE.Group => {
      const instance = model.clone(true);
      instance.traverse((part) => {
        if (!(part as THREE.Mesh).isMesh) return;
        const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        mesh.material = mesh.name.includes("035") ? iron : brass;
      });
      const box = new THREE.Box3().setFromObject(instance);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = targetHeight / Math.max(size.y, 0.001);
      instance.scale.multiplyScalar(scale);
      instance.position.set(
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale
      );
      const placed = new THREE.Group();
      placed.add(instance);
      return placed;
    };
    this.harbor.bellModelSlot.add(makeBell(0.68));
    this.harbor.quayBellSlot.add(makeBell(0.43));
    this.harbor.proceduralBell.visible = false;
    this.harbor.proceduralQuayBell.visible = false;
    return true;
  }
  private get par(): number {
    return this.fogBell ? this.waybill.par : 5;
  }
  private cleanCrossing(): boolean {
    return (
      this.fogBell &&
      this.catches === 0 &&
      this.cracks === 0 &&
      this.moves <= this.par
    );
  }
  private keeperMarks(): SledMark[] {
    if (!this.sledActive) return [];
    const marks: SledMark[] = [];
    if (this.landingGrade === "soft" && this.cracks === 0)
      marks.push("Soft landing");
    if (this.handsOff) marks.push("Hands off");
    if (this.pushes === 1) marks.push("One push");
    return marks;
  }
  private outcomeVerdict(): string {
    const parts: string[] = [];
    if (this.catches > 0)
      parts.push(`${this.catches} catch${this.catches > 1 ? "es" : ""}`);
    if (this.cracks > 0)
      parts.push(`${this.cracks} crack${this.cracks > 1 ? "s" : ""}`);
    if (parts.length) return parts.join(" · ");
    return this.moves <= this.par ? "Clean crossing" : "No catches";
  }
  private cargoAtRamp(): boolean {
    return this.sledActive
      ? this.sledPos >= SLED_PLATE_S - SLED_PLATE_EPS
      : this.porter === 3;
  }
  private cleatHeld(): boolean {
    return (
      this.fogBell &&
      !this.waybill.spill &&
      this.phase === "balance" &&
      Math.abs(this.targetTilt()) > this.waybill.safeDegrees
    );
  }

  override build(): void {
    this.harbor = buildHarbor(this.root, (resource) => {
      this.track(resource);
    });
    this.previewPending = true;
    this.preview = undefined; // fresh build owns a fresh placard
  }
  override editUpdate(): void {
    // Passive edit-mode docket: the owner opens in a close deck crop and the
    // platform Play control sits top-center. One placard, no camera seizure.
    if (!this.preview) this.preview = this.ui.create(previewHud);
    if (!this.previewPending) return;
    this.previewPending = false;
    this.frameCamera();
  }
  override start(): void {
    this.preview?.setVisible(false); // play begins — the boarding hint retires
    this.fogBell = this.startingCargo === "bell";
    const named = BELL_WAYBILLS.findIndex((w) => w.id === this.startingChallenge);
    this.waybillIndex = this.fogBell && named >= 0 ? named : 0;
    const host = globalThis as {
      matchMedia?: (query: string) => { matches: boolean };
    };
    try {
      this.calm =
        this.holdCrewPoses ||
        (host.matchMedia?.("(prefers-reduced-motion: reduce)").matches ??
          false);
    } catch {
      this.calm = true;
    }
    this.hud = this.ui.create(ferryHud);
    this.retry = this.ui.create(retryHud);
    this.track(this.retry.onAction("retry", () => this.reset(true)));
    this.track(
      this.retry.onAction("manifest", () => {
        if (this.phase !== "delivered") return; // stale taps never advance
        if (!this.fogBell) {
          this.fogBell = true;
          this.waybillIndex = 0;
        } else if (this.waybillIndex < BELL_WAYBILLS.length - 1) {
          this.waybillIndex++;
        } else {
          this.fogBell = false;
          this.waybillIndex = 0;
        }
        this.reset(true);
      })
    );
    this.track(this.retry.onAction("share", () => this.shareResult()));
    this.spillCard = this.ui.create(spillHud);
    this.track(this.spillCard.onAction("recover", () => this.reset(true)));
    this.controls = this.ui.create(controlHud);
    if (this.captureMode) {
      // Capture uses keyboard control and one large caption. The ordinary
      // player HUD remains live for state/tests but visually leaves the feed.
      this.hud.setVisible(false);
      this.controls.setVisible(false);
      this.retry?.setVisible(false);
      this.spillCard?.setVisible(false);
      this.film = this.ui.create(creatorHud);
    }
    const c = this.controls;
    this.track(c.onAction("left", () => this.paneStep(-1)));
    this.track(c.onAction("right", () => this.paneStep(1)));
    this.track(c.onAction("swap", () => this.swapCrew()));
    this.track(
      c.onAction("hint", () => {
        if (this.phase !== "balance") return;
        this.hint = Math.min(2, this.hint + 1);
        this.edgeCue = "";
        this.updateHud();
      })
    );
    this.track(c.onAction("retry", () => this.reset(true)));
    // Native touch affordances stay off; the panel is the only touch layer.
    this.world.input.setTouchControls({
      buttons: [],
      stickSize: 0,
      jumpSize: 0,
      interactSize: 0,
    });
    this.reset(false);
  }
  private frameCamera(): void {
    const camera = this.world.camera;
    camera.up.set(0, 1, 0);
    const eye = this.captureMode ? CREATOR_EYE : SHORE_EYE;
    const look = this.captureMode ? CREATOR_LOOK : SHORE_LOOK;
    camera.position.set(eye[0], eye[1], eye[2]);
    camera.lookAt(look[0], look[1], look[2]);
    if (camera instanceof THREE.PerspectiveCamera) {
      const aspect = Math.max(0.2, camera.aspect);
      const widthNeed = this.captureMode ? 0.34 : 0.293;
      const halfTan = Math.max(
        0.203,
        Math.min(0.24, 0.203 + 0.08 * Math.max(0, aspect - 1.78)),
        widthNeed / aspect
      );
      const fov = (2 * Math.atan(halfTan)) / RAD;
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }
  }
  override playCameraStart(): [number, number, number] {
    return [...(this.captureMode ? CREATOR_EYE : SHORE_EYE)];
  }
  private reset(interactive: boolean): void {
    this.porter = this.fogBell ? this.waybill.startPorter : 0;
    this.hand = this.fogBell ? this.waybill.startHand : 0;
    this.sledPos = this.sledActive ? this.waybill.startSled ?? 0 : 0;
    this.sledV = 0;
    this.handleHeld = this.sledActive;
    this.landingGrade = "";
    this.arrivalSpeed = 0;
    this.moves =
      this.angle =
      this.steady =
      this.slide =
        0;
    this.porterX = this.porter * STATION_STEP;
    this.handX = this.hand * STATION_STEP;
    this.angle = this.targetTilt(); // authored starting trim is visible at once
    this.activePorter = true;
    this.cleatState = this.cleatHeld();
    this.phase = "balance";
    this.lowReported = false;
    this.hint = 0;
    this.edgeCue = "";
    this.freedCue = "";
    this.catches = 0;
    this.trimStreak = 0;
    this.sway = 0;
    this.swayVelocity = 0;
    this.crossingTime = 0;
    this.cleatState = false;
    this.spillTime = 0;
    this.spillDir = 1;
    this.spillShown = false;
    this.lastHud = "";
    this.lastMover = null;
    this.homecoming = 0;
    this.hornAnswered = false;
    this.wakeAt = -1;
    this.cracks = 0;
    this.pushes = 0;
    this.handsOffFrom = null;
    this.handsOff = false;
    this.crackCue = "";
    this.jolt = 0;
    this.split = false;
    this.rollTone = 0;
    this.chipStates = [];
    for (const chip of this.harbor.chips.children) chip.visible = false;
    // Interactive retries skip both one-time gestures; they already know Q.
    // The readying pose and footprint belong to the glass crossing only.
    this.preparing = !interactive && !this.fogBell;
    this.prepTime = 0;
    // Direct bell starts never earn the first-crossing snag gesture either.
    this.invited = interactive || this.fogBell;
    this.inviteTime = -1;
    this.repeatRun = interactive;
    const h = this.harbor;
    this.poseMailboat();
    this.retry?.set({ result: "", receipt: "" });
    h.deck.add(h.cargo);
    h.cargo.rotation.z = 0;
    // The lighthouse keeps the glass's light through the bell crossing.
    h.lamp.color.set(this.fogBell ? "#ffd37e" : "#203841");
    h.lamp.emissive.set(this.fogBell ? "#ffad43" : "#000000");
    this.retry?.setVisible(false);
    this.spillCard?.setVisible(false);
    this.updateSafeMarks();
    this.updateScene();
    this.frameCamera();
    this.updateHud();
    if (interactive) this.tone(294, 0.1, 0.045);
    this.report("reset");
  }
  private emit(name: string, detail: Record<string, unknown> = {}): void {
    (
      this.world as {
        event?: (name: string, detail?: Record<string, unknown>) => void;
      }
    ).event?.(name, detail);
  }
  private hostShare(text: string): boolean | Promise<boolean> {
    return (
      (this.world as { share?: (text: string) => boolean | Promise<boolean> })
        .share?.(text) ?? false
    );
  }
  private report(event: string): void {
    if (this.diagnostics)
      this.log(event, {
        porter: this.porter,
        deckhand: this.hand,
        angle: Math.round(this.angle * 100) / 100,
        moves: this.moves,
        phase: this.phase,
        active: this.activePorter ? "porter" : "deckhand",
      });
  }
  private paneStep(direction: number): void {
    if (this.phase !== "balance") return;
    this.emit("first_input", { input: "button" });
    this.step(direction);
    this.updateScene();
    this.updateHud(); // blocked button presses answer immediately, not next tick
  }
  private canStep(direction: number): boolean {
    const station = this.activePorter ? this.porter : this.hand;
    if (
      direction < 0
        ? station <= (this.activePorter ? 0 : -3)
        : station >= (this.activePorter ? 3 : 0)
    )
      return false;
    // While the cleat holds the bell, only backing off or rebalancing stays
    // legal — pushing the load forward against the catch isn't a move.
    if (this.activePorter && direction > 0 && this.cleatHeld()) return false;
    // A ratcheted sled commits every push toward shore. It is a routing
    // constraint, not a rail cap: Mara can no longer use backward steps as
    // free correction once the sled has clicked forward.
    if (
      this.fogBell &&
      this.waybill.ratchet &&
      this.activePorter &&
      direction < 0
    )
      return false;
    return true;
  }
  private step(direction: number): void {
    this.cancelPrep(); // any first attempted movement ends the readying pose
    const prior = this.activePorter ? this.porter : this.hand;
    if (!this.canStep(direction)) {
      // A blocked push is information, not a move. Rail ends name the open
      // direction; a cleat catch leaves the word to the held-state cue.
      this.hint = 0; // a deliberate blocked press is acknowledged, not queued
      const atRailEnd =
        direction < 0
          ? prior <= (this.activePorter ? 0 : -3)
          : prior >= (this.activePorter ? 3 : 0);
      const ratchetBlocked =
        this.fogBell &&
        this.waybill.ratchet &&
        this.activePorter &&
        direction < 0 &&
        !atRailEnd;
      if (ratchetBlocked)
        this.edgeCue = "The ratchet holds the sled. It will not roll back.";
      else if (atRailEnd)
        this.edgeCue = `Rail ends here. Step ${direction < 0 ? "right" : "left"}.`;
      return;
    }
    const next = prior + direction;
    const beforeStatic = this.staticTilt();
    if (this.activePorter) this.porter = next;
    else this.hand = next;
    if (this.sledActive && this.activePorter) {
      if (direction < 0) {
        // Stepping seaward lets go of the handle; Mara can push, never pull.
        if (this.handleHeld) this.handsOffFrom = this.sledPos;
        this.handleHeld = false;
      } else if (
        this.handleHeld ||
        (prior <= this.sledPos + SLED_CONTACT_EPS &&
          next + SLED_CONTACT_EPS >= this.sledPos)
      ) {
        // Stepping toward shore into the sled pushes it ahead of Mara and
        // takes the handle again. Walking ahead of her never pushes.
        this.handleHeld = true;
        this.sledV = 0;
        this.pushes++;
        this.handsOffFrom = null;
        const pushed = Math.min(
          SLED_PLATE_S,
          Math.max(this.sledPos, next + SLED_AHEAD)
        );
        if (pushed >= SLED_PLATE_S) {
          if (this.sledPos < SLED_PLATE_S - 1e-4) this.onSledArrival(0);
          this.sledPos = SLED_PLATE_S;
        } else {
          this.sledPos = pushed;
        }
      } else this.handleHeld = false;
    }
    this.crackCue = "";
    if (this.fogBell && this.waybill.sway)
      this.swayVelocity +=
        (this.staticTilt() - beforeStatic) *
        this.waybill.sway *
        (this.activePorter ? 1.45 : 0.35);
    this.freedCue = "";
    this.moves++;
    if (this.activePorter) this.trimStreak = 0;
    else this.trimStreak++;
    this.steady = 0;
    this.hint = 0;
    this.edgeCue = "";
    this.lastMover = this.activePorter ? "porter" : "hand";
    this.inviteTime = -1; // real progress retires the snag gesture
    this.tone(
      this.activePorter ? 220 + this.porter * 29 : 174 - this.hand * 14,
      0.105,
      0.055,
      0,
      "triangle"
    );
    this.report("move");
  }
  private cancelPrep(): void {
    if (!this.preparing) return;
    this.preparing = false;
    this.poseCrew(); // rig and footprint return to neutral immediately
  }
  private swapCrew(): void {
    if (this.phase !== "balance") return;
    this.cancelPrep();
    this.activePorter = !this.activePorter;
    this.hint = 0;
    this.edgeCue = "";
    this.lastMover = null;
    this.freedCue = "";
    this.crackCue = "";
    // Someone who already found Q never needs the snag invitation.
    this.invited = true;
    this.inviteTime = -1;
    this.tone(this.activePorter ? 440 : 330, 0.12, 0.04);
    this.updateScene(); // marker, boots and role tag move now, not later
    this.updateHud();
    this.report("swap");
  }
  private staticTilt(): number {
    // The third-body prototype adds the sled's own weight at its real
    // position on the rail; other waybills keep their authored step weights.
    if (this.sledActive)
      return (
        this.waybill.porterTilt * this.porter +
        this.waybill.handTilt * this.hand +
        (this.waybill.sledTilt ?? 0) * this.sledPos
      );
    return this.fogBell
      ? this.waybill.porterTilt * this.porter + this.waybill.handTilt * this.hand
      : 4 * this.porter + 6 * this.hand;
  }
  private swellOffset(): number {
    if (!this.fogBell || !this.waybill.swell || this.phase !== "balance") return 0;
    // Slow deterministic harbor breathing: readable enough to time, strong
    // enough that holding a notch can become a mistake.
    return this.waybill.swell * Math.sin((2 * Math.PI * this.crossingTime) / 7.2);
  }
  private targetTilt(): number {
    return (
      this.staticTilt() +
      (this.fogBell && this.waybill.sway ? this.sway : 0) +
      this.swellOffset()
    );
  }
  private integrateSway(dt: number): void {
    const coupling = this.fogBell ? this.waybill.sway ?? 0 : 0;
    if (!coupling || this.phase !== "balance") {
      this.sway = 0;
      this.swayVelocity = 0;
      return;
    }
    // A light pendulum in degree units: quick weight transfers ring the rope
    // sling; waiting damps it. The player can either wait or use the swing.
    const omega = (2 * Math.PI) / 1.85;
    const damping = 2 * 0.38 * omega;
    this.swayVelocity += (-omega * omega * this.sway - damping * this.swayVelocity) * dt;
    this.sway += this.swayVelocity * dt;
    if (Math.abs(this.sway) < 0.015 && Math.abs(this.swayVelocity) < 0.04) {
      this.sway = 0;
      this.swayVelocity = 0;
    }
  }
  private updateCleatState(): void {
    if (this.phase !== "balance" || !this.fogBell || this.waybill.spill) {
      this.cleatState = false;
      return;
    }
    const held = this.cleatHeld();
    if (held === this.cleatState) return;
    this.cleatState = held;
    if (held) {
      ++this.catches;
      // The brake is now physically meaningful, not merely a lockout: it
      // arrests most of the sling's momentum. A player can spend a catch to
      // stabilize a dangerous swing, while clean play preserves momentum and
      // avoids the cost. In the sled model the brake clamps the sled dead.
      this.sway *= 0.18;
      this.swayVelocity = 0;
      this.sledV = 0;
      this.handsOffFrom = null;
      if (!this.playBaked("cleat-catch", 0.72))
        this.tone(150, 0.09, 0.04, 0, "square"); // the cleat's clank, once
      if (this.catches === 1) this.playBaked("keeper-caught", 0.82, 0.42);
    } else {
      this.freedCue = "Brake released. The bell can move again.";
      this.playBaked("sled-release", 0.66);
    }
  }
  private playLandingSound(rough: boolean): void {
    if (rough) {
      this.tone(98, 0.28, 0.05, 0, "square");
      this.tone(146.8, 0.32, 0.028, 0.012, "triangle");
    } else {
      this.tone(392, 0.34, 0.03, 0, "sine", 0.015);
      this.tone(587.33, 0.3, 0.02, 0.045, "sine", 0.02);
    }
  }
  private onSledArrival(speed: number): void {
    const soft = speed <= SOFT_ARRIVAL_SPEED;
    this.landingGrade = soft ? "soft" : "hard";
    this.arrivalSpeed = speed;
    const rolled = speed > 0;
    const misaligned = Math.abs(this.targetTilt()) > 2;
    const before = this.cracks;
    // A rolling arrival can slam the ramp lip misaligned or land hard.
    // A pushed arrival is controlled and counts as a soft placement.
    if (rolled && !soft) this.crackBell("Hard landing");
    if (rolled && misaligned) this.crackBell("Ramp lip");
    if (this.cracks === before)
      this.playLandingSound(rolled && (!soft || misaligned));
    if (
      rolled &&
      !this.handleHeld &&
      this.handsOffFrom !== null &&
      this.handsOffFrom <= SLED_PLATE_S - SLED_HANDS_OFF_SPAN + 1e-6
    )
      this.handsOff = true;
  }
  private burstChips(): void {
    const baseX =
      (this.sledActive ? this.sledPos * STATION_STEP : this.porterX) +
      CARGO_OFFSET;
    this.chipStates = [];
    this.harbor.chips.children.forEach((child, i) => {
      if (i >= 8) return;
      const mesh = child as THREE.Mesh;
      const ang = (i / 8) * Math.PI * 2 + 0.4;
      const sp = 0.55 + (i % 3) * 0.18;
      const x = baseX + (i % 2 ? 0.12 : -0.12);
      const y = DECK_Y + 0.55;
      const z = 0.48 + ((i % 3) - 1) * 0.12;
      mesh.position.set(x, y, z);
      mesh.visible = true;
      this.chipStates.push({
        mesh,
        x,
        y,
        z,
        vx: Math.cos(ang) * sp * 0.45,
        vy: 0.9 + (i % 4) * 0.18,
        vz: Math.sin(ang) * sp * 0.35,
        t: 0,
      });
    });
  }
  private updateChips(dt: number): void {
    if (this.jolt > 0) this.jolt = Math.max(0, this.jolt - dt);
    if (!this.chipStates.length) return;
    for (const c of this.chipStates) {
      if (c.t >= 0.9) {
        c.mesh.visible = false;
        continue;
      }
      c.t += dt;
      c.vy -= 4.2 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < DECK_Y + 0.05) {
        c.y = DECK_Y + 0.05;
        c.vy = -c.vy * 0.3;
        c.vx *= 0.6;
        c.vz *= 0.6;
      }
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.x += 3 * dt;
      c.mesh.rotation.z += 2 * dt;
      if (c.t >= 0.9) c.mesh.visible = false;
    }
    this.chipStates = this.chipStates.filter((c) => c.t < 0.9);
  }
  private crackBell(cause: string): void {
    if (!this.sledActive || this.phase !== "balance" || this.cracks >= 3)
      return;
    this.cracks++;
    this.crackCue =
      this.cracks >= 3
        ? "Three cracks. The bell splits."
        : `${cause}. The bell is cracked (${this.cracks}/3).`;
    this.jolt = 0.32;
    this.burstChips();
    this.tone(104, 0.3, 0.055, 0, "square");
    this.tone(155.6, 0.34, 0.03, 0.01, "triangle", 0.012);
    this.emit("crack", { cause, cracks: this.cracks });
    this.report(`bell cracked: ${cause}`);
    if (this.cracks >= 3) this.beginSplit();
  }
  private beginSplit(): void {
    if (this.phase !== "balance") return;
    this.inviteTime = -1;
    this.harbor.cargo.getWorldPosition(this.cargoStart);
    this.root.worldToLocal(this.cargoStart);
    this.root.add(this.harbor.cargo);
    this.harbor.cargo.position.copy(this.cargoStart);
    this.phase = "spilled";
    this.split = true;
    this.spillTime = 0;
    this.spillDir = this.angle >= 0 ? 1 : -1;
    this.spillShown = false;
    this.tone(82, 0.42, 0.055, 0.08, "triangle", 0.035);
    this.emit("spill", { moves: this.moves, split: true });
    this.emit("split", { moves: this.moves });
    this.report("bell split");
  }
  private integrateSled(dt: number): void {
    if (!this.sledActive || this.phase !== "balance") return;
    const heldByMara =
      this.handleHeld && this.porter <= this.sledPos + SLED_CONTACT_EPS;
    if (this.cleatHeld() || heldByMara) {
      this.sledV = 0;
      return;
    }
    let v = this.sledV;
    const accel = SLED_GRAVITY * this.angle;
    v += (accel - SLED_DRAG * v) * dt;
    // Low tilt cannot overcome friction: the sled settles instead of creeping.
    if (Math.abs(accel) < SLED_FRICTION && Math.abs(v) < 0.05) v = 0;
    let next = this.sledPos + v * dt;
    // Mara ahead of the sled braces it at her station; she never pulls.
    if (
      this.porter > this.sledPos + SLED_CONTACT_EPS &&
      next > this.porter
    ) {
      next = this.porter;
      v = 0;
    }
    if (next >= SLED_PLATE_S) {
      const arrived = this.sledPos < SLED_PLATE_S - 1e-4;
      const speed = Math.abs(v);
      this.sledPos = SLED_PLATE_S;
      this.sledV = 0;
      if (arrived) this.onSledArrival(speed);
      return;
    }
    if (next <= 0) {
      const hit = Math.abs(v) > SLED_RAIL_SLAM_SPEED;
      this.sledPos = 0;
      this.sledV = 0;
      if (hit) this.crackBell("Stern rail");
      return;
    }
    this.sledPos = next;
    this.sledV = v;
  }
  private settled(): boolean {
    return Math.abs(this.targetTilt() - this.angle) < 0.6;
  }
  override fixedTick(dt: number): void {
    const input = this.world.input;
    let left = false,
      right = false,
      swap = false,
      retry = false;
    for (let i = 0; i < 6; i++) {
      const down = input.isDown(KEYS[i]);
      if (down && !this.held[i]) {
        if (i === 0 || i === 1) left = true;
        if (i === 2 || i === 3) right = true;
        if (i === 4) swap = true;
        if (i === 5) retry = true;
      }
      this.held[i] = down;
    }
    if (retry) {
      this.reset(true);
      return;
    }
    this.updateChips(dt);
    if (this.phase === "delivered") {
      // The post boat answers the lamp: one approach, one horn, fixed poses.
      if (this.homecoming >= 2.15) return;
      const h = this.harbor;
      const was = this.homecoming;
      this.homecoming = Math.min(2.15, was + dt);
      this.poseMailboat();
      if (!this.hornAnswered && this.homecoming >= 0.35) {
        this.hornAnswered = true;
        if (!this.fogBell) {
          // The punt pushes off, once; the ring's origin is where it left.
          this.wakeAt = this.world.time.elapsed;
          this.wakeX = h.mailboat.position.x;
          this.wakeZ = h.mailboat.position.z;
          this.tone(196, 0.3, 0.03, 0, "sine", 0.05);
        }
      }
      return;
    }
    if (this.phase === "balance") {
      if (swap || left !== right)
        this.emit("first_input", { input: "keyboard" });
      if (swap) this.swapCrew();
      if (left !== right) this.step(right ? 1 : -1);
      // Gesture clocks run after input, so a first press cancels prep before
      // its frame ever advances.
      if (this.preparing && !this.calm)
        this.prepTime = Math.min(0.5, this.prepTime + dt);
      if (this.inviteTime >= 0)
        this.inviteTime = Math.min(1, this.inviteTime + dt);
    }
    if (this.phase === "balance") this.crossingTime += dt;
    this.integrateSway(dt);
    let target = this.targetTilt();
    this.angle += (target - this.angle) * (1 - Math.exp(-7 * dt));
    const walk = Math.min(1, 11 * dt);
    this.porterX += (this.porter * STATION_STEP - this.porterX) * walk;
    this.handX += (this.hand * STATION_STEP - this.handX) * walk;
    this.integrateSled(dt);
    target = this.targetTilt();
    if (this.sledActive && this.phase === "balance") {
      this.rollTone -= dt;
      if (
        Math.abs(this.sledV) > 0.15 &&
        !this.handleHeld &&
        this.rollTone <= 0
      ) {
        const pitch = 92 + 46 * Math.min(1, Math.abs(this.sledV) / 2);
        this.tone(pitch, 0.16, 0.014, 0, "triangle", 0.05);
        this.rollTone = 0.16;
      }
    } else this.rollTone = 0;
    // The final waybill has no cleat: a quick correction can still save the
    // load while the hull is leaning, but once the plumb visibly passes its
    // notch the sled goes. The physical angle, not the target, decides.
    if (
      this.phase === "balance" &&
      this.fogBell &&
      this.waybill.spill &&
      Math.abs(this.angle) > this.waybill.safeDegrees + 0.05
    )
      this.beginSpill();
    // One invitation, only at a genuine settled snag with the porter out.
    if (
      !this.invited &&
      this.activePorter &&
      this.porter === 3 &&
      this.phase === "balance" &&
      this.settled() &&
      Math.abs(this.angle) > 2
    ) {
      this.invited = true;
      this.inviteTime = 0;
    }
    this.updateCleatState();
    this.updateScene();
    if (this.phase === "balance") {
      // A win needs the crate at the ramp AND a level target AND the settled
      // deck — transit through a level pose while swinging never counts.
      if (
        this.cargoAtRamp() &&
        Math.abs(this.angle) <= 2 &&
        Math.abs(target) <= 2 &&
        (!this.sledActive || Math.abs(this.sledV) < 0.05)
      )
        this.steady += dt;
      else this.steady = 0;
      if (
        !this.lowReported &&
        this.cargoAtRamp() &&
        this.settled() &&
        this.angle > 9
      ) {
        this.lowReported = true;
        this.tone(112, 0.18, 0.035, 0, "triangle");
        this.report("ramp misses low");
      }
      if (this.steady >= 0.5 - 1e-8) this.beginSlide();
    } else if (this.phase === "slide") {
      this.slide = Math.min(1, this.slide + dt / 0.95);
      const t = this.slide * this.slide * (3 - 2 * this.slide);
      const x = THREE.MathUtils.lerp(this.cargoStart.x, LANDING_X, t);
      const lip =
        1 - THREE.MathUtils.smoothstep(x, RAMP_END - 0.13, RAMP_END + 0.13);
      const angle = -this.angle * RAD;
      const y =
        DECK_Y +
        SURFACE +
        lip * (x * Math.tan(angle) + SURFACE * (1 / Math.cos(angle) - 1));
      this.harbor.cargo.position.set(x, y, 0.48);
      this.harbor.cargo.rotation.z = angle * lip;
      if (this.slide === 1) this.deliver();
    } else if (this.phase === "spilled") {
      this.spillTime = Math.min(1, this.spillTime + dt / 1.15);
      const t = this.spillTime;
      const skidT = Math.min(1, t / 0.42);
      const skid = skidT * skidT * (3 - 2 * skidT);
      const drop = Math.max(0, (t - 0.42) / 0.58);
      const x =
        this.cargoStart.x + this.spillDir * (1.65 * skid + 0.5 * drop);
      const y =
        this.cargoStart.y - 0.14 * skid - 1.85 * drop * drop;
      const z = this.cargoStart.z + 0.22 * drop;
      this.harbor.cargo.position.set(x, y, z);
      this.harbor.cargo.rotation.z =
        this.spillDir * (0.28 * skid + 0.82 * drop);
      if (this.spillTime === 1) this.showSpillCard();
    }
    this.updateHud();
  }
  private shareResult(): void {
    if (this.phase !== "delivered") return;
    const clean = this.cleanCrossing();
    const outcome = this.fogBell
      ? `${this.moves} moves, ${
          clean
            ? "clean crossing"
            : this.catches === 0 && this.cracks === 0
              ? "no catches"
              : this.outcomeVerdict()
        }`
      : `${this.moves} moves`;
    const text = `Counterweight Ferry ${this.waybillId.toUpperCase()}: ${outcome}. Can you beat it?`;
    const finish = (ok: boolean) => {
      this.retry?.set({ shareLabel: ok ? "Result copied" : "Copy unavailable" });
      if (ok) this.emit("share_copy", { moves: this.moves, catches: this.catches, clean });
    };
    try {
      const sent = this.hostShare(text);
      if (sent instanceof Promise) sent.then(finish).catch(() => finish(false));
      else finish(sent);
    } catch {
      finish(false);
    }
  }
  private beginSlide(): void {
    this.inviteTime = -1; // the crossing is moving; the look is over
    this.harbor.cargo.getWorldPosition(this.cargoStart);
    this.root.worldToLocal(this.cargoStart);
    this.root.add(this.harbor.cargo);
    this.harbor.cargo.position.copy(this.cargoStart);
    this.phase = "slide";
    this.tone(523, 0.19, 0.045);
    this.report("aligned for half a second; parcel sliding");
  }
  private beginSpill(): void {
    if (this.phase !== "balance") return;
    this.split = false;
    this.inviteTime = -1;
    this.harbor.cargo.getWorldPosition(this.cargoStart);
    this.root.worldToLocal(this.cargoStart);
    this.root.add(this.harbor.cargo);
    this.harbor.cargo.position.copy(this.cargoStart);
    this.phase = "spilled";
    this.spillTime = 0;
    this.spillDir = this.angle >= 0 ? 1 : -1;
    this.spillShown = false;
    if (!this.playBaked("sled-release", 0.78))
      this.tone(150, 0.09, 0.04, 0, "square");
    this.tone(82, 0.42, 0.055, 0.08, "triangle", 0.035);
    this.emit("spill", { moves: this.moves });
    this.report("bell spilled");
  }
  private showSpillCard(): void {
    if (this.spillShown) return;
    this.spillShown = true;
    const split = this.split;
    this.spillCard?.set({
      title: split ? "The bell split" : "Bell in the shallows",
      receipt: split
        ? "Three cracks and the casting gives way. The post boat can recover her, but this waybill starts again."
        : "The sled slipped its straps. The post boat can recover it, but this waybill starts again.",
      result: `${split ? "Split" : "Spilled"} after ${this.moves} move${this.moves === 1 ? "" : "s"}`,
      recoverLabel: split ? "Carry her again" : "Recover the bell",
    });
    this.spillCard?.setVisible(!this.captureMode);
    this.updateHud();
  }
  private bellReceipt(): string {
    // One sentence per waybill: enough to make the harbor answer, never a lore dump.
    const receipts: Record<string, string> = {
      "bell-01": "Bell hung. Across the fog, the post boat answers with two lantern flashes.",
      "bell-02": "Bell hung again. Someone has already chalked tomorrow's tide beneath the frame.",
      "bell-03": "Bell hung. In the rope fibers Mara finds blue wool from the missing keeper's coat.",
      "bell-04": "Bell hung. When the swell turns, a small light answers from inside the fog.",
      "bell-05": "Bell hung true. Far beyond the point, a second bell answers once.",
    };
    return receipts[this.waybill.id] ?? "Bell hung. The post boat can find the quay in fog.";
  }
  private deliver(): void {
    this.phase = "delivered";
    const lamp = this.harbor.lamp;
    lamp.color.set("#ffd37e");
    lamp.emissive.set("#ffad43");
    this.retry?.setVisible(!this.captureMode);
    const marks = this.sledActive ? this.keeperMarks() : [];
    this.retry?.set({
      title: this.fogBell ? "Bell delivered" : "Glass delivered",
      result: this.fogBell
        ? `${this.moves} moves · par ${this.par} · ${this.outcomeVerdict()}${
            marks.length ? ` · ${marks.join(" · ")}` : ""
          }`
        : `${this.moves} moves · par ${this.par}`,
      receipt: this.fogBell
        ? this.bellReceipt()
        : "The glass is ashore. The post boat has your signal.",
      manifest: this.manifestText(),
      manifestLabel: this.fogBell
        ? this.waybillIndex < BELL_WAYBILLS.length - 1
          ? "Next waybill →"
          : "Back to first crossing"
        : "Take the fog bell →",
      retryLabel: this.fogBell ? `Replay ${this.waybill.id}` : "Cross again",
      shareLabel: "Copy result",
    });
    this.updateScene(); // verdict tags off, controls hidden via hud state
    if (this.fogBell) {
      // The baked brass toll leads; the keeper answers once the bell is hung.
      if (!this.playBaked("bell-toll", 0.9)) {
        this.tone(174.61, 0.4, 0.05, 0, "sine", 0.03);
        this.tone(130.81, 0.6, 0.05, 0.22, "sine", 0.04);
      }
      this.playBaked("keeper-delivered", 0.82, 1.05);
    } else {
      // Glass resonance, not a synth flourish — the lamp answering.
      this.tone(659, 0.24, 0.03, 0, "sine", 0.012);
    }
    this.emit("delivery", {
      moves: this.moves,
      catches: this.catches,
      cracks: this.cracks,
      marks: this.keeperMarks(),
      clean: this.cleanCrossing(),
    });
    this.report(this.fogBell ? "Bell delivered" : "Glass delivered");
  }
  private manifestText(): string {
    const name = this.fogBell ? `${this.waybill.id.toUpperCase()} · ` : "GLASS · ";
    return `WICK SOUND · ${name}${this.waybillNumber}/${this.waybillCount}`;
  }
  private updateSafeMarks(): void {
    // The brass plate is built once; each waybill moves its ticks to the
    // authored angular width rather than drawing a false fixed ±6° limit.
    const marks = this.harbor.safeMarks.children;
    if (marks.length < 4) return;
    const rad = (this.waybill.safeDegrees * Math.PI) / 180;
    const tipY = 1.06 - 0.78 * Math.cos(rad);
    marks[0].position.set(0.34, tipY, -0.005);
    marks[1].position.set(0.34 - 0.78 * Math.sin(rad), tipY, 0.01);
    marks[2].position.set(0.34 + 0.78 * Math.sin(rad), tipY, 0.01);
    marks[3].position.set(0.34, tipY + 0.055, 0.008);
  }
  private poseMailboat(): void {
    const h = this.harbor;
    if (this.fogBell) {
      // The boat already answered the glass: alongside, pennant raised,
      // keeper's arm still up — no repeat arrival for the bell.
      h.mailboat.position.set(6.05 + 1.6, 0.05, 5.2 - 2.5);
      h.replyPennant.visible = true;
      h.keeperArm.rotation.z = -0.35 - 1.65;
      return;
    }
    const t = Math.min(1, Math.max(0, (this.homecoming - 0.35) / 1.8));
    const e = t * t * (3 - 2 * t);
    h.mailboat.position.set(6.05 + 1.6 * e, 0.05, 5.2 - 2.5 * e);
    h.replyPennant.visible = this.homecoming >= 0.35;
    h.keeperArm.rotation.z = -0.35 - 1.65 * Math.min(1, this.homecoming / 0.55);
  }
  private updateScene(): void {
    const h = this.harbor;
    const jolt =
      this.jolt > 0
        ? Math.abs(Math.sin(this.jolt * 42)) * 0.03 * (this.jolt / 0.32)
        : 0;
    h.deck.position.y = DECK_Y - jolt;
    h.deck.rotation.z = -this.angle * RAD;
    h.porter.position.x = this.porterX;
    h.deckhand.position.x = this.handX;
    h.porterRing.visible = this.activePorter;
    h.handRing.visible = !this.activePorter;
    h.porterBoots.visible = this.activePorter;
    h.handBoots.visible = !this.activePorter;
    h.porterTag.visible = this.activePorter;
    h.handTag.visible = !this.activePorter;
    // Plumb string stays world-vertical while the deck rolls under it.
    h.plumb.rotation.z = this.angle * RAD;
    // Dock verdict tags appear only on a settled mismatch at the ramp: no
    // "Too low" while the crate is still swinging or merely passing through.
    const settledMiss =
      this.phase === "balance" && this.cargoAtRamp() && this.settled();
    h.lowTag.visible = settledMiss && this.angle > 2;
    h.highTag.visible = settledMiss && this.angle < -2;
    if (this.phase === "balance") {
      h.cargo.position.set(
        (this.sledActive ? this.sledPos * STATION_STEP : this.porterX) +
          CARGO_OFFSET,
        SURFACE,
        0.48
      );
      h.cargo.rotation.z = this.fogBell && this.waybill.sway ? -this.sway * RAD * 1.35 : 0;
    }
    // Crossing dressing: the load being carried, the safe-band notches and
    // the cleat's live latch; the hung bell stays once it lands.
    h.glassLoad.visible = !this.fogBell;
    h.bellLoad.visible = this.fogBell && this.phase !== "delivered";
    for (let i = 0; i < h.bellCracks.children.length; i++)
      h.bellCracks.children[i].visible = this.cracks > i;
    for (let i = 0; i < h.quayCracks.children.length; i++)
      h.quayCracks.children[i].visible =
        this.cracks > i && this.phase === "delivered";
    // The sled's waybill tag introduces the load at the bell opening and on
    // Hint, then tucks away once there's real progress to describe.
    h.cargoTag.visible =
      this.fogBell &&
      this.phase === "balance" &&
      (this.moves === 0 || this.hint > 0);
    // The empty gallows waits by the quay for the whole bell run; the hung
    // bell is only the delivered bell's destination — never alongside the
    // sled still carrying it, and gone on retry.
    h.quayFrame.visible = this.fogBell;
    h.quayBell.visible = this.fogBell && this.phase === "delivered";
    h.safeMarks.visible = this.fogBell && this.phase === "balance";
    h.cleatArm.visible = this.fogBell && !this.waybill.spill;
    h.cleatArm.rotation.z = this.cleatHeld() ? -0.95 : 0;
    h.ratchetRack.visible =
      this.fogBell && !!this.waybill.ratchet && this.phase === "balance";
    this.poseCrew();
  }
  private poseCrew(): void {
    const h = this.harbor;
    // Ready: porter plants the right boot and takes the handle's slack once.
    const raw = Math.min(1, this.prepTime / 0.5);
    const p = this.preparing ? (this.calm ? 1 : raw * raw * (3 - 2 * raw)) : 0;
    // Invite: porter looks across, then the deckhand lifts toward the pack.
    const on = this.inviteTime >= 0;
    const gRaw = on ? Math.min(1, this.inviteTime / 0.35) : 0;
    const g = this.calm ? (on ? 1 : 0) : gRaw * gRaw * (3 - 2 * gRaw);
    const tRaw = on
      ? Math.min(1, Math.max(0, (this.inviteTime - 0.2) / 0.4))
      : 0;
    const tap = this.calm ? (on ? 1 : 0) : tRaw * tRaw * (3 - 2 * tRaw);
    h.nextPrint.visible = this.preparing;
    const pr = h.porterRig;
    // Right shoulder shifts down/forward so the wrist meets the crate handle
    // (~.39,.39 body-local); the wrist itself is never rotated off it.
    pr.arms[1].position.set(0.26, 0.93 - 0.17 * p, 0.02 + 0.05 * p);
    pr.arms[0].rotation.z = 0.7 * p; // left arm braces toward the crate
    pr.legs[1].position.x = 0.16 + 0.1 * p;
    pr.legs[1].position.y =
      this.preparing && !this.calm ? 0.09 * Math.sin(Math.PI * raw) : 0;
    pr.head.rotation.y = -0.9 * g; // the porter looks across at the snag
    const flinch =
      this.jolt > 0 ? Math.sin(Math.min(1, this.jolt / 0.32) * Math.PI) : 0;
    pr.head.position.y = 1.1 - 0.05 * flinch;
    h.handRig.head.position.y = 1.1 - 0.04 * flinch;
    h.handRig.arms[0].rotation.z = -1.15 * tap; // hand rises to the brass pack
    h.handRig.arms[0].position.x = -0.35 + 0.15 * tap; // glove meets the pack
  }
  private updateHud(): void {
    const target = this.targetTilt();
    const staticTarget = this.staticTilt();
    const settled = this.settled();
    const slingMoving =
      this.fogBell &&
      !!this.waybill.sway &&
      (Math.abs(this.sway) > 0.35 || Math.abs(this.swayVelocity) > 1.2);
    const swellMoving =
      this.fogBell && !!this.waybill.swell && Math.abs(this.swellOffset()) > 0.35;
    const onRamp = this.cargoAtRamp();
    const low = this.angle > 2;
    const high = this.angle < -2;
    const settledMiss = onRamp && settled && (low || high);

    const held = this.cleatHeld();
    const status =
      this.phase === "slide"
        ? this.fogBell
          ? "Bell crossing"
          : "Parcel crossing"
        : this.phase === "spilled"
          ? this.split
            ? "Bell split"
            : "Bell in the shallows"
          : this.phase === "delivered"
            ? this.fogBell
              ? "Bell delivered"
              : "Glass delivered"
            : held
            ? `Brake holding · dock ${target > 0 ? "low" : "high"}`
            : this.fogBell
              ? onRamp && Math.abs(this.angle) <= 2 && Math.abs(target) <= 2
                ? "Marks aligned"
                : this.sledActive && Math.abs(this.sledV) > 0.05
                  ? "Sled rolling"
                : !settled
                  ? slingMoving
                    ? "Sling swinging"
                    : swellMoving
                      ? "Swell moving"
                      : "Deck settling"
                  : Math.abs(target) === this.waybill.safeDegrees
                    ? `Safe limit · dock ${target > 0 ? "low" : "high"}`
                    : Math.abs(this.angle) <= 2 && Math.abs(target) <= 2
                      ? "Inside safe band"
                      : low
                        ? "Ramp low"
                        : high
                          ? "Ramp high"
                          : "Ramp level"
              : settledMiss
                ? low
                  ? "Too low"
                  : "Too high"
                : onRamp && Math.abs(this.angle) <= 2 && Math.abs(target) <= 2
                  ? "Marks aligned"
                  : !settled
                    ? "Deck settling"
                    : Math.abs(this.angle) <= 2
                      ? "Ramp level"
                      : low
                        ? "Ramp low"
                        : "Ramp high";

    const leftBlocked = !this.canStep(-1),
      rightBlocked = !this.canStep(1);
    // Exactly one cue at a time, from current state — never a stacked list.
    let cue = "",
      offerSwap = false,
      glowLeft = false,
      glowRight = false;
    const loadName = this.fogBell ? "bell" : "glass";
    if (this.phase === "balance") {
      if (held) {
        // The cleat's state outranks everything: at a rail cap the advice is
        // still the rebalance, never a dead end.
        const toward = target > 0 ? "left" : "right";
        const cause = this.waybill.sway
          ? "The sling swung the plumb out. "
          : this.waybill.swell
            ? "The swell carried the plumb out. "
            : "";
        if (this.activePorter) {
          offerSwap = true;
          cue =
            this.hint > 0
              ? `The cleat is only a brake, not the hanger. Move the deckhand ${toward} to release it.`
              : `${cause}Switch to Bram, the deckhand. Step ${toward} to release the brake.`;
        } else {
          // The freeing step is always legal while the catch holds.
          glowLeft = target > 0;
          glowRight = target < 0;
          cue =
            this.hint > 0
              ? `The cleat is only a brake, not the hanger. Step ${toward} to release it.`
              : `${cause}Step ${toward} to release the brake.`;
        }
      } else if (
        this.fogBell &&
        !onRamp &&
        Math.abs(target) === this.waybill.safeDegrees &&
        this.moves > 0 &&
        this.hint > 0
      ) {
        cue =
          target > 0
            ? "Shift some weight left before the next push."
            : "A step toward shore will bring the plumb line back inside.";
      } else if (this.hint > 0 && !onRamp) {
        // Explicit help beats everything while the crate isn't at the ramp.
        cue = this.activePorter
          ? this.fogBell
            ? this.sledActive
              ? this.waybill.spill
                ? "This sled has no cleat. Trim her level before the ramp lip, and keep the plumb inside the brass notches or the bell spills."
                : "Mara pushes from behind or steps seaward to let the sled run. Trim her level before the ramp lip; the brake stops her dead at the cost of a catch."
              : this.waybill.spill
                ? "The brass bell rides on an unlashed sled. There is no cleat: if the plumb passes a brass notch, the bell slips into the shallows."
                : "The brass bell rides on the sled. Keep the plumb line between the brass notches; if the brake holds the sled, shift weight to release it."
            : "Step right to bring the glass to the ramp."
          : "Switch to the porter to move the load.";
      } else if (
        this.fogBell &&
        this.waybill.swell &&
        onRamp &&
        Math.abs(staticTarget) <= 2 &&
        Math.abs(target) > 2
      ) {
        cue = "The trim is sound; the swell is carrying the plumb. Wait for slack water.";
      } else if (
        this.fogBell &&
        (this.waybill.swell || this.waybill.sway) &&
        onRamp &&
        Math.abs(staticTarget) > 2 &&
        Math.abs(staticTarget) <= 3.5
      ) {
        // Dynamic force is not only a hazard here: the close static trim can
        // become a delivery when the player reads the water/sling correctly.
        cue = "The trim is close. Time the water and sling to bring the marks together.";
      } else if (settledMiss) {
        // A settled mismatch beats a clamped press: a keyboard non-move
        // can't hide the direction that actually fixes the ramp.
        const explain = low
          ? `The ${loadName} is pulling the dock end down. Move the deckhand away from shore to lift it.`
          : "The ballast is holding the far end down. Bring the deckhand toward shore to lower the ramp.";
        if (this.activePorter) {
          offerSwap = true;
          cue =
            this.hint > 0
              ? explain
              : low
                ? "Switch crew, then step left to raise the ramp."
                : "Switch crew, then step right to lower the ramp.";
        } else {
          // The advised direction is always legal at a settled miss.
          glowLeft = low;
          glowRight = !low;
          cue =
            this.hint > 0
              ? explain
              : low
                ? "Step left to raise the ramp."
                : "Step right to lower the ramp.";
        }
      } else if (onRamp && Math.abs(target) <= 2) {
        cue = `The ${loadName} is lining up.`;
      } else if (onRamp && !settled) {
        cue = "Let the ferry settle.";
      } else if (
        this.fogBell &&
        this.waybill.swell &&
        !onRamp &&
        Math.abs(target) > this.waybill.safeDegrees - 1.2
      ) {
        cue = "The swell is near a brass notch. Wait for slack water, or trim first.";
      } else if (
        this.edgeCue === "The ratchet holds the sled. It will not roll back."
      ) {
        // A ratchet refusal is immediate input feedback and must outrank the
        // ambient sling note; otherwise the blocked push feels silent again.
        cue = this.edgeCue;
      } else if (
        this.fogBell &&
        this.waybill.sway &&
        slingMoving &&
        !onRamp &&
        this.moves > 0
      ) {
        cue = "The sling is still swinging. Wait, or time the next step.";
      } else if (
        this.sledActive &&
        Math.abs(this.sledV) > 0.05 &&
        !onRamp
      ) {
        cue = "She's running. Trim her down, or let the brake catch her.";
      } else if (this.crackCue) {
        cue = this.crackCue;
      } else if (this.freedCue) {
        // One confirmation that the catch let go, until the next cue wins.
        cue = this.freedCue;
      } else if (
        this.fogBell &&
        !onRamp &&
        Math.abs(target) === this.waybill.safeDegrees &&
        this.moves > 0
      ) {
        // Sitting on the brass notch: the next lean trips the catch.
        cue =
          target > 0
            ? this.waybill.spill
              ? "One more step toward the dock will spill the bell."
              : "One more step toward the dock will engage the brake."
            : this.waybill.spill
              ? "One more step away from the dock will spill the bell."
              : "One more step away from the dock will engage the brake.";
      } else if (
        this.fogBell &&
        !this.activePorter &&
        this.trimStreak >= 3 &&
        this.hint === 0
      ) {
        // A long trim-only oscillation is usually a role misunderstanding,
        // not a hard balance problem. Name the division of labour in place.
        offerSwap = true;
        cue = "Bram trims; Mara moves the load. Switch crew to push.";
      } else if (this.edgeCue && this.hint === 0) {
        // A clamped rail press names the one open direction. Explicit hints
        // and aligned endings still win.
        cue = this.edgeCue;
      } else if (
        this.moves === 0 &&
        this.fogBell &&
        this.activePorter
      ) {
        cue = `${this.waybill.spill ? "The brass bell rides on an unlashed sled." : "The brass bell rides on the sled."} ${this.waybill.title}: ${this.waybill.brief} Hang it on the empty frame beside the lighthouse; the post boat needs it in fog.`;
      } else if (
        this.moves === 0 &&
        !this.repeatRun &&
        !this.fogBell &&
        this.activePorter &&
        this.preparing
      ) {
        cue =
          "Our post boat needs that light. Step right to roll the glass toward shore.";
        glowRight = true;
      } else if (
        !this.fogBell &&
        this.moves === 1 &&
        this.lastMover === "porter" &&
        this.activePorter &&
        this.porter === 1
      ) {
        cue = "Mara: The glass is riding with me.";
      } else if (
        !this.fogBell &&
        this.moves === 1 &&
        this.lastMover === "hand" &&
        !this.activePorter &&
        this.hand === -1
      ) {
        cue = "Bram: Feel the dock end rise?";
      } else {
        cue = this.activePorter
          ? this.fogBell
            ? "Read the plumb line before the next step."
            : "Watch the ferry settle before the next step."
          : "Watch the painted marks as you move.";
      }
    }

    const help = this.phase === "balance" ? LEGEND : "";
    // Waybill vignette: one illustration per phase, from real positions —
    // load approaching, rebalancing, landing. Backtracking moves it back.
    const beatIdx =
      this.phase === "spilled"
        ? 1
        : this.phase !== "balance" || (onRamp && Math.abs(target) <= 2)
          ? 2
          : held || onRamp || !this.activePorter
            ? 1
            : 0;
    const beatName = ["Cargo", "Trim", "Landing"][beatIdx];
    const worker = this.activePorter ? "Porter" : "Deckhand";
    const announcement =
      this.phase === "slide"
        ? `${this.fogBell ? "Bell" : "Glass"} crossing.`
        : this.phase === "spilled"
          ? `Bell ${this.split ? "split" : "spilled"} after ${this.moves} move${this.moves === 1 ? "" : "s"}.`
          : this.phase === "delivered"
            ? `${this.fogBell ? "Bell" : "Glass"} delivered in ${this.moves} moves. Par ${this.par}.${
                this.fogBell
                  ? ` ${this.outcomeVerdict()}.` +
                    (this.sledActive && this.keeperMarks().length
                      ? ` ${this.keeperMarks().join(", ")}.`
                      : "")
                  : ""
              }`
          : (this.moves === 0
                ? `${
                    this.fogBell ? "Bring the fog bell ashore" : "Get the glass ashore"
                  }. `
                : "") +
              [worker, status, cue].filter(Boolean).join(". ");
    const signature = `${this.activePorter}|${status}|${cue}|${this.moves}|${this.phase}|${offerSwap}|${help}|${leftBlocked}|${rightBlocked}|${glowLeft}|${glowRight}|${this.fogBell}|${this.catches}|${beatIdx}|${
      this.sledActive
        ? `${this.sledPos.toFixed(1)}|${this.handleHeld}|${this.landingGrade}|${Math.abs(this.sledV) > 0.05}|${this.cracks}|${this.crackCue}|${this.handsOff}|${this.pushes}`
        : ""
    }`;
    if (signature === this.lastHud) return;
    this.lastHud = signature;
    this.hud?.set({
      objective: this.fogBell ? "Bring the fog bell ashore" : "Get the glass ashore",
      manifest: this.manifestText(),
      beat: `0${beatIdx + 1} / ${beatName}`,
      hide0g: !(beatIdx === 0 && !this.fogBell),
      hide0b: !(beatIdx === 0 && this.fogBell),
      hide1: beatIdx !== 1,
      hide2: beatIdx !== 2,
      worker,
      porter: this.activePorter,
      deckhand: !this.activePorter,
      status,
      rule: "Mara moves the load · Bram trims the ferry",
      cue,
      announcement,
      end: this.phase === "delivered",
    });
    this.controls?.set({
      offerSwap,
      glowLeft,
      glowRight,
      leftBlocked,
      rightBlocked,
      help,
      off: this.phase !== "balance",
    });
    this.film?.set({
      filmTitle: this.fogBell
        ? `${this.waybill.id.toUpperCase()} · ${this.waybill.title}`
        : "COUNTERWEIGHT FERRY",
      filmLine:
        this.phase === "delivered"
          ? this.cleanCrossing()
            ? "Clean crossing"
            : `${this.moves} moves`
          : status,
      filmNote:
        this.phase === "delivered"
          ? this.fogBell
            ? `${this.moves} moves · par ${this.par}${this.catches ? ` · ${this.catches} catch${this.catches > 1 ? "es" : ""}` : " · no catches"}`
            : `${this.moves} moves · par ${this.par}`
          : this.phase === "spilled"
            ? `Spilled after ${this.moves} moves · R retries`
            : this.moves === 0 && this.fogBell
              ? this.waybill.brief
              : cue,
    });
  }
  override tick(): void {
    // The shore shot is authoritative in play: it is reasserted every play
    // tick, and it never touches the editor's own camera.
    this.frameCamera();
    const h = this.harbor;
    // Ambient visuals run on game time, unaffected by retry or crew swaps.
    h.tide.update(
      this.world.time.elapsed,
      this.calm,
      this.fogBell || this.phase === "delivered",
      this.wakeX,
      this.wakeZ,
      this.wakeAt < 0 ? -1 : this.world.time.elapsed - this.wakeAt
    );
    const context = this.world.audio.context;
    if (
      this.phase === "delivered" || // leave the air to the post boat's reply
      context.state !== "running"
    )
      return;
    if (this.world.time.elapsed >= this.nextGullAt) {
      if (this.playBaked("gull-cry", 0.3))
        this.nextGullAt = this.world.time.elapsed + 34 + Math.random() * 22;
      else this.nextGullAt = this.world.time.elapsed + 8;
    }
    // A sparse call-and-answer phrase across ~14s, rests included; the
    // catch clank and the delivery chime keep their own clear voices.
    const SCORE = [130.81, 196, 146.83, 164.81];
    const AT = [0, 1.6, 6.4, 9.8];
    const p = this.world.time.elapsed % 14;
    if (p < this.phrasePrev) this.phraseFired.fill(false);
    this.phrasePrev = p;
    for (let i = 0; i < SCORE.length; i++) {
      if (p >= AT[i] && !this.phraseFired[i]) {
        this.phraseFired[i] = true;
        // Only the edge we actually crossed sounds; notes the context slept
        // through are skipped, not burst out at once on enable.
        if (p - AT[i] < 0.3)
          this.tone(SCORE[i], 1.9, 0.011, 0, "triangle", 0.45);
      }
    }
  }
  speakOpeningOnce(): void {
    if (
      this.keeperOpeningPlayed ||
      this.fogBell ||
      this.phase !== "balance" ||
      this.moves > 0
    )
      return;
    if (this.playBaked("keeper-open", 0.82, 0.2)) this.keeperOpeningPlayed = true;
  }
  private playBaked(name: string, volume = 1, delay = 0): boolean {
    const audio = this.world.audio as {
      context?: {
        state: string;
        currentTime: number;
        destination: unknown;
        createBufferSource(): {
          buffer?: unknown;
          onended?: () => void;
          connect(node: unknown): void;
          start(when?: number): void;
        };
        createGain(): {
          gain: { value: number };
          connect(node: unknown): void;
        };
      };
      baked?: Map<string, unknown>;
    };
    const context = audio.context;
    const buffer = audio.baked?.get(name);
    if (!context || context.state !== "running" || !buffer) return false;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(context.destination);
    const when = context.currentTime + delay;
    source.onended = () => {
      // Nodes are deliberately small and one-shot; dropping references lets the graph go.
    };
    source.start(when);
    return true;
  }
  private tone(
    freq: number,
    length: number,
    volume: number,
    delay = 0,
    wave: OscillatorType = "sine",
    attack = 0.016
  ): void {
    const context = this.world.audio.context;
    if (context.state !== "running") return;
    const at = context.currentTime + delay;
    const osc = context.createOscillator(),
      gain = context.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + length);
  }
}
