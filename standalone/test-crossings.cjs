// Headless crossing tests: real Game + slim host (memoryPanel, makeInput) +
// real three. No DOM, no browser, no server. Run:
//   NODE_PATH=<dir with esbuild+three> node test-crossings.cjs
const path = require("path");
const esbuild = require("esbuild");
const THREE = require("three");

const SRC = path.join(__dirname, "src");
const result = esbuild.buildSync({
  entryPoints: [path.join(SRC, "test-entry.ts")],
  bundle: true,
  platform: "node",
  write: false,
  format: "cjs",
  alias: {
    "@nilo/entity": path.join(SRC, "host.ts"),
    "@nilo/std": path.join(SRC, "host.ts"),
  },
  external: ["three"],
  tsconfigRaw: {
    compilerOptions: {
      experimentalDecorators: true,
      useDefineForClassFields: false,
    },
  },
});
const mod = { exports: {} };
new Function("require", "module", "exports", result.outputFiles[0].text)(
  require,
  mod,
  mod.exports
);
const { Game, installHarborSound, createFerryMeasurement } = mod.exports;

const DT = 1 / 60;
let fails = 0;
const check = (n, c) =>
  c ? console.log("ok  ", n) : (fails++, console.log("FAIL", n));

function makeGame(bell, challenge = "bell-01", capture = false, sled = false) {
  const g = new Game();
  g.root = new THREE.Group();
  if (bell) {
    g.startingCargo = "bell";
    g.startingChallenge = challenge;
  }
  g.captureMode = capture;
  g.sledPhysics = sled;
  g.build();
  g.start();
  return g;
}
const ticks = (g, n) => {
  for (let i = 0; i < n; i++) {
    g.fixedTick(DT);
    g.world.input.tickLatch();
  }
};
const key = (g, k) => {
  g.world.input.pressKey(k);
  ticks(g, 1);
  g.world.input.releaseKey(k);
  ticks(g, 1);
};
// Panel buttons and keys share the same actions.
const pane = (g, name) => {
  g.controls.press(name);
  ticks(g, 1);
};
const solve = (g) => {
  let guard = 0;
  while (g.phase !== "delivered" && guard++ < 1400) ticks(g, 1);
};

// ---------- first crossing unchanged ----------
{
  const g = makeGame();
  const H = () => g.hud.state,
    C = () => g.controls.state;
  check("glass objective", H().objective === "Get the glass ashore");
  check("masthead manifest shows glass as 1 / 6", H().manifest === "WICK SOUND · GLASS · 1/6");
  check("move-zero announcement names the glass",
    H().announcement.startsWith("Get the glass ashore"));
  check("gate never held on glass", g.porter === 0 && C().leftBlocked === true);
  pane(g, "right");
  pane(g, "right");
  pane(g, "right");
  key(g, "KeyQ");
  pane(g, "left");
  pane(g, "left");
  solve(g);
  check("glass delivered at par 5",
    g.phase === "delivered" && g.moves === 5 &&
    g.retry.state.result === "5 moves · par 5" &&
    g.retry.state.receipt === "The glass is ashore. The post boat has your signal." &&
    g.retry.state.title === "Glass delivered" &&
    g.retry.state.manifest === "WICK SOUND · GLASS · 1/6" &&
    g.retry.state.manifestLabel === "Take the fog bell →" &&
    g.retry.state.retryLabel === "Cross again");
  ticks(g, 300);
  check("glass receipt stable through homecoming",
    g.retry.state.receipt === "The glass is ashore. The post boat has your signal.");
  g.controls.press("retry");
  check("glass retry resets", g.phase === "balance" && g.moves === 0 &&
    g.hud.state.objective === "Get the glass ashore");
}

// ---------- manifest action toggles stage, stale taps ignored ----------
{
  const g = makeGame();
  g.retry.press("manifest"); // delivered action tapped during balance: ignored
  check("manifest ignored in balance", !g.fogBell && g.phase === "balance");
  key(g, "KeyD"); key(g, "KeyD"); key(g, "KeyD");
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyA");
  solve(g);
  g.retry.press("manifest");
  check("manifest advances to bell", g.fogBell === true && g.phase === "balance" &&
    g.moves === 0 && g.retry.state.receipt === "");
  check("bell objective shown", g.hud.state.objective === "Bring the fog bell ashore");
  check("ticket persistently states crew roles",
    g.hud.state.rule === "Mara moves the load · Bram trims the ferry");
  check("move-zero announcement names the crossing",
    g.hud.state.announcement.startsWith("Bring the fog bell ashore") &&
    g.hud.state.announcement.includes("fog bell"));

  check("bell opener names the load and its purpose",
    g.hud.state.cue.includes("rides on the sled") && g.hud.state.cue.includes("empty frame") &&
    g.hud.state.cue.includes("post boat needs it in fog"));
  g.controls.press("hint");
  check("bell hint explains the notches",
    g.hud.state.cue.includes("brass notches") && g.hud.state.cue.includes("shift weight"));
  check("FOG BELL tag shows at the bell opening and on hint",
    g.harbor.cargoTag.visible === true &&
    g.harbor.cargoTag.parent === g.harbor.bellLoad);
  key(g, "KeyD");
  check("tag tucks away once the bell is underway",
    g.harbor.cargoTag.visible === false);
  check("masthead manifest shows bell-01 as 2 / 6",
    g.hud.state.manifest === "WICK SOUND · BELL-01 · 2/6");
}

// ---------- cleat: safe band, catch, gate, release ----------
{
  const g = makeGame(true);
  const C = () => g.controls.state,
    H = () => g.hud.state;
  check("bell: single P inside safe band", (key(g, "KeyD"),
    g.porter === 1 && H().status !== undefined && g.catches === 0));
  key(g, "KeyA"); // back off, then return to the +6 notch cleanly
  key(g, "KeyD");
  ticks(g, 300);
  check("+6 notch warns before the catch",
    H().status === "Safe limit · dock low" &&
    H().cue === "One more step toward the dock will engage the brake.");
  g.controls.press("hint");
  check("+6 hint rebalances instead of daring",
    H().cue === "Shift some weight left before the next push.");
  ticks(g, 60);
  key(g, "KeyD"); // PP -> target 12 > 6: caught
  check("second P catches once", g.catches === 1 && g.porter === 2);
  check("caught status names cleat + side",
    H().status === "Brake holding · dock low");
  check("held porter shows the Trim beat, not Cargo or Landing",
    H().beat === "02 / Trim" && H().hide1 === false && H().hide0b === true);
  check("caught: forward disabled, back enabled",
    C().rightBlocked === true && C().leftBlocked === false);
  check("caught porter cue names the deckhand",
    H().cue === "Switch to Bram, the deckhand. Step left to release the brake." &&
    C().offerSwap === true);
  const m0 = g.moves;
  key(g, "KeyD"); // keyboard forward while held
  pane(g, "right"); // pointer forward while held
  check("held blocks porter forward, no move, no recount",
    g.moves === m0 && g.porter === 2 && g.catches === 1);
  check("advice survives blocked presses",
    H().cue === "Switch to Bram, the deckhand. Step left to release the brake.");
  key(g, "KeyQ");
  check("hand gets release direction + left glow",
    H().cue === "Step left to release the brake." &&
    C().glowLeft === true && C().glowRight === false);
  g.controls.press("hint");
  check("hint says the catch holds, not a spill",
    H().cue.includes("only a brake") && H().cue.includes("not the hanger"));
  key(g, "KeyA"); // hand -1: target 6*(2-1)=6, released
  check("hand-left releases, freed cue shows",
    g.catches === 1 && H().cue === "Brake released. The bell can move again.");
  // every advised move was legal: continue to a real delivery
  key(g, "KeyA"); key(g, "KeyA"); // hand -3
  key(g, "KeyQ");
  key(g, "KeyD"); // porter 3
  solve(g);
  check("caught route still delivers at bell par",
    g.phase === "delivered" && g.moves === 8 &&
    g.retry.state.title === "Bell delivered" &&
    g.retry.state.receipt === "Bell hung. Across the fog, the post boat answers with two lantern flashes." &&
    g.retry.state.result === "8 moves · par 6 · 1 catch" &&
    g.retry.state.manifest === "WICK SOUND · BELL-01 · 2/6" &&
    g.retry.state.manifestLabel === "Next waybill →" &&
    g.retry.state.retryLabel === "Replay bell-01" &&
    g.hud.state.announcement === "Bell delivered in 8 moves. Par 6. 1 catch.");
}

// ---------- clean route: six station changes, zero catches ----------
{
  const g = makeGame(true);
  // H P H P H P, swapping crew between letters.
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD");
  check("clean route mid-point: p2 h-2 inside band",
    g.porter === 2 && g.hand === -2 && g.catches === 0 && g.moves === 4);
  ticks(g, 300);
  check("inside safe band status en route",
    g.hud.state.status === "Inside safe band");
  check("neutral cue does not repeat the objective",
    g.hud.state.cue === "Read the plumb line before the next step." &&
    g.hud.state.cue !== g.hud.state.objective);
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD");
  check("clean route: porter 3 / hand -3, no catches",
    g.porter === 3 && g.hand === -3 && g.catches === 0 && g.moves === 6);
  solve(g);
  check("clean crossing result",
    g.retry.state.result === "6 moves · par 6 · Clean crossing" &&
    g.phase === "delivered");
  check("delivered announcement carries the outcome",
    g.hud.state.announcement === "Bell delivered in 6 moves. Par 6. Clean crossing.");
}

// ---------- trim-only oscillation explains the crew roles in place ----------
{
  const g = makeGame(true);
  key(g, "KeyQ");
  key(g, "KeyA"); key(g, "KeyD"); key(g, "KeyA"); key(g, "KeyD");
  check("trim-only oscillation names roles instead of dead air",
    g.moves === 4 && g.catches === 0 &&
    g.hud.state.cue === "Bram trims; Mara moves the load. Switch crew to push." &&
    g.controls.state.offerSwap === true);
}

// ---------- clean means no catches at or under par, not merely no catches ----------
{
  const g = makeGame(true, "bell-01", true);
  key(g, "KeyD"); key(g, "KeyA"); // two reversible porter moves: no catch, pure waste
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD");
  solve(g);
  check("over-par no-catch crossing is not clean",
    g.phase === "delivered" && g.catches === 0 && g.moves === 8 &&
    g.retry.state.result === "8 moves · par 6 · No catches" &&
    g.hud.state.announcement === "Bell delivered in 8 moves. Par 6. No catches." &&
    g.film.state.filmLine !== "Clean crossing");
}

// ---------- beats: only a truly aligned ramp shows Landing ----------
{
  const g = makeGame(true);
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyA");
  key(g, "KeyQ"); key(g, "KeyD"); key(g, "KeyD"); // p3 h-2: on the notch
  check("on-ramp but unsettled/not-aligned keeps the Trim beat",
    g.porter === 3 && g.hud.state.beat === "02 / Trim" &&
    g.hud.state.hide1 === false && g.hud.state.hide2 === true);
}

// ---------- overballast: high side catch and free ----------
{
  const g = makeGame(true);
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyA"); // HH -> target -12
  check("HH catches on high side",
    g.catches === 1 && g.hud.state.status === "Brake holding · dock high");
  key(g, "KeyD"); // hand -1 -> target -6: release lands on the notch
  check("release confirmation wins its one move",
    g.hud.state.cue === "Brake released. The bell can move again.");
  key(g, "KeyQ"); key(g, "KeyQ"); // crew swap clears the one-move note
  ticks(g, 300);
  check("-6 notch warns before the catch",
    g.hud.state.status === "Safe limit · dock high" &&
    g.hud.state.cue === "One more step away from the dock will engage the brake.");
  g.controls.press("hint");
  check("-6 hint points toward shore",
    g.hud.state.cue === "A step toward shore will bring the plumb line back inside.");
  key(g, "KeyA"); // -2: catches a second time
  key(g, "KeyQ"); // to porter
  check("porter forward still gated while held",
    g.controls.state.rightBlocked === true);
  const m0 = g.moves;
  key(g, "KeyD");
  check("porter can't push a held load", g.moves === m0 && g.porter === 0);
  key(g, "KeyQ"); key(g, "KeyD"); // hand right: -2 -> -1
  check("hand-right frees a high catch",
    g.catches === 2 && g.hud.state.cue === "Brake released. The bell can move again.");
  key(g, "KeyA"); // back left is legal again
  check("reversing still legal after release", g.hand === -2 && g.moves === m0 + 2);
}

// ---------- R retry mid-catch and mid-slide/homecoming ----------
{
  const g = makeGame(true);
  key(g, "KeyD"); key(g, "KeyD"); // caught
  check("cleat latch lifts its tip while held", (() => {
    const arm = g.harbor.cleatArm;
    const tip = arm.children[2];
    const lifted = tip.position
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 0, 1), arm.rotation.z).y;
    return arm.rotation.z === -0.95 && lifted > tip.position.y;
  })());
  key(g, "KeyR");
  check("R resets mid-catch clean", g.phase === "balance" && g.moves === 0 &&
    g.catches === 0 && g.fogBell && g.harbor.cleatArm.rotation.z === 0);
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD");
  solve(g);
  key(g, "KeyR"); // during delivered/homecoming
  check("R replays bell crossing",
    g.phase === "balance" && g.fogBell && g.moves === 0);
  check("quay bell only stands while delivered", g.harbor.quayBell.visible === false);
  // mid-slide retry on bell
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD");
  let gs = 0;
  while (g.phase !== "slide" && gs++ < 1400) ticks(g, 1);
  check("slide begins", g.phase === "slide");
  ticks(g, 5);
  key(g, "KeyR");
  check("R mid-slide resets without hanging the bell",
    g.phase === "balance" && g.moves === 0 && g.catches === 0 &&
    g.harbor.quayBell.visible === false);
  // deliver once: bell appears only at delivery
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD");
  solve(g);
  check("quay bell appears at delivery",
    g.harbor.quayBell.visible === true && g.harbor.bellLoad.visible === false);
  ticks(g, 300);
  key(g, "KeyR");
  check("retry unhangs the quay bell", g.harbor.quayBell.visible === false);

  const donor = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 2, 1),
    new THREE.MeshBasicMaterial()
  );
  mesh.position.y = 1;
  donor.add(mesh);
  check("Meshy bell replaces both procedural bells",
    g.installMeshyBell(donor) === true &&
    g.harbor.proceduralBell.visible === false &&
    g.harbor.proceduralQuayBell.visible === false &&
    g.harbor.bellModelSlot.children.length === 1 &&
    g.harbor.quayBellSlot.children.length === 1);
  const sledBox = new THREE.Box3().setFromObject(g.harbor.bellModelSlot.children[0]);
  check("installed bell is bottom-centred at sled height",
    Math.abs(sledBox.min.y) < 0.001 &&
    Math.abs(sledBox.max.y - 0.68) < 0.001);
}

// ---------- stage toggling both ways ----------
{
  const g = makeGame();
  key(g, "KeyD"); key(g, "KeyD"); key(g, "KeyD");
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyA");
  solve(g);
  g.retry.press("manifest");
  check("glass->bell", g.fogBell === true);
  g.retry.press("manifest"); // extra tap in balance must not toggle back
  check("manifest no-op during balance", g.fogBell === true);
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyQ");
  key(g, "KeyD");
  solve(g);
  g.retry.press("manifest"); // bell-01 now continues the authored waybill series
  check("bell-01 advances to bell-02",
    g.fogBell === true && g.waybillId === "bell-02" && g.moves === 0 &&
    g.hud.state.manifest === "WICK SOUND · BELL-02 · 3/6");
  // The end of the authored series returns to the tutorial crossing.
  g.waybillIndex = 4;
  g.fogBell = true;
  g.phase = "delivered";
  g.retry.press("manifest");
  check("bell-05 returns to glass after the series",
    g.fogBell === false && g.moves === 0 &&
    g.hud.state.objective === "Get the glass ashore" &&
    g.harbor.glassLoad.visible === true && g.harbor.bellLoad.visible === false &&
    g.harbor.safeMarks.visible === false && g.harbor.quayBell.visible === false);
}

// ---------- direct bell start via startingCargo ----------
{
  const g = makeGame(true);
  check("direct bell start is truthful",
    g.fogBell && g.phase === "balance" && g.moves === 0 &&
    g.harbor.bellLoad.visible === true && !g.harbor.glassLoad.visible &&
    g.harbor.safeMarks.visible === true &&
    g.harbor.mailboat.position.x > 7 && // boat already alongside
    g.harbor.replyPennant.visible === true &&
    g.harbor.quayFrame.visible === true && g.harbor.quayBell.visible === false);
  check("glass run hides the gallows", (() => {
    const g2 = makeGame();
    return g2.harbor.quayFrame.visible === false;
  })());
  check("post boat does not re-arrive", (() => {
    const x = g.harbor.mailboat.position.x;
    ticks(g, 60);
    return g.harbor.mailboat.position.x === x;
  })());
}

// ---------- harbor structure: loads, marks, cleat ----------
{
  const g = makeGame(true);
  const cargoKids = g.harbor.cargo.children;
  check("glass and bell loads share the cargo parent",
    cargoKids.includes(g.harbor.glassLoad) && cargoKids.includes(g.harbor.bellLoad));
  const rad = (6 * Math.PI) / 180;
  const xs = g.harbor.safeMarks.children
    .map((m) => m.position.x)
    .filter((x) => Math.abs(x - 0.34) > 0.05);
  check("safe ticks sit at ±6° of the plumb tip",
    xs.length >= 2 &&
      Math.abs(Math.min(...xs) - (0.34 - 0.78 * Math.sin(rad))) < 0.01 &&
      Math.abs(Math.max(...xs) - (0.34 + 0.78 * Math.sin(rad))) < 0.01);
  check("cleat arm is a bellLoad child", g.harbor.bellLoad.children.includes(g.harbor.cleatArm));
}

// ---------- waybill vignette: one figure per real beat ----------
{
  const g = makeGame(true);
  const H = () => g.hud.state;
  check("bell vignette opens on the Cargo beat",
    H().beat === "01 / Cargo" && H().hide0g === true &&
    H().hide0b === false && H().hide1 === true && H().hide2 === true);
  key(g, "KeyQ");
  check("crew switch advances to the Trim beat",
    H().beat === "02 / Trim" && H().hide1 === false && H().hide0b === true);
  key(g, "KeyQ"); key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA");
  key(g, "KeyQ"); key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA");
  key(g, "KeyQ"); key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA");
  key(g, "KeyQ"); key(g, "KeyD"); // 6 legal moves -> riding the ramp
  check("on-ramp shows the Landing beat",
    H().beat === "03 / Landing" && H().hide2 === false);
  solve(g);
  check("delivery keeps the Landing beat",
    H().beat === "03 / Landing" && H().hide2 === false &&
    g.harbor.quayBell.visible === true && g.harbor.bellLoad.visible === false);
  g.waybillIndex = 4;
  g.fogBell = true;
  g.phase = "delivered";
  g.retry.press("manifest");
  check("glass vignette returns after the final waybill",
    H().beat === "01 / Cargo" && H().hide0g === false && H().hide0b === true);
  const g2 = makeGame();
  check("fresh glass opener points at the first step",
    g2.hud.state.cue.includes("Step right") &&
    g2.hud.state.cue.includes("post boat"));
}


// ---------- five hand-authored bell waybills: solutions and wrong-order hooks ----------
{
  const routes = {
    "bell-01": ["KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA","KeyQ","KeyD"],
    "bell-02": ["KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA"],
    "bell-03": ["KeyD","KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA"],
    "bell-04": ["KeyD","KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA","KeyQ","KeyD"],
    "bell-05": ["KeyD","KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA","KeyQ","KeyD"],
  };
  const pars = { "bell-01": 6, "bell-02": 5, "bell-03": 6, "bell-04": 5, "bell-05": 5 };
  for (const id of Object.keys(routes)) {
    const g = makeGame(true, id);
    for (const k of routes[id]) {
      key(g, k);
      if (id === "bell-03") ticks(g, 18); // patient rope-sling timing
    }
    solve(g);
    check(`${id} has a clean authored solution at par`,
      g.phase === "delivered" && g.catches === 0 && g.moves === pars[id] &&
      g.retry.state.result === `${pars[id]} moves · par ${pars[id]} · Clean crossing`);
  }
  const rushedSling = makeGame(true, "bell-03");
  for (const k of routes["bell-03"]) key(rushedSling, k);
  check("rushing the rope sling can trip the brake",
    rushedSling.catches > 0);
  const patientSling = makeGame(true, "bell-03");
  key(patientSling, "KeyD");
  check("rope sling names its moving load in words",
    patientSling.hud.state.cue === "The sling is still swinging. Wait, or time the next step." ||
    patientSling.hud.state.status === "Sling swinging");
  const ratchet = makeGame(true, "bell-03");
  check("ratchet waybill shows teeth on the sled",
    ratchet.harbor.ratchetRack.visible === true);
  key(ratchet, "KeyD");
  const ratchetMoves = ratchet.moves;
  key(ratchet, "KeyA");
  check("ratchet blocks backward correction without spending a move",
    ratchet.porter === 1 && ratchet.moves === ratchetMoves &&
    ratchet.hud.state.cue === "The ratchet holds the sled. It will not roll back.");

  const brakeDamp = makeGame(true, "bell-03");
  key(brakeDamp, "KeyD"); key(brakeDamp, "KeyD");
  check("catching the brake physically arrests sling momentum",
    brakeDamp.catches === 1 && Math.abs(brakeDamp.swayVelocity) < 0.02 &&
    Math.abs(brakeDamp.sway) < 0.08);

  const wrong = {
    "bell-01": ["KeyD","KeyD"],
    "bell-02": ["KeyD"],
    "bell-03": ["KeyD","KeyD"],
    "bell-04": ["KeyQ","KeyA","KeyA"],
    "bell-05": ["KeyQ","KeyA"],
  };
  for (const id of Object.keys(wrong)) {
    if (id === "bell-05") continue; // the final sled has no catch; it spills
    const g = makeGame(true, id);
    for (const k of wrong[id]) key(g, k);
    check(`${id} wrong first order visibly catches`,
      g.catches === 1 && g.hud.state.status.startsWith("Brake holding"));
  }
  const narrow = makeGame(true, "bell-03");
  const rad = (5 * Math.PI) / 180;
  const ticksX = narrow.harbor.safeMarks.children.slice(1, 3).map((m) => m.position.x);
  check("narrow waybill redraws its brass safe ticks",
    Math.abs(Math.min(...ticksX) - (0.34 - 0.78 * Math.sin(rad))) < 0.01 &&
    Math.abs(Math.max(...ticksX) - (0.34 + 0.78 * Math.sin(rad))) < 0.01);

  const swell = makeGame(true, "bell-04");
  for (const k of routes["bell-04"]) key(swell, k);
  swell.crossingTime = 1.8; // the authored swell crest, with the trim itself aligned
  ticks(swell, 2);
  check("swell waybill teaches timing as a tool, not merely a hazard",
    swell.porter === 3 && Math.abs(swell.staticTilt()) > 2 &&
    swell.hud.state.cue.includes("trim is close") &&
    swell.hud.state.cue.includes("Time the water and sling"));
}

// ---------- final waybill: recoverable spill instead of a catch ----------
{
  const g = makeGame(true, "bell-05");
  const events = [];
  g.world.event = (n, d) => events.push([n, d]);
  check("final waybill visibly has no cleat",
    g.harbor.cleatArm.visible === false && g.catches === 0);
  key(g, "KeyQ"); key(g, "KeyA"); // hand -3: the plumb crosses the far notch
  ticks(g, 45); // the physical plumb must visibly pass the notch before the sled goes
  check("overshooting the final notch spills instead of catching",
    g.phase === "spilled" && g.catches === 0 &&
    g.hud.state.status === "Bell in the shallows");
  ticks(g, 75);
  check("spill animation drops the bell into the shallows and shows recovery",
    g.harbor.cargo.parent === g.root && g.harbor.cargo.position.y < 0.6 &&
    g.spillCard.vis === true &&
    g.spillCard.state.title === "Bell in the shallows" &&
    g.spillCard.state.result === "Spilled after 1 move");
  check("spill is measured without a delivery",
    events.some(([n, d]) => n === "spill" && d.moves === 1) &&
    !events.some(([n]) => n === "delivery"));
  const porter = g.porter, hand = g.hand;
  key(g, "KeyQ"); key(g, "KeyD"); key(g, "KeyA");
  check("spilled crossing ignores movement input",
    g.phase === "spilled" && g.porter === porter && g.hand === hand);
  g.spillCard.press("recover");
  check("recover returns the same waybill to a clean balance state",
    g.phase === "balance" && g.moves === 0 && g.catches === 0 &&
    g.waybillId === "bell-05" && g.spillCard.vis === false &&
    g.harbor.cargo.parent === g.harbor.deck &&
    g.harbor.cleatArm.visible === false);
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA");
  key(g, "KeyQ"); key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA");
  key(g, "KeyQ"); key(g, "KeyD");
  solve(g);
  check("recovered final waybill can still finish clean at par",
    g.phase === "delivered" && g.moves === 5 && g.catches === 0 &&
    g.retry.state.result === "5 moves · par 5 · Clean crossing");
}

// ---------- crossing snapshots survive a host frame reload ----------
{
  const g = makeGame(true, "bell-01");
  key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA");
  const snapshot = g.progressSnapshot();
  check("balance state produces a challenge-scoped snapshot",
    snapshot && snapshot.challenge === "bell-01" && snapshot.porter === 1 &&
    snapshot.hand === -1 && snapshot.activePorter === false && snapshot.moves === 2);
  const restored = makeGame(true, "bell-01");
  check("snapshot restores positions, actor and move count",
    restored.restoreProgress(snapshot) === true &&
    restored.porter === 1 && restored.hand === -1 &&
    restored.activePorter === false && restored.moves === 2 &&
    restored.progressSnapshot().porter === 1);
  const wrong = makeGame(true, "bell-03");
  check("snapshot never crosses waybills",
    wrong.restoreProgress(snapshot) === false && wrong.moves === 0);
  const malformed = makeGame(true, "bell-01");
  check("malformed snapshots are refused",
    malformed.restoreProgress({ ...snapshot, porter: 9 }) === false &&
    malformed.porter !== 9);
  key(restored, "KeyA"); key(restored, "KeyQ"); key(restored, "KeyD");
  key(restored, "KeyQ"); key(restored, "KeyA"); key(restored, "KeyQ"); key(restored, "KeyD");
  solve(restored);
  check("a restored crossing can still finish",
    restored.phase === "delivered" && restored.moves === 6);
}

// ---------- depth audit: random input must not approximate intentional play ----------
{
  const randomRun = (id, seed) => {
    let state = seed >>> 0;
    const rnd = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const g = makeGame(true, id);
    for (let step = 0; step < 220 && g.phase === "balance"; step++) {
      ticks(g, 5 + Math.floor(rnd() * 8)); // human-rate but purposeless input
      const r = rnd();
      key(g, r < 0.4 ? "KeyD" : r < 0.8 ? "KeyA" : "KeyQ");
    }
    ticks(g, 240);
    return { phase: g.phase, moves: g.moves, catches: g.catches };
  };
  const pars = { "bell-01": 6, "bell-02": 5, "bell-03": 6, "bell-04": 5, "bell-05": 3 };
  let strongEvidence = true;
  for (const id of Object.keys(pars)) {
    const rows = Array.from({ length: 16 }, (_, i) => randomRun(id, 9000 + i * 97));
    const delivered = rows.filter((r) => r.phase === "delivered");
    const median = delivered.map((r) => r.moves).sort((a, b) => a - b)[Math.floor(delivered.length / 2)] ?? Infinity;
    // A random policy may occasionally luck into the early bells, but it must
    // never look like intentional play: no clean/par result, heavy catching or
    // huge move counts when it does finish, and usually a spill on the sled.
    strongEvidence &&= id === "bell-05"
      ? rows.filter((r) => r.phase === "spilled").length >= 12
      : rows.every((r) => r.phase !== "delivered" || r.catches > 0 || r.moves > pars[id] * 2) &&
        (delivered.length <= 9 || median >= pars[id] * 3);
  }
  check("random input loses badly to intentional counterweight play", strongEvidence);
}

// ---------- invited waybill selection ----------
{
  const g = makeGame();
  check("fresh crossing reports no progress", g.hasProgress === false);
  key(g, "KeyD");
  check("a move reports progress", g.hasProgress === true);
  const fresh = makeGame();
  check("invite selects bell-03", fresh.selectBellWaybill("bell-03") === true &&
    fresh.waybillId === "bell-03" && fresh.phase === "balance" &&
    fresh.hud.state.manifest === "WICK SOUND · BELL-03 · 4/6");
  check("unknown invite is ignored", fresh.selectBellWaybill("bell-99") === false &&
    fresh.waybillId === "bell-03");
}

// ---------- share receipt, measurement events and creator capture ----------
{
  const g = makeGame(true, "bell-02");
  const events = [], copies = [];
  g.world.event = (n, d) => events.push([n, d]);
  g.world.share = (text) => { copies.push(text); return true; };
  key(g, "KeyD"); // deliberately catch once, then rebalance and finish
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyA");
  key(g, "KeyQ"); key(g, "KeyD"); key(g, "KeyQ"); key(g, "KeyA");
  solve(g);
  g.retry.press("share");
  check("share copies the current waybill outcome",
    copies.length === 1 && copies[0].includes("BELL-02") &&
    copies[0].includes("1 catch") && copies[0].includes("Can you beat it?") &&
    g.retry.state.shareLabel === "Result copied");
  check("game emits first input, delivery and share events",
    events.some(([n]) => n === "first_input") &&
    events.some(([n, d]) => n === "delivery" && d.moves === g.moves && d.catches === 1) &&
    events.some(([n, d]) => n === "share_copy" && d.clean === false));
}
{
  const g = makeGame(true, "bell-02", true);
  check("creator mode hides player HUD but keeps the film overlay",
    g.hud.vis === false && g.controls.vis === false &&
    g.film && g.film.vis === true &&
    g.film.state.filmTitle === "BELL-02 · Counterweight first");
  check("creator camera uses the tighter social shot",
    Math.abs(g.world.camera.position.x + 7.6) < 0.001 &&
    Math.abs(g.world.camera.position.z - 17) < 0.001);
  for (const k of ["KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA","KeyQ","KeyD","KeyQ","KeyA"]) key(g, k);
  solve(g);
  check("creator delivery stays on the film overlay, not the player card",
    g.retry.vis === false && g.film.state.filmLine === "Clean crossing" &&
    g.film.state.filmNote.includes("5 moves · par 5"));
}
{
  const sent = [];
  const m = createFerryMeasurement({
    search: "?c=PapaPupp!!&capture=creator",
    challenge: () => "bell-02",
    mode: () => "creator",
    randomId: () => "abc123session",
    send: (payload) => sent.push({ ...payload }),
  });
  m.event("arrival");
  m.event("first_input", { input: "keyboard" });
  m.event("first_input", { input: "keyboard" });
  m.event("delivery", { moves: 5, catches: 0, clean: true });
  check("measurement sanitises creator and dedupes first input",
    sent.length === 3 && sent.every((p) => p.creator === "papapupp") &&
    sent.filter((p) => p.event === "first_input").length === 1 &&
    sent[2].challenge === "bell-02" && sent[2].mode === "creator" &&
    sent[2].moves === 5 && sent[2].clean === true);
  check("measurement stores no persistent visitor or user agent fields",
    sent.every((p) => !("userAgent" in p) && !("visitor" in p) && !("fingerprint" in p)));
}

// ---------- Phase 1 greybox: bell as a third body (flag on, bell-03 only) ----------
{
  const off = makeGame(true, "bell-03");
  check("sled third-body model stays behind its flag",
    off.sledActive === false && off.harbor.ratchetRack.visible === true);
  const glass = makeGame(false, "bell-01", false, true);
  check("sled flag never touches the glass crossing",
    glass.sledActive === false);
  for (const id of ["bell-01", "bell-02", "bell-03", "bell-04", "bell-05"]) {
    const sg = makeGame(true, id, false, true);
    check(`sled flag ports ${id} to the third-body model`,
      sg.sledActive === true && sg.harbor.ratchetRack.visible === false &&
      sg.harbor.cleatArm.visible === (id !== "bell-05"));
  }

  const g = makeGame(true, "bell-03", false, true);
  check("flagged bell-03 is Let her run with its own sled body",
    g.sledActive === true && g.harbor.ratchetRack.visible === false &&
    g.hud.state.cue.includes("Let her run") &&
    g.porter === 1 && g.hand === 0 &&
    Math.abs(g.sledPos - 1.6) < 1e-9 && g.handleHeld === true);
  check("sled planning position drives the cargo, not Mara",
    Math.abs(g.harbor.cargo.position.x -
      (1.6 * 1.13 + 0.77)) < 1e-6 &&
    Math.abs(g.harbor.porter.position.x - 1.13) < 1e-6);

  // Walk it: trim the deck, push the sled one station at a time, settle level.
  const walk = makeGame(true, "bell-03", false, true);
  key(walk, "KeyQ"); key(walk, "KeyA"); // Bram -1 (move 1)
  key(walk, "KeyQ"); key(walk, "KeyD"); // push: porter 2, sled 2.25 (move 2)
  check("walk-it: a push carries the sled one station ahead of Mara",
    walk.porter === 2 && walk.hand === -1 && walk.moves === 2 &&
    Math.abs(walk.sledPos - 2.25) < 1e-9 && walk.catches === 0 &&
    walk.sledV === 0 && walk.handleHeld === true);
  key(walk, "KeyQ"); key(walk, "KeyA"); // Bram -2 (move 3)
  key(walk, "KeyQ"); key(walk, "KeyD"); // push: porter 3, sled on plate (move 4)
  check("walk-it: second push lands the sled on the ramp plate",
    walk.porter === 3 && walk.moves === 4 &&
    Math.abs(walk.sledPos - 3) < 1e-9 && walk.catches === 0 &&
    walk.landingGrade === "soft" && walk.arrivalSpeed === 0);
  key(walk, "KeyA"); key(walk, "KeyA"); key(walk, "KeyA"); // Mara back to 0 (5-7)
  check("walk-it: Mara stepping seaward lets go without pulling the sled",
    walk.porter === 0 && walk.handleHeld === false && walk.moves === 7 &&
    Math.abs(walk.sledPos - 3) < 1e-9 && walk.catches === 0);
  ticks(walk, 90);
  check("walk-it: level trim at the plate lines up the marks",
    Math.abs(walk.targetTilt()) <= 2 && Math.abs(walk.angle) <= 2 &&
    Math.abs(walk.targetTilt() - 1) < 1e-9);
  solve(walk);
  check("walk-it route delivers under the sled model",
    walk.phase === "delivered" && walk.moves === 7 && walk.catches === 0 &&
    walk.cracks === 0 &&
    walk.retry.state.result === "7 moves · par 3 · No catches · Soft landing" &&
    walk.landingGrade === "soft" && walk.arrivalSpeed === 0);

  // Let her run: release, trim once, ride the roll to the plate, level out.
  const run = makeGame(true, "bell-03", false, true);
  key(run, "KeyA"); // Mara seaward: let go (move 1)
  check("let-her-run: stepping seaward releases the sled",
    run.porter === 0 && run.handleHeld === false && run.moves === 1 &&
    run.catches === 0);
  key(run, "KeyQ"); key(run, "KeyA"); // Bram -1 (move 2)
  let guard = 0;
  while (run.sledPos < 2.45 && guard++ < 900) ticks(run, 1);
  check("let-her-run: the rolling deck carries the sled toward the plate",
    run.sledPos >= 2.45 && run.sledPos < 3 && guard < 900 &&
    run.catches === 0 && run.cracks === 0);
  key(run, "KeyA"); // Bram -2: trim her level before the ramp lip (move 3)
  check("let-her-run: one trim step levels the deck for the plate",
    run.hand === -2 && run.moves === 3 && run.catches === 0 &&
    Math.abs(run.targetTilt() - (5 * run.sledPos - 14)) < 1e-6);
  guard = 0;
  while (run.sledPos < 3 - 1e-4 && guard++ < 900) ticks(run, 1);
  check("let-her-run: the trimmed sled lands aligned and soft",
    run.sledPos >= 3 - 1e-4 && run.landingGrade === "soft" &&
    run.cracks === 0 && run.arrivalSpeed > 0 &&
    run.arrivalSpeed <= 1.55);
  solve(run);
  check("let-her-run route delivers clean at par under the sled model",
    run.phase === "delivered" && run.moves === 3 && run.catches === 0 &&
    run.cracks === 0 &&
    run.retry.state.result ===
      "3 moves · par 3 · Clean crossing · Soft landing · Hands off");

  // A deliberate catch clamps a rolling sled dead, then play can resume.
  const rescue = makeGame(true, "bell-03", false, true);
  key(rescue, "KeyQ"); key(rescue, "KeyA"); // Bram -1 while held (move 1)
  key(rescue, "KeyQ"); key(rescue, "KeyA"); // release (move 2)
  let rg = 0;
  while (rescue.sledPos < 2.35 && rg++ < 600) ticks(rescue, 1);
  check("brake rescue: the sled is rolling before the catch",
    rescue.sledPos >= 2.35 && rescue.sledV > 0 && rescue.catches === 0 &&
    rg < 600);
  key(rescue, "KeyQ"); key(rescue, "KeyD"); // Bram back to 0: tilt > band (move 3)
  ticks(rescue, 2);
  const stoppedAt = rescue.sledPos;
  check("brake rescue: a deliberate catch clamps the sled dead",
    rescue.catches === 1 && rescue.sledV === 0 &&
    stoppedAt > 2.3 && stoppedAt < 3 &&
    rescue.hud.state.status.startsWith("Brake holding"));
  ticks(rescue, 30);
  check("brake rescue: the caught sled does not drift",
    rescue.sledPos === stoppedAt && rescue.sledV === 0 && rescue.catches === 1);
  key(rescue, "KeyA"); // Bram -1: release (move 4)
  rg = 0;
  while (rescue.sledPos < 2.45 && rg++ < 900) ticks(rescue, 1);
  check("brake rescue: released sled rolls on toward the plate",
    rescue.sledPos >= 2.45 && rg < 900 && rescue.catches === 1 &&
    rescue.cracks === 0);
  key(rescue, "KeyA"); // Bram -2: trim level before the lip (move 5)
  rg = 0;
  while (rescue.sledPos < 3 - 1e-4 && rg++ < 900) ticks(rescue, 1);
  check("brake rescue: released sled can still reach the plate",
    rescue.sledPos >= 3 - 1e-4 && rg < 900 && rescue.catches === 1 &&
    rescue.cracks === 0);
  solve(rescue);
  check("brake rescue: caught crossing finishes with its catch recorded",
    rescue.phase === "delivered" && rescue.moves === 5 &&
    rescue.catches === 1 && rescue.cracks === 0 &&
    rescue.retry.state.result ===
      "5 moves · par 3 · 1 catch · Soft landing");

  // Snapshot round-trip carries the sled body through a host frame reload.
  const snapGame = makeGame(true, "bell-03", false, true);
  key(snapGame, "KeyA");
  key(snapGame, "KeyQ"); key(snapGame, "KeyA");
  ticks(snapGame, 20);
  const snap = snapGame.progressSnapshot();
  const restored = makeGame(true, "bell-03", false, true);
  check("sled snapshot carries position, velocity and handle state",
    snap && typeof snap.sledPos === "number" && snap.sledPos > 1.6 &&
    typeof snap.sledV === "number" && snap.handleHeld === false &&
    restored.restoreProgress(snap) === true &&
    Math.abs(restored.sledPos - snap.sledPos) < 1e-9 &&
    restored.handleHeld === false && restored.moves === 2);

  // Random input must not approximate intentional sled play.
  const randomSled = (seed) => {
    let state = seed >>> 0;
    const rnd = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const sg = makeGame(true, "bell-03", false, true);
    for (let step = 0; step < 220 && sg.phase === "balance"; step++) {
      ticks(sg, 5 + Math.floor(rnd() * 8));
      const r = rnd();
      key(sg, r < 0.4 ? "KeyD" : r < 0.8 ? "KeyA" : "KeyQ");
    }
    ticks(sg, 240);
    return {
      phase: sg.phase,
      moves: sg.moves,
      catches: sg.catches,
      cracks: sg.cracks,
      clean: sg.phase === "delivered" && sg.catches === 0 && sg.moves <= 3 &&
        sg.cracks === 0,
    };
  };
  const sledRows = Array.from({ length: 16 }, (_, i) => randomSled(4200 + i * 131));
  const sledDelivered = sledRows.filter((r) => r.phase === "delivered");
  check("random input loses badly to intentional sled play",
    sledRows.every((r) => !r.clean) &&
    sledRows.every((r) => r.phase !== "delivered" || r.catches > 0 || r.cracks > 0 || r.moves > 3) &&
    sledDelivered.length <= 8);
}

// ---------- five sled waybills, keeper's marks, cracks, split and audio ----------
{
  // bell-01 Walk it: three pushes plus trim and back-step, no release needed.
  const w1 = makeGame(true, "bell-01", false, true);
  check("bell-01 sled is Walk it and starts on the handle",
    w1.waybill.title === "Walk it" && w1.porter === 0 && w1.hand === -1 &&
    Math.abs(w1.sledPos - 0.6) < 1e-9 && w1.handleHeld === true);
  for (const k of ["KeyD", "KeyD", "KeyD", "KeyQ", "KeyA", "KeyQ", "KeyA", "KeyA"])
    key(w1, k);
  check("bell-01 walk pushes the sled to the plate with the handle held",
    w1.porter === 1 && w1.hand === -2 && w1.moves === 6 &&
    w1.sledPos === 3 && w1.pushes === 3 && w1.catches === 0 &&
    w1.cracks === 0 && w1.landingGrade === "soft" && w1.arrivalSpeed === 0);
  solve(w1);
  check("bell-01 walk-it delivers clean at par with a soft landing",
    w1.phase === "delivered" && w1.catches === 0 && w1.cracks === 0 &&
    w1.handsOff === false &&
    w1.retry.state.result === "6 moves · par 6 · Clean crossing · Soft landing");

  // Releasing on bell-01's high stern slope rolls her back into the stern rail.
  const stern = makeGame(true, "bell-01", false, true);
  key(stern, "KeyD"); key(stern, "KeyA"); // one push, then step seaward to let go
  let guard = 0;
  while (stern.cracks === 0 && stern.phase === "balance" && guard++ < 900)
    ticks(stern, 1);
  ticks(stern, 2);
  check("releasing on the high stern slope slams the stern rail and cracks the bell",
    stern.sledPos === 0 && stern.cracks === 1 && stern.catches === 0 &&
    stern.crackCue.includes("Stern rail") &&
    stern.hud.state.cue.includes("Stern rail") &&
    stern.harbor.bellCracks.children[0].visible === true &&
    stern.harbor.bellCracks.children[1].visible === false);
  check("a crack jolts the deck, shakes the crew and throws chips",
    stern.harbor.deck.position.y < 1.85 &&
    stern.harbor.porterRig.head.position.y < 1.1 &&
    stern.harbor.chips.children.some((c) => c.visible === true));

  // bell-02 She rolls: trim first, one push, release, pretrim near the plate.
  const w2 = makeGame(true, "bell-02", false, true);
  check("bell-02 sled is She rolls",
    w2.waybill.title === "She rolls" && w2.porter === 1 &&
    w2.hand === 0 && Math.abs(w2.sledPos - 1.5) < 1e-9);
  const early = makeGame(true, "bell-02", false, true);
  key(early, "KeyD");
  check("bell-02 pushing untrimmed at the start catches the brake",
    early.catches === 1 && early.porter === 2 &&
    early.hud.state.status.startsWith("Brake holding"));
  key(w2, "KeyQ"); key(w2, "KeyA"); // Bram -1
  key(w2, "KeyQ"); key(w2, "KeyD"); // push once: porter 2, sled 2.25
  key(w2, "KeyA"); // Mara seaward to 1: release
  check("bell-02 roll start: one push then release",
    w2.porter === 1 && w2.hand === -1 && w2.pushes === 1 &&
    w2.handleHeld === false && w2.moves === 3 &&
    w2.sledPos >= 2.25 && w2.sledPos < 2.32 && w2.handsOffFrom === 2.25);
  guard = 0;
  while (w2.sledPos < 2.55 && guard++ < 900) ticks(w2, 1);
  key(w2, "KeyQ"); key(w2, "KeyA"); // Bram -2: level before the lip
  guard = 0;
  while (w2.sledPos < 3 - 1e-4 && guard++ < 900) ticks(w2, 1);
  check("bell-02 arrives aligned, soft and crack-free",
    w2.sledPos >= 3 - 1e-4 && w2.landingGrade === "soft" &&
    w2.cracks === 0 && w2.handsOff === true && w2.pushes === 1 &&
    Math.abs(w2.targetTilt()) <= 2);
  solve(w2);
  check("bell-02 delivers clean with all three keeper's marks",
    w2.phase === "delivered" && w2.moves === 4 && w2.catches === 0 &&
    w2.cracks === 0 &&
    w2.retry.state.result ===
      "4 moves · par 4 · Clean crossing · Soft landing · Hands off · One push" &&
    w2.hud.state.announcement ===
      "Bell delivered in 4 moves. Par 4. Clean crossing. Soft landing, Hands off, One push.");

  // bell-03 Let her run: trimming after the lip cracks rather than landing soft.
  const late = makeGame(true, "bell-03", false, true);
  key(late, "KeyA"); key(late, "KeyQ"); key(late, "KeyA");
  guard = 0;
  while (late.sledPos < 3 - 1e-4 && guard++ < 900) ticks(late, 1);
  check("letting her hit the lip misaligned cracks the bell",
    late.phase === "balance" && late.cracks === 1 &&
    late.crackCue.includes("Ramp lip") && late.landingGrade === "soft" &&
    late.handsOff === true &&
    late.harbor.bellCracks.children[0].visible === true &&
    late.harbor.bellCracks.children[1].visible === false);
  key(late, "KeyA"); // Bram -2 after arrival
  solve(late);
  check("a cracked arrival still delivers but is not clean, and cracks hang with her",
    late.phase === "delivered" && late.moves === 3 && late.cracks === 1 &&
    late.catches === 0 &&
    late.retry.state.result === "3 moves · par 3 · 1 crack · Hands off" &&
    late.harbor.quayCracks.children[0].visible === true &&
    late.harbor.quayCracks.children[1].visible === false);

  // bell-04 Swell tide: ride the swell and trim near the crest before the lip.
  const w4 = makeGame(true, "bell-04", false, true);
  check("bell-04 sled is Swell tide with its own swell",
    w4.waybill.title === "Swell tide" && w4.waybill.swell === 1.5);
  const w4wrong = makeGame(true, "bell-04", false, true);
  key(w4wrong, "KeyD"); key(w4wrong, "KeyD");
  check("bell-04 pushing without trimming catches the brake",
    w4wrong.catches >= 1);
  key(w4, "KeyA"); key(w4, "KeyQ"); key(w4, "KeyA"); // release, Bram -1
  guard = 0;
  while (w4.sledPos < 2.6 && guard++ < 900) ticks(w4, 1);
  guard = 0;
  while (
    w4.phase === "balance" &&
    w4.sledPos < 2.94 &&
    w4.swellOffset() < 1.0 &&
    guard++ < 900
  )
    ticks(w4, 1);
  check("bell-04 reaches the crest window before the plate",
    w4.sledPos >= 2.6 && w4.sledPos < 2.95 && w4.swellOffset() >= 1.0 &&
    w4.cracks === 0);
  key(w4, "KeyA"); // Bram -2 near the crest
  guard = 0;
  while (w4.sledPos < 3 - 1e-4 && guard++ < 900) ticks(w4, 1);
  check("bell-04 clean roll lands aligned and soft with the swell",
    w4.sledPos >= 3 - 1e-4 && w4.landingGrade === "soft" &&
    w4.cracks === 0 && w4.handsOff === true && w4.pushes === 0 &&
    Math.abs(w4.targetTilt()) <= 2);
  solve(w4);
  check("bell-04 delivers clean at par with keeper's marks",
    w4.phase === "delivered" && w4.moves === 3 && w4.catches === 0 &&
    w4.cracks === 0 &&
    w4.retry.state.result ===
      "3 moves · par 3 · Clean crossing · Soft landing · Hands off");

  // bell-05 Read the plumb: no cleat. Untrimmed run spills; clean run needs timing.
  const spill = makeGame(true, "bell-05", false, true);
  key(spill, "KeyA"); // release with no trim: swell and slope carry the plumb out
  ticks(spill, 160);
  check("bell-05 rolling without trim spills into the shallows",
    spill.phase === "spilled" && spill.split === false && spill.cracks === 0 &&
    spill.catches === 0 && spill.hud.state.status === "Bell in the shallows");
  ticks(spill, 80);
  check("bell-05 spill offers recovery instead of splitting",
    spill.spillCard.vis === true &&
    spill.spillCard.state.title === "Bell in the shallows" &&
    spill.spillCard.state.recoverLabel === "Recover the bell");

  const w5 = makeGame(true, "bell-05", false, true);
  check("bell-05 sled is Read the plumb with no cleat",
    w5.waybill.title === "Read the plumb" && w5.waybill.spill === true &&
    w5.harbor.cleatArm.visible === false);
  key(w5, "KeyA"); key(w5, "KeyQ"); key(w5, "KeyA"); // release, Bram -1
  guard = 0;
  while (w5.sledPos < 2.6 && guard++ < 900) ticks(w5, 1);
  key(w5, "KeyA"); // Bram -2 before the lip
  guard = 0;
  while (w5.sledPos < 3 - 1e-4 && guard++ < 900) ticks(w5, 1);
  check("bell-05 clean roll lands aligned and soft without spilling",
    w5.phase === "balance" && w5.landingGrade === "soft" && w5.cracks === 0 &&
    w5.handsOff === true && w5.pushes === 0 &&
    Math.abs(w5.targetTilt()) <= 2);
  solve(w5);
  check("bell-05 clean route delivers at par despite no cleat",
    w5.phase === "delivered" && w5.moves === 3 && w5.catches === 0 &&
    w5.cracks === 0 &&
    w5.retry.state.result ===
      "3 moves · par 3 · Clean crossing · Soft landing · Hands off");

  // Fast misaligned arrival on bell-05 takes both a hard-landing and lip crack.
  const rough = makeGame(true, "bell-05", false, true);
  const crackCauses = [];
  rough.world.event = (n, d) => { if (n === "crack") crackCauses.push(d.cause); };
  key(rough, "KeyA"); key(rough, "KeyQ"); key(rough, "KeyA");
  guard = 0;
  while (rough.sledPos < 3 - 1e-4 && guard++ < 900) ticks(rough, 1);
  check("a fast misaligned arrival cracks the bell twice",
    rough.phase === "balance" && rough.cracks === 2 &&
    rough.landingGrade === "hard" && rough.arrivalSpeed > 1.55 &&
    crackCauses.join(",") === "Hard landing,Ramp lip");
  key(rough, "KeyA");
  solve(rough);
  check("cracked bell delivers non-clean with both cracks named",
    rough.phase === "delivered" && rough.moves === 3 && rough.cracks === 2 &&
    rough.catches === 0 &&
    rough.retry.state.result === "3 moves · par 3 · 2 cracks · Hands off");

  // Third crack splits the bell; recover restarts the same waybill with a whole bell.
  const split = makeGame(true, "bell-05", false, true);
  key(split, "KeyA"); key(split, "KeyQ"); key(split, "KeyA");
  guard = 0;
  while (split.sledPos < 3 - 1e-4 && guard++ < 900) ticks(split, 1);
  check("split setup: two real cracks before the third",
    split.cracks === 2 && split.phase === "balance");
  split.crackBell("Stern rail"); // third impact on the same crossing
  ticks(split, 1);
  check("a third crack splits the bell and ends the crossing",
    split.phase === "spilled" && split.split === true && split.cracks === 3 &&
    split.hud.state.status === "Bell split" &&
    split.hud.state.announcement === "Bell split after 2 moves.");
  ticks(split, 80);
  check("split card names the split and offers carrying her again",
    split.spillCard.vis === true &&
    split.spillCard.state.title === "The bell split" &&
    split.spillCard.state.result === "Split after 2 moves" &&
    split.spillCard.state.recoverLabel === "Carry her again");
  split.spillCard.press("recover");
  check("split recovery restarts the same waybill with a whole bell",
    split.phase === "balance" && split.waybillId === "bell-05" &&
    split.cracks === 0 && split.split === false &&
    split.harbor.bellCracks.children[0].visible === false &&
    split.harbor.cargo.parent === split.harbor.deck);

  // Audio: rolling hum plus soft ring vs clang/crack, through the real tone path.
  const makeAudioSpy = () => {
    const log = [];
    const gainNode = () => ({
      gain: {
        value: 0,
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
      },
      connect() {},
      disconnect() {},
    });
    const context = {
      state: "running",
      currentTime: 0,
      destination: {},
      createOscillator() {
        const osc = {
          type: "",
          frequency: { value: 0 },
          onended: null,
          connect() {},
          disconnect() {},
          start() { log.push({ freq: osc.frequency.value, wave: osc.type }); },
          stop() {},
        };
        return osc;
      },
      createGain: gainNode,
    };
    return { log, context };
  };
  const softSpy = makeAudioSpy();
  const aSoft = makeGame(true, "bell-03", false, true);
  aSoft.world.audio = { context: softSpy.context, baked: new Map() };
  key(aSoft, "KeyA"); key(aSoft, "KeyQ"); key(aSoft, "KeyA");
  guard = 0;
  while (aSoft.sledPos < 2.45 && guard++ < 900) ticks(aSoft, 1);
  key(aSoft, "KeyA");
  guard = 0;
  while (aSoft.sledPos < 3 - 1e-4 && guard++ < 900) ticks(aSoft, 1);
  const softFreqs = softSpy.log.map((e) => e.freq);
  check("sled rolling and soft landing report through the audio path",
    softFreqs.some((f) => f > 92 && f < 140) &&
    softFreqs.includes(392) && softFreqs.includes(587.33) &&
    !softFreqs.includes(104));

  const hardSpy = makeAudioSpy();
  const aHard = makeGame(true, "bell-05", false, true);
  aHard.world.audio = { context: hardSpy.context, baked: new Map() };
  key(aHard, "KeyA"); key(aHard, "KeyQ"); key(aHard, "KeyA");
  guard = 0;
  while (aHard.sledPos < 3 - 1e-4 && guard++ < 900) ticks(aHard, 1);
  const hardFreqs = hardSpy.log.map((e) => e.freq);
  check("hard misaligned landing clangs and cracks through the audio path",
    hardFreqs.filter((f) => f === 104).length === 2 &&
    !hardFreqs.includes(392) && !hardFreqs.includes(587.33));

  const hint = makeGame(true, "bell-04", false, true);
  hint.controls.press("hint");
  check("sled hint teaches release, the ramp lip and the brake",
    hint.hud.state.cue.includes("let the sled run") &&
    hint.hud.state.cue.includes("Trim her level before the ramp lip") &&
    hint.hud.state.cue.includes("brake"));
  const spillHint = makeGame(true, "bell-05", false, true);
  spillHint.controls.press("hint");
  check("no-cleat sled hint names the spill risk",
    spillHint.hud.state.cue.includes("no cleat") &&
    spillHint.hud.state.cue.includes("spills"));
}

// ---------- tide: deterministic ambient clock ----------
{
  const g = makeGame();
  const tide = g.harbor.tide;
  // Current HarborTide exposes shader uniforms: uT is elapsed animation time
  // and uWake is (x, z, age seconds).
  const ck = {
    get time() { return tide.water.material.uniforms.uT.value; },
    get wakeAge() { return tide.water.material.uniforms.uWake.value.z; },
    get wakeX() { return tide.water.material.uniforms.uWake.value.x; },
    get wakeZ() { return tide.water.material.uniforms.uWake.value.y; },
  };
  const mat0 = tide.water.material, geo0 = tide.water.geometry;
  const y0 = tide.gull.position.y;
  // update() clamps its clock to 0.25s per call: advance in real-ish steps.
  const runTo = (t) => {
    let e = g.world.time.elapsed;
    while (e < t) { e += 0.2; g.world.time.elapsed = e; g.tick(); }
  };
  runTo(9);
  check("before 10s the gull sits on its mooring piling",
    tide.gull.position.y === y0 && ck.time > 8 && ck.time < 10);
  runTo(13);
  check("mid-window the gull is aloft on its curved path",
    tide.gull.position.y > y0 + 0.3);
  runTo(20);
  check("the gull returns and leaves the daub",
    tide.gull.position.y === y0 && tide.luck.visible === true);
  check("fin hidden before its window", tide.fin.visible === false);
  runTo(26);
  check("fin surfaces with its own ring",
    tide.fin.visible === true && ck.wakeAge >= 0 && ck.wakeAge < 2.2);
  runTo(33);
  check("fin dives back out of sight", tide.fin.visible === false);
  check("no wake before the punt moves", ck.wakeAge === -1);
  // Deliver the glass: the punt pushes off once, the ring is event-bound.
  key(g, "KeyD"); key(g, "KeyD"); key(g, "KeyD");
  key(g, "KeyQ"); key(g, "KeyA"); key(g, "KeyA");
  solve(g);
  for (let i = 0; i < 60; i++) {
    g.world.time.elapsed += DT;
    g.fixedTick(DT);
    g.tick();
  }
  const wakeX1 = ck.wakeX, wakeZ1 = ck.wakeZ;
  for (let i = 0; i < 45; i++) {
    g.world.time.elapsed += DT;
    g.fixedTick(DT);
    g.tick();
  }
  check("wake ring radiates only after the punt moves",
    ck.wakeAge >= 0 && ck.wakeAge < 2.2);
  check("ring origin is frozen while the boat keeps moving",
    ck.wakeX === wakeX1 && ck.wakeZ === wakeZ1);
  key(g, "KeyR");
  for (let i = 0; i < 30; i++) { g.world.time.elapsed += DT; g.fixedTick(DT); g.tick(); }
  check("an immediate retry drops the ring",
    ck.wakeAge === -1);
  // bell delivery: boat never re-departs, so it never rings
  const bg = makeGame(true);
  key(bg, "KeyQ"); key(bg, "KeyA"); key(bg, "KeyQ");
  key(bg, "KeyD"); key(bg, "KeyQ"); key(bg, "KeyA"); key(bg, "KeyQ");
  key(bg, "KeyD"); key(bg, "KeyQ"); key(bg, "KeyA"); key(bg, "KeyQ");
  key(bg, "KeyD");
  solve(bg);
  const bellTide = bg.harbor.tide;
  const bellWakeAge = () => bellTide.water.material.uniforms.uWake.value.z;
  for (let i = 0; i < 120; i++) { bg.world.time.elapsed += DT; bg.fixedTick(DT); bg.tick(); }
  check("bell homecoming drops no boat ring", bellWakeAge() === -1);
  // Calm (prefers-reduced-motion / held poses): water freezes, gull perches,
  // fin and rings never appear — driven straight at the ambient hook.
  const g2 = makeGame();
  const t2 = g2.harbor.tide;
  for (const tt of [0, 5, 13, 27, 33]) t2.update(tt, true, false, 0, 0, -1);
  check("calm freezes tide, wings, fin and rings",
    t2.water.material.uniforms.uT.value === 0 &&
    t2.gull.position.y === y0 && t2.fin.visible === false &&
    t2.water.material.uniforms.uWake.value.z === -1);
  check("water keeps one material and geometry per sheet",
    tide.water.material === mat0 && tide.water.geometry === geo0 &&
    g2.harbor.tide.water.material !== mat0 &&
    geo0.isBufferGeometry === true &&
    mat0.uniforms?.uT !== undefined &&
    mat0.uniforms !== g2.harbor.tide.water.material.uniforms);
}

// ---------- opt-in sound: real callbacks, fake AudioContext ----------
async function soundTests() {
  const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
  const make = (extra = {}) => {
    const calls = [], intents = [];
    const btn = {
      textContent: "",
      attrs: {},
      listeners: {},
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      click() { this.listeners.click(); },
    };
    const doc = { hidden: false, listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; } };
    const win = { listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; } };
    let published = null, creates = 0;
    const node = () => ({
      connect() {}, start() { calls.push("start"); }, stop() {},
      gain: { value: 0, connect() {} }, frequency: { value: 0 }, type: "",
      buffer: null, loop: false,
    });
    const ctx = {
      state: "suspended", currentTime: 0, sampleRate: 8000, destination: {},
      defer: null, fail: false, resumes: 0, suspends: 0,
      resume() { this.resumes++; return this.fail
        ? Promise.reject(new Error("denied"))
        : new Promise((r) => { this.defer = () => { this.state = "running"; r(); }; }); },
      suspend() { this.suspends++; this.state = "suspended"; return Promise.resolve(); },
      createBuffer: () => ({ getChannelData: () => new Float32Array(4) }),
      createBufferSource: node, createBiquadFilter: node,
      createGain: node, createOscillator: node,
    };
    const controller = installHarborSound(btn, doc, win, {
      createContext: () => { creates++; return ctx; },
      setContext: (c) => { published = c; },
      inertContext: "inert",
      onIntent: (wanted, playerChose) => intents.push([wanted, playerChose]),
      ...extra,
    });
    return { btn, doc, win, ctx, calls, controller, intents,
      published: () => published, creates: () => creates };
  };
  {
    const h = make();
    check("no AudioContext is created on boot", h.creates() === 0);
    check("first visit invites sound without enabling it",
      h.btn.textContent === "Hear the harbor" &&
      h.btn.attrs["data-invite"] === "true" &&
      h.btn.attrs["aria-pressed"] === "false");
    h.btn.click(); // ON: resume pending
    check("ON creates exactly one context", h.creates() === 1 && h.ctx.resumes === 1);
    h.btn.click(); // OFF before resume resolves: intent already latest
    h.ctx.defer?.(); await flush();
    check("stale ON after OFF never publishes sound",
      h.published() === "inert" && h.btn.attrs["aria-pressed"] === "false" &&
      h.calls.filter((c) => c === "start").length === 0);
    h.btn.click(); h.ctx.defer?.(); await flush();
    check("a fresh ON publishes the context and starts one lap graph",
      h.published() === h.ctx && h.btn.attrs["aria-pressed"] === "true" &&
      h.calls.filter((c) => c === "start").length === 2);
    h.btn.click(); await flush();
    check("OFF suspends and unpublishes",
      h.ctx.suspends >= 1 && h.published() === "inert");
  }
  {
    const h = make({ initialWanted: true, initialPlayerChose: false });
    check("stored sound intent survives reload as ready, not noise",
      h.creates() === 0 && h.btn.textContent === "Sound: ready" &&
      h.btn.attrs["aria-pressed"] === "false" && h.btn.attrs["data-invite"] === "false");
    h.win.listeners.pageshow();
    h.doc.listeners.visibilitychange();
    await flush();
    check("page lifecycle alone cannot unlock stored sound intent",
      h.creates() === 0 && h.btn.textContent === "Sound: ready");
    h.controller.enableFromPlay();
    check("the first gesture after reload resumes stored sound intent",
      h.creates() === 1 && h.ctx.resumes === 1);
    h.ctx.defer?.(); await flush();
    check("resumed stored intent reaches the mix",
      h.published() === h.ctx && h.btn.textContent === "Sound: on");
    h.btn.click(); await flush();
    check("explicit off after a restore records a player choice",
      h.intents.some(([wanted, chose]) => wanted === false && chose === true));
  }
  {
    const h = make({ initialWanted: false, initialPlayerChose: true });
    h.controller.enableFromPlay(); await flush();
    check("stored explicit silence survives a reload and first input",
      h.creates() === 0 && h.published() !== h.ctx &&
      h.btn.textContent === "Sound: off");
  }
  {
    const h = make();
    h.controller.enableFromPlay();
    check("automatic first-input sound records non-explicit intent",
      h.intents.some(([wanted, chose]) => wanted === true && chose === false));
  }
  {
    const h = make();
    h.controller.enableFromPlay();
    check("the host Play gesture can start sound once",
      h.creates() === 1 && h.ctx.resumes === 1);
    h.ctx.defer?.(); await flush();
    check("Play-enabled sound reaches the mix",
      h.published() === h.ctx && h.btn.textContent === "Sound: on" &&
      h.btn.attrs["data-invite"] === "false");
    h.btn.click(); await flush();
    check("explicit silence wins over any later Play default",
      h.published() === "inert" && h.btn.textContent === "Sound: off" &&
      h.btn.attrs["data-invite"] === "false");
    h.controller.enableFromPlay(); await flush();
    check("a later host Play cannot override explicit silence",
      h.published() === "inert" && h.ctx.resumes === 1);
  }
  {
    const h = make();
    h.doc.hidden = true;
    h.btn.click(); h.ctx.defer?.(); await flush();
    check("toggling on while hidden never starts noise",
      h.published() === "inert" && h.calls.length === 0);
    h.doc.hidden = false;
    h.doc.listeners.visibilitychange(); h.ctx.defer?.(); await flush();
    check("returning visible restores opted-in sound once",
      h.published() === h.ctx && h.calls.filter((c) => c === "start").length === 2);
    h.doc.hidden = true; h.doc.listeners.visibilitychange(); await flush();
    h.win.listeners.pagehide(); h.win.listeners.pageshow();
    h.doc.hidden = false; h.doc.listeners.visibilitychange();
    h.ctx.defer?.(); await flush();
    check("pagehide/pageshow keeps intent and restores once",
      h.published() === h.ctx &&
      h.calls.filter((c) => c === "start").length === 2);
  }
  {
    const h = make();
    h.btn.click(); h.ctx.defer?.(); await flush();
    check("first ON brings the graph live", h.published() === h.ctx &&
      h.calls.filter((c) => c === "start").length === 2);
    h.btn.click(); await flush(); // OFF: suspends, graph stays connected
    h.btn.click(); // ON again: resume is pending while suspended
    h.btn.click(); // OFF before that resume resolves
    h.ctx.defer?.(); await flush();
    check("OFF during pending re-enable silences the live graph",
      h.ctx.state === "suspended" && h.published() === "inert" &&
      h.btn.attrs["aria-pressed"] === "false" &&
      h.calls.filter((c) => c === "start").length === 2);
  }
  {
    const h = make();
    h.controller.setHostQuiet(true);
    h.btn.click(); await flush();
    check("host quiet suppresses even an opted-in sound without creating it",
      h.creates() === 0 && h.published() === "inert" &&
      h.btn.attrs["aria-pressed"] === "false");
    h.controller.setHostQuiet(false);
    check("unquieting starts the deferred context once", h.creates() === 1);
    h.ctx.defer?.(); await flush();
    check("unquieted opt-in reaches sound",
      h.published() === h.ctx && h.btn.attrs["aria-pressed"] === "true");
    h.controller.setHostQuiet(true); await flush();
    check("host quiet suspends live sound without erasing intent",
      h.published() === "inert" && h.ctx.suspends >= 1);
  }
  {
    const h = make();
    h.ctx.fail = true;
    h.btn.click(); await flush();
    check("a refused resume reports unavailable, pressed false",
      h.btn.textContent === "Sound: unavailable" &&
      h.btn.attrs["aria-pressed"] === "false" && h.published() === "inert");
    h.ctx.fail = false;
    h.btn.click(); h.ctx.defer?.(); await flush();
    check("a retry after failure still reaches sound",
      h.published() === h.ctx && h.btn.attrs["aria-pressed"] === "true");
  }
  // Phrase edges slept through stay silent: enabling mid-phrase must not
  // burst every overdue note at once.
  {
    const g = makeGame();
    let osc = 0;
    g.world.audio.context = {
      state: "running", currentTime: 0, destination: {},
      createOscillator: () => { osc++; return { type: "", frequency: { value: 0 },
        connect() {}, start() {}, stop() {}, onended: null }; },
      createGain: () => ({ gain: { value: 0, setValueAtTime() {},
        linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {} }),
    };
    g.world.time.elapsed = 8; g.tick();
    check("late enable skips missed phrase edges", osc === 0);
    g.world.time.elapsed = 9.85; g.tick();
    check("the next crossed edge sounds once", osc === 1);
  }
  // The shipped page still wires the real pieces.
  const fs = require("fs");
  const hostSrc = fs.readFileSync(path.join(SRC, "main.ts"), "utf8");
  const buildSrc = fs.readFileSync(path.join(__dirname, "build.cjs"), "utf8");
  check("no hidden pointer unlock creates the context",
    !hostSrc.includes("unlockAudio") && !hostSrc.includes("pointerdown"));
  check("page delegates sound to installHarborSound",
    hostSrc.includes("installHarborSound(") &&
    hostSrc.includes('getElementById("sound")') &&
    fs.readFileSync(path.join(SRC, "sound.ts"), "utf8").includes("rev"));
  check("build emits the 44px sound button, badge-clear on narrow screens",
    buildSrc.includes('id="sound"') && buildSrc.includes("min-height:44px") &&
    buildSrc.includes("env(safe-area-inset-bottom") &&
    buildSrc.includes("left:8px"));
  check("sound invitation pulses without forcing reduced motion",
    buildSrc.includes("@keyframes soundInvite") &&
    buildSrc.includes("prefers-reduced-motion:no-preference"));
  check("successful WebGL boot clears the fallback warning",
    hostSrc.includes('canvas.textContent = ""'));
  const panelSrc = fs.readFileSync(path.join(SRC, "host.ts"), "utf8");
  check("visually refused buttons still answer with game feedback",
    panelSrc.includes('aria-disabled') &&
    !panelSrc.includes("(el as HTMLButtonElement).disabled") &&
    !panelSrc.includes("(b as HTMLButtonElement).disabled"));
  check("crossing progress is session-scoped and restored after host reload",
    hostSrc.includes("sessionStorage") && hostSrc.includes("restoreCrossingProgress") &&
    hostSrc.includes("persistCrossingProgress") &&
    fs.readFileSync(path.join(__dirname, "../nilo/entities/Game.ts"), "utf8")
      .includes("restoreProgress(snapshot"));
  check("sound preference survives reload without overriding explicit silence",
    hostSrc.includes("localStorage") && hostSrc.includes("SOUND_PREF_KEY") &&
    fs.readFileSync(path.join(SRC, "sound.ts"), "utf8").includes("initialPlayerChose"));
  const ogSrc = fs.readFileSync(path.join(SRC, "og.ts"), "utf8");
  check("page uses OpenGame lifecycle, events and leaderboard seams",
    hostSrc.includes("initOg(") && hostSrc.includes("readyOg()") &&
    hostSrc.includes("trackDelivery(") && ogSrc.includes('leaderboard("fewest_moves")'));
  check("host Play gesture is the only automatic sound opt-in",
    hostSrc.includes("enableFromPlay()") && ogSrc.includes("waitForPlay()") && ogSrc.includes("queueMicrotask") &&
    fs.readFileSync(path.join(SRC, "sound.ts"), "utf8").includes("playerChose"));
  check("sponsor assets are wired into the shipped game",
    hostSrc.includes("GLTFLoader") && hostSrc.includes("fog-bell.glb") &&
    buildSrc.includes("assets/generated/meshy/fog-bell.glb") &&
    buildSrc.includes("assets/generated/fal/waybill-illustration.jpg") &&
    fs.readFileSync(path.join(__dirname, "../nilo/shared/FerryHud.ts"), "utf8")
      .includes("waybill-illustration.jpg") &&
    fs.existsSync(path.join(__dirname, "assets/generated/meshy/fog-bell.glb")) &&
    fs.existsSync(path.join(__dirname, "assets/generated/elevenlabs/harbor-loop.mp3")));
  check("standalone page carries no Netlify measurement endpoint",
    !hostSrc.includes("/.netlify/functions") && !hostSrc.includes("sendBeacon") &&
    !buildSrc.includes("wick-sound-ferry.netlify.app"));
  const ogManifest = JSON.parse(fs.readFileSync(path.join(__dirname, "opengame.json"), "utf8"));
  const board = ogManifest.leaderboards?.find((b) => b.key === "fewest_moves");
  check("fewest-moves board declares waybill variants and catch column",
    board?.order === "asc" && board.keep === "best" &&
    board.columns?.some((c) => c.key === "catches") &&
    board.variants?.[0]?.values?.length === 6);
}

soundTests().then(() => {
  console.log(fails ? `\n${fails} FAILURES` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
});
