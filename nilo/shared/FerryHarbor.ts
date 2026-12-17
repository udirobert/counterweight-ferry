import * as THREE from "three";
import { buildTide } from "./HarborTide";
export const DECK_Y = 1.85;
export const SURFACE = 0.21;
export const STATION_STEP = 1.13;
export const CARGO_OFFSET = 0.77;
export const RAMP_END = 5.62;
export const LANDING_X = 7.35;
// Second crossing: the plumb tip may swing this far before the sled's cleat
// catches the bell load. Tick positions below derive from the same constant.
export const BELL_SAFE_DEGREES = 6;
type Vec = [number, number, number];
type Resource = { dispose(): void };

export function buildHarbor(
  root: THREE.Group,
  track: (resource: Resource) => void
) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 16);
  const taper = new THREE.CylinderGeometry(0.72, 1, 1, 12);
  const cone = new THREE.ConeGeometry(1, 1, 12);
  const ring = new THREE.TorusGeometry(1, 0.075, 8, 32);
  [box, cyl, taper, cone, ring].forEach(track);
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const material = (color: string) => {
    let m = mats.get(color);
    if (m) return m;
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
    mats.set(color, m);
    track(m);
    return m;
  };
  function group(parent: THREE.Group, at: Vec) {
    const g = new THREE.Group();
    g.position.set(...at);
    parent.add(g);
    return g;
  }
  function shape(
    parent: THREE.Group,
    color: string,
    at: Vec,
    size: Vec,
    geo: THREE.BufferGeometry = box
  ): THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
    const m = new THREE.Mesh(geo, material(color));
    m.position.set(...at);
    m.scale.set(...size);
    parent.add(m);
    return m;
  }

  // Packed 5x7 uppercase glyphs — only the letters the four in-world tags
  // need. Each glyph is 5 columns x 7 rows, top row first.
  const GLYPHS: Record<string, string[]> = {
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    G: ["01111", "10000", "10000", "10011", "10001", "10001", "01110"],
    H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    W: ["10001", "10001", "10001", "10001", "10101", "11011", "10001"],
  };
  // A tiny paper sign drawn once into a DataTexture — no per-frame allocation.
  function tag(text: string, worldHeight: number): THREE.Sprite {
    const cols = text.length * 6 - 1;
    const rows = 7;
    const px = 4; // texels per glyph pixel
    const w = cols * px + 2 * px,
      h = rows * px + 2 * px;
    const data = new Uint8Array(w * h * 4);
    const ink = [33, 66, 74],
      paper = [242, 229, 196];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        data[o] = paper[0];
        data[o + 1] = paper[1];
        data[o + 2] = paper[2];
        data[o + 3] = 255;
      }
    for (let c = 0; c < text.length; c++) {
      const g = GLYPHS[text[c]] || GLYPHS[" "];
      for (let r = 0; r < rows; r++)
        for (let col = 0; col < 5; col++) {
          if (g[r][col] !== "1") continue;
          // texture row 0 is the bottom scanline (flipY stays false), so the
          // first glyph row sits just under the top border
          const ty = h - px - (r + 1) * px;
          const tx = px + (c * 6 + col) * px;
          for (let dy = 0; dy < px; dy++)
            for (let dx = 0; dx < px; dx++) {
              const o = ((ty + dy) * w + tx + dx) * 4;
              data[o] = ink[0];
              data[o + 1] = ink[1];
              data[o + 2] = ink[2];
            }
        }
    }
    const tex = new THREE.DataTexture(data, w, h);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    track(tex);
    const mat = new THREE.SpriteMaterial({ map: tex });
    track(mat);
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set((w / h) * worldHeight, worldHeight, 1);
    return sprite;
  }
  const dark = "#193740",
    brass = "#c38b32",
    gold = "#e7b85b",
    ivory = "#e5cba3",
    paint = "#fff5df";
  const coral = "#cf5248",
    navy = "#233e69",
    water = "#194a50",
    slate = "#40626a";
  const tide = buildTide(root, track); // one procedural sea + the wildlife
  // A stationary bearing, aligned with the tilting group's Z axis.
  shape(root, slate, [0, 0.29, 0], [2.36, 0.75, 2.08]);
  shape(root, dark, [0, 0.99, 0], [0.88, 1.7, 1.25]);
  shape(root, brass, [0, DECK_Y, 0], [0.36, 3.37, 0.36], cyl).rotation.x =
    Math.PI / 2;
  shape(root, dark, [0, DECK_Y, 1.71], [0.3, 0.12, 0.3], cyl).rotation.x =
    Math.PI / 2;
  shape(root, gold, [0, DECK_Y, 1.79], [0.15, 0.08, 0.15], cyl).rotation.x =
    Math.PI / 2;

  const deck = group(root, [0, DECK_Y, 0]);
  shape(deck, dark, [0, -0.05, 0], [8.6, 0.36, 3.1]);
  for (let i = 0; i < 26; i++) {
    shape(
      deck,
      [ivory, "#e8d1ae", "#d5b78d"][i % 3],
      [(i - 12.5) * 0.328, 0.145, 0],
      [0.316, 0.13, 3.05]
    );
  }
  shape(deck, "#a25539", [0, 0.019, 1.565], [8.61, 0.095, 0.12]);
  for (const x of [-4, -2, -1, 1, 2, 4])
    shape(deck, gold, [x, -0.09, 1.58], [0.055, 0.055, 0.025]);
  for (const x of [-4.07, -2.0, 0, 2.03, 4.07]) {
    shape(deck, dark, [x, 0.46, -1.43], [0.1, 0.5, 0.1]);
    shape(deck, brass, [x, 0.73, -1.43], [0.14, 0.06, 0.14]);
  }
  shape(deck, slate, [0, 0.62, -1.43], [8.18, 0.11, 0.1]);
  for (let i = 0; i <= 3; i++) {
    shape(
      deck,
      "#ad594b",
      [i * STATION_STEP, 0.215, 1.25],
      [0.11, 0.016, 0.31]
    );
    shape(
      deck,
      "#57738c",
      [-i * STATION_STEP, 0.215, -0.42],
      [0.11, 0.016, 0.26]
    );
  }
  const rampStart = 4.25;
  shape(
    deck,
    "#876746",
    [(rampStart + RAMP_END) / 2, 0.126, 0.48],
    [RAMP_END - rampStart, 0.168, 1.43]
  );
  for (const z of [-0.27, 1.23])
    shape(deck, brass, [4.93, 0.13, z], [1.39, 0.1, 0.07]);
  shape(deck, paint, [RAMP_END - 0.17, 0.203, 0.48], [0.33, 0.035, 0.63]);
  const dockEdge = RAMP_END + 0.06;
  shape(root, slate, [7.9, DECK_Y - 0.12, 0], [4.44, 0.52, 3.58]);
  shape(root, "#b1a08c", [7.9, DECK_Y + 0.095, 0], [4.44, 0.23, 3.55]);
  for (const x of [6.17, 9.56])
    for (const z of [-1.33, 1.28]) {
      shape(root, dark, [x, 0.9, z], [0.41, 1.99, 0.43]);
      shape(root, "#6c5946", [x, 0.38, z], [0.49, 0.23, 0.51]);
    }
  shape(
    root,
    paint,
    [dockEdge + 0.165, DECK_Y + 0.203, 0.48],
    [0.33, 0.035, 0.63]
  );
  shape(
    root,
    paint,
    [dockEdge - 0.012, DECK_Y + 0.1, 0.48],
    [0.026, 0.22, 0.63]
  );
  shape(deck, paint, [RAMP_END + 0.004, 0.126, 0.48], [0.024, 0.16, 0.63]);
  // Right-facing painted arrow on the dock half: the direction of travel is
  // readable even when the eye is only on the gap.
  for (const s of [-1, 1]) {
    const head = shape(
      root,
      paint,
      [dockEdge + 0.42, DECK_Y + 0.218, 0.48 + s * 0.095],
      [0.33, 0.035, 0.055]
    );
    head.rotation.y = s * 0.72;
  }
  shape(root, dark, [6.27, DECK_Y + 0.36, 1.43], [0.13, 0.3, 0.13], cyl);
  shape(root, brass, [6.27, DECK_Y + 0.5, 1.43], [0.18, 0.11, 0.18], cyl);

  const light = group(root, [9.0, DECK_Y + SURFACE, -0.88]);
  shape(light, slate, [0, 0.12, 0], [1.31, 0.24, 1.31], cyl);
  shape(light, paint, [0, 1.11, 0], [0.56, 1.9, 0.56], taper);
  shape(light, coral, [0, 1.42, 0], [0.465, 0.25, 0.465], cyl);
  shape(light, navy, [0, 2.05, 0], [0.55, 0.18, 0.55], cyl);
  const lampMat = new THREE.MeshStandardMaterial({
    color: "#203841",
    emissive: "#000000",
    emissiveIntensity: 1.25,
    roughness: 0.55,
  });
  track(lampMat);
  shape(light, dark, [0, 2.37, 0], [0.41, 0.59, 0.41], cyl).material = lampMat;
  for (const [x, z] of [
    [-0.3, -0.3],
    [0.3, -0.3],
    [-0.3, 0.3],
    [0.3, 0.3],
  ])
    shape(light, navy, [x, 2.36, z], [0.078, 0.61, 0.078]);
  shape(light, coral, [0, 2.85, 0], [0.65, 0.43, 0.65], cone);
  shape(light, brass, [0, 3.1, 0], [0.055, 0.16, 0.055], cyl);
  shape(light, dark, [0, 0.54, 0.525], [0.27, 0.63, 0.07]);
  // The quay gallows stands empty on its own footing, clear of the tower,
  // for the whole bell crossing — the destination you can see before it's
  // filled. The bell mesh itself appears only when the delivery lands.
  const quayFrame = group(root, [6.35, DECK_Y + 0.21, -1.5]);
  shape(quayFrame, dark, [0, 0.55, 0], [0.08, 1.1, 0.08]);
  shape(quayFrame, dark, [0.26, 1.05, 0], [0.56, 0.07, 0.07]);
  shape(quayFrame, "#6c5946", [0, 0.04, 0], [0.22, 0.1, 0.22]);
  const quayBell = group(quayFrame, [0, 0, 0]);
  const proceduralQuayBell = group(quayBell, [0, 0, 0]);
  shape(proceduralQuayBell, "#b5671e", [0.45, 0.72, 0], [0.4, 0.32, 0.4], taper);
  shape(proceduralQuayBell, brass, [0.45, 0.575, 0], [0.44, 0.035, 0.44], cyl);
  shape(proceduralQuayBell, brass, [0.45, 0.9, 0], [0.1, 0.08, 0.1], cyl);
  shape(proceduralQuayBell, dark, [0.45, 0.9775, 0], [0.04, 0.08, 0.04], cyl); // hanger to the beam
  const quayBellSlot = group(quayBell, [0.45, 0.575, 0]);
  const quayCracks = group(quayBell, [0.45, 0.72, 0]);
  for (const [at, size, rz, ry] of [
    [[0.1, 0.02, 0.16], [0.015, 0.2, 0.015], 0.5, 0.2],
    [[-0.1, 0, -0.15], [0.015, 0.22, 0.015], -0.4, -0.3],
    [[0, 0.06, 0.19], [0.015, 0.16, 0.015], 0.9, 0.5],
  ] as [Vec, Vec, number, number][]) {
    const line = shape(quayCracks, "#0d1417", at, size);
    line.rotation.z = rz;
    line.rotation.y = ry;
    line.visible = false;
  }
  // Chip pool for crack bursts: the Game moves these in world space.
  const chips = group(root, [0, 0, 0]);
  for (let i = 0; i < 8; i++)
    shape(chips, "#b5671e", [0, -30, 0], [0.05, 0.04, 0.045]).visible = false;
  quayFrame.visible = false;
  quayBell.visible = false;
  // Dark diamond pane on the lamp face — the same silhouette as the glass in
  // the crate. It shares lampMat, so it lights when the delivery lands.
  shape(light, brass, [0, 2.37, 0.435], [0.34, 0.34, 0.03]).rotation.z =
    Math.PI / 4;
  const lampPane = shape(light, dark, [0, 2.37, 0.458], [0.26, 0.26, 0.025]);
  lampPane.material = lampMat;
  lampPane.rotation.z = Math.PI / 4;

  // The keeper: a still silhouette beside the tower, clear of the cargo path.
  const keeper = group(root, [8.44, DECK_Y + 0.21, -1.34]);
  shape(keeper, "#12242b", [0, 0.42, 0], [0.3, 0.84, 0.24], taper);
  shape(keeper, "#12242b", [0, 0.95, 0.01], [0.16, 0.22, 0.16], cyl);
  shape(keeper, dark, [0, 1.07, 0.01], [0.2, 0.08, 0.2], cyl);
  shape(keeper, "#8a6f4c", [0.19, 0.5, 0.06], [0.05, 0.5, 0.05]);
  // One liftable arm on the side away from the tower: the arm points down
  // local -Y, so rotation.z tilts it up toward the lamp. It lifts once as the
  // light lands and holds — no waving loop.
  const keeperArm = group(keeper, [-0.15, 0.88, 0.03]);
  shape(keeperArm, "#12242b", [0, -0.24, 0], [0.07, 0.5, 0.09]);
  shape(keeperArm, "#c99a6c", [0, -0.52, 0.01], [0.08, 0.1, 0.08]);
  keeperArm.rotation.z = -0.35;

  // The post boat: a two-ended mail punt dozing off the landing. Bow is local
  // +X; when the lamp answers it slides in to meet the dock.
  const mailboat = group(root, [6.05, 0.05, 5.2]);
  mailboat.rotation.y = Math.atan2(2.5, 1.6);
  shape(mailboat, dark, [0, 0.05, 0], [1.55, 0.46, 0.64]);
  shape(mailboat, dark, [0.96, 0.05, 0], [0.23, 0.4, 0.32], cone).rotation.z =
    -Math.PI / 2;
  shape(mailboat, dark, [-0.96, 0.05, 0], [0.23, 0.4, 0.32], cone).rotation.z =
    Math.PI / 2;
  shape(mailboat, ivory, [0, 0.31, 0.29], [1.5, 0.06, 0.06]);
  shape(mailboat, ivory, [0, 0.31, -0.29], [1.5, 0.06, 0.06]);
  shape(mailboat, "#b5671e", [0.18, 0.38, 0], [0.52, 0.16, 0.42]);
  shape(mailboat, paint, [0.18, 0.47, 0], [0.54, 0.03, 0.07]).rotation.y = 0.7;
  shape(mailboat, navy, [-0.55, 0.36, 0], [0.2, 0.16, 0.32]);
  shape(mailboat, "#b17c54", [-0.55, 0.47, 0], [0.12, 0.08, 0.12]);
  shape(mailboat, navy, [-0.55, 0.53, 0], [0.15, 0.05, 0.15]);
  // Folded swallowtail pennant: stays furled until the lamp is answered.
  const replyPennant = group(mailboat, [-0.45, 0.38, 0]);
  shape(replyPennant, dark, [0, 0.12, 0], [0.03, 0.52, 0.03]);
  shape(replyPennant, coral, [0.13, 0.33, 0], [0.22, 0.05, 0.02]).rotation.z =
    -0.32;
  shape(replyPennant, paint, [0.13, 0.23, 0], [0.22, 0.05, 0.02]).rotation.z =
    0.18;
  replyPennant.visible = false;
  // Ochre mooring cleat on the fixed dock, clear of the landing strip.
  shape(root, "#b5671e", [7.75, DECK_Y + 0.23, 1.59], [0.16, 0.05, 0.1]);
  shape(root, "#b5671e", [7.75, DECK_Y + 0.277, 1.59], [0.24, 0.05, 0.07]);

  // Plumb line on the left front of the deck: the post and its painted tick
  // ride with the hull, the string stays true vertical, so the gap between
  // them is the tilt. In Game, h.plumb.rotation.z = +angle cancels the deck's
  // -angle — no oscillation, just an honest reading.
  const post = group(deck, [-2.4, SURFACE, 1.18]);
  shape(post, dark, [0, 0.54, 0], [0.1, 1.08, 0.1]);
  shape(post, ivory, [0.19, 1.09, 0], [0.46, 0.08, 0.1]);
  const plumb = group(post, [0.34, 1.06, 0.06]);
  shape(plumb, paint, [0, -0.36, 0], [0.034, 0.72, 0.035]);
  const bob = shape(plumb, brass, [0, -0.78, 0], [0.13, 0.2, 0.1]);
  bob.rotation.z = Math.PI / 4;
  shape(post, paint, [0.34, 0.1, 0.06], [0.08, 0.15, 0.06]);
  shape(post, ivory, [0.18, 0.025, 0.06], [0.43, 0.05, 0.14]);
  // Safe band for the bell crossing: brass notches at the plumb tip's ±6°,
  // painted on a dark plate so the limits read at a glance. Deck-side, so
  // the marks ride the hull like the post does.
  const safeMarks = group(post, [0, 0, 0]);
  {
    const rad = (BELL_SAFE_DEGREES * Math.PI) / 180;
    const tipY = 1.06 - 0.78 * Math.cos(rad);
    shape(safeMarks, dark, [0.34, tipY, -0.005], [0.3, 0.09, 0.02]);
    for (const side of [-1, 1])
      shape(
        safeMarks,
        brass,
        [0.34 + side * 0.78 * Math.sin(rad), tipY, 0.01],
        [0.035, 0.07, 0.03]
      );
    shape(safeMarks, ivory, [0.34, tipY + 0.055, 0.008], [0.06, 0.02, 0.02]);
  }
  safeMarks.visible = false;

  function worker(isPorter: boolean, z: number) {
    const o = group(deck, [0, SURFACE, z]);
    const suit = isPorter ? coral : navy;
    const skin = isPorter ? "#ebb991" : "#b17c54";
    const stance = isPorter ? 0.16 : 0.19;
    // Rig: hips and shoulders are real pivots so the readying and snag
    // gestures move parts, not the station transform. Rest pose identical.
    const arms: THREE.Group[] = [];
    const legs: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const leg = group(o, [side * stance, 0, 0]);
      legs.push(leg);
      shape(leg, dark, [0, 0.11, 0.045], [0.24, 0.22, 0.33]);
      shape(leg, suit, [0, 0.35, 0], [0.19, 0.36, 0.23]);
      const shoulder = group(o, [side * (isPorter ? 0.26 : 0.35), 0.93, 0.02]);
      arms.push(shoulder);
      const arm = shape(
        shoulder,
        suit,
        [side * (isPorter ? 0.06 : 0.03), -0.18, 0],
        [0.16, 0.43, 0.2]
      );
      arm.rotation.z = side * (isPorter ? 0.37 : 0.14);
      shape(
        shoulder,
        skin,
        [side * (isPorter ? 0.12 : 0.063), -0.37, 0.035],
        [0.15, 0.15, 0.18]
      );
    }
    shape(o, suit, [0, 0.72, 0], [isPorter ? 0.48 : 0.65, 0.49, 0.34]);
    shape(
      o,
      isPorter ? "#f59c6c" : "#49779e",
      [0, 0.59, 0.178],
      [isPorter ? 0.45 : 0.59, 0.08, 0.022]
    );
    const head = group(o, [0, 1.1, 0.01]);
    shape(head, skin, [0, 0, 0], [0.205, 0.31, 0.18], cyl);
    shape(
      head,
      isPorter ? "#f1866c" : "#122c50",
      [0, 0.19, 0],
      [0.251, isPorter ? 0.19 : 0.13, 0.231],
      cyl
    );
    shape(
      head,
      isPorter ? coral : navy,
      [0, 0.14, 0.06],
      [0.27, 0.055, 0.27],
      cyl
    );
    for (const x of [-0.072, 0.072])
      shape(head, dark, [x, 0.02, 0.169], [0.036, 0.036, 0.025]);
    const ink = new THREE.MeshBasicMaterial({
      color: isPorter ? "#bb382b" : "#174d7c",
    });
    track(ink);
    const marker = new THREE.Mesh(ring, ink);
    marker.position.set(0, 0.035, 0);
    marker.scale.set(0.53, 0.5, 0.22);
    marker.rotation.x = -Math.PI / 2;
    o.add(marker);
    // Twin boot accents on the selected worker — a shape cue, not just colour.
    const boots = new THREE.Group();
    for (const side of [-1, 1]) {
      shape(boots, ivory, [side * 0.3, 0.03, 0.42], [0.12, 0.024, 0.2]);
      shape(boots, ivory, [side * 0.3, 0.03, 0.54], [0.12, 0.024, 0.09]);
    }
    o.add(boots);
    if (!isPorter) {
      shape(o, brass, [-0.43, 0.8, 0.07], [0.25, 0.24, 0.27], cyl).rotation.z =
        Math.PI / 2;
      shape(o, brass, [-0.32, 0.8, -0.18], [0.55, 0.58, 0.3]);
      shape(o, gold, [-0.51, 0.8, 0.018], [0.1, 0.54, 0.17]);
      shape(o, "#f3ce83", [-0.56, 0.91, 0.18], [0.055, 0.08, 0.27]);
    }
    return { body: o, marker, boots, arms, legs, head };
  }
  const hand = worker(false, -0.88);
  const porter = worker(true, 0.48);
  // Default selection is the porter: keep the deckhand's marker/tag off so the
  // passive edit-mode preview doesn't show both crews highlighted at once.
  hand.marker.visible = false;
  hand.boots.visible = false;
  // In-world role badges ride just above each worker's head.
  const porterTag = tag("MARA", 0.26);
  porterTag.position.set(0, 1.78, 0);
  porter.body.add(porterTag);
  const handTag = tag("BRAM", 0.26);
  handTag.position.set(0, 1.78, 0);
  handTag.visible = false;
  hand.body.add(handTag);
  // Dock-side verdict tags: shown only on a settled mismatch at the ramp.
  const lowTag = tag("TOO LOW", 0.3);
  lowTag.position.set(dockEdge + 0.34, DECK_Y + 0.78, 1.15);
  lowTag.visible = false;
  root.add(lowTag);
  const highTag = tag("TOO HIGH", 0.3);
  highTag.position.set(dockEdge + 0.34, DECK_Y + 0.78, 1.15);
  highTag.visible = false;
  root.add(highTag);
  // One hollow shoe print paints the next legal step, right of the porter's
  // start — beside the crate lane, not under the glass. Hidden until the
  // first-run readying pose says where the foot wants to go.
  const nextPrint = group(deck, [STATION_STEP, SURFACE + 0.018, 1.04]);
  // A real footprint silhouette: a heel bar behind, a sole outline that tapers
  // toward the toe on +X (the direction of the step).
  shape(nextPrint, slate, [-0.14, 0, 0], [0.035, 0.012, 0.19]);
  shape(nextPrint, slate, [0.02, 0, -0.085], [0.32, 0.012, 0.028]).rotation.y =
    -0.26;
  shape(nextPrint, slate, [0.02, 0, 0.085], [0.32, 0.012, 0.028]).rotation.y =
    0.26;
  shape(nextPrint, slate, [0.175, 0, 0], [0.03, 0.012, 0.09]);
  nextPrint.visible = false;
  const cargo = group(deck, [CARGO_OFFSET, SURFACE, 0.48]);
  // Crossing loads share the moving cargo parent; exactly one is visible.
  const glassLoad = group(cargo, [0, 0, 0]);
  shape(glassLoad, "#437e79", [0, 0.32, 0], [0.69, 0.58, 0.67]);
  shape(glassLoad, "#6b5945", [-0.38, 0.39, 0], [0.25, 0.07, 0.18]);
  // (flat pale face panel removed — the diamond pane below carries the cue)
  for (const x of [-0.25, 0.25]) {
    for (const z of [-0.352, 0.352])
      shape(glassLoad, "#e8c580", [x, 0.33, z], [0.086, 0.62, 0.027]);
    shape(glassLoad, "#e8c580", [x, 0.625, 0], [0.087, 0.035, 0.72]);
  }
  for (const y of [0.05, 0.615])
    shape(glassLoad, dark, [0, y, 0], [0.73, 0.065, 0.72]);
  // The glass itself: a pale diamond pane, matching the lamp's dark window.
  shape(glassLoad, brass, [0, 0.37, 0.352], [0.42, 0.42, 0.02]).rotation.z =
    Math.PI / 4;
  shape(glassLoad, "#a0dacf", [0, 0.37, 0.378], [0.33, 0.33, 0.018]).rotation.z =
    Math.PI / 4;
  // Second crossing: the fog bell rides strapped on a timber sled. Same
  // silhouette height as the crate, handle at the same place for the crew.
  const bellLoad = group(cargo, [0, 0, 0]);
  shape(bellLoad, "#6b5945", [0, 0.06, 0], [0.78, 0.12, 0.72]); // sled bed
  for (const z of [-0.3, 0.3])
    shape(bellLoad, "#7d6448", [0, -0.015, z], [0.86, 0.05, 0.08]); // runners
  shape(bellLoad, "#6b5945", [-0.38, 0.39, 0], [0.25, 0.07, 0.18]); // handle, same spot
  shape(bellLoad, "#6b5945", [-0.34, 0.24, 0], [0.06, 0.3, 0.1]); // brace to the bed
  const proceduralBell = group(bellLoad, [0, 0, 0]);
  shape(proceduralBell, "#b5671e", [0, 0.35, 0], [0.62, 0.5, 0.62], taper); // bell body, wide lip down
  shape(proceduralBell, brass, [0, 0.125, 0], [0.68, 0.05, 0.68], cyl); // lip ring
  shape(proceduralBell, brass, [0, 0.62, 0], [0.18, 0.12, 0.18], cyl); // crown
  shape(proceduralBell, "#8a6f4c", [0, 0.71, 0], [0.07, 0.07, 0.07]); // crown knob
  shape(proceduralBell, dark, [0, 0.11, 0], [0.1, 0.12, 0.1], cyl); // clapper peeking under the lip
  const bellModelSlot = group(bellLoad, [0, 0.115, 0]);
  for (const z of [-0.34, 0.34])
    shape(bellLoad, dark, [0, 0.33, z], [0.66, 0.1, 0.05]); // straps
  // Up to three dark fracture lines on the casting — direct children of the
  // load group so they read over the Meshy-installed bell too.
  const bellCracks = group(bellLoad, [0, 0, 0]);
  for (const [at, size, rz, ry] of [
    [[0.16, 0.42, 0.24], [0.02, 0.3, 0.02], 0.5, 0.2],
    [[-0.14, 0.36, -0.22], [0.02, 0.34, 0.02], -0.4, -0.3],
    [[0.02, 0.5, 0.28], [0.02, 0.24, 0.02], 0.9, 0.5],
  ] as [Vec, Vec, number, number][]) {
    const line = shape(bellCracks, "#0d1417", at, size);
    line.rotation.z = rz;
    line.rotation.y = ry;
    line.visible = false;
  }
  // Paper waybill tag tied to the sled: identifies the load at the bell
  // opening and on Hint, then tucks away once it's underway.
  const cargoTag = tag("FOG BELL", 0.29);
  cargoTag.position.set(0.35, 1.0, 0.42);
  bellLoad.add(cargoTag);
  shape(bellLoad, brass, [0.31, 0.78, 0.4], [0.02, 0.34, 0.02]).rotation.z =
    0.5; // leader from the tag down to the bell body
  bellLoad.visible = false;
  // Hinged cleat on the sled's camera-facing (+Z) front: rests pointing
  // dockward (-X local), and a -0.95 rotation swings the tip up against the
  // bell lip while the catch holds — visible with or without audio.
  const cleatArm = group(bellLoad, [0.3, 0.14, 0.34]);
  shape(cleatArm, dark, [0, 0.015, 0], [0.05, 0.14, 0.14], cyl).rotation.x =
    Math.PI / 2; // hinge pin
  shape(cleatArm, brass, [-0.11, 0.015, 0], [0.22, 0.05, 0.08]); // arm
  shape(cleatArm, gold, [-0.21, 0.015, 0], [0.05, 0.07, 0.1]); // tip
  // Ratchet teeth bolted along the camera-facing runner. They are part of the
  // load rather than deck dressing: when a waybill uses them, the sled itself
  // visibly explains why backward correction is gone.
  const ratchetRack = group(bellLoad, [0.04, 0.035, 0.39]);
  for (let i = 0; i < 5; i++) {
    const tooth = shape(
      ratchetRack,
      i % 2 ? brass : gold,
      [-0.28 + i * 0.14, 0.01, 0],
      [0.09, 0.055, 0.055]
    );
    tooth.rotation.z = -0.48;
  }
  ratchetRack.visible = false;
  // Ratchet stops along the camera-facing runner lane: the Game places one
  // brass tooth per authored station while a toothed waybill runs.
  const toothStuds = group(deck, [0, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const stud = shape(toothStuds, brass, [0, 0.235, 0.42], [0.14, 0.09, 0.08]);
    stud.rotation.z = -0.48;
    stud.visible = false;
  }
  return {
    deck,
    cargo,
    porter: porter.body,
    deckhand: hand.body,
    porterRing: porter.marker,
    handRing: hand.marker,
    porterBoots: porter.boots,
    handBoots: hand.boots,
    porterTag,
    handTag,
    lowTag,
    highTag,
    lamp: lampMat,
    plumb,
    mailboat,
    replyPennant,
    keeperArm,
    nextPrint,
    glassLoad,
    bellLoad,
    proceduralBell,
    bellModelSlot,
    cleatArm,
    ratchetRack,
    toothStuds,
    bellCracks,
    quayCracks,
    chips,
    safeMarks,
    cargoTag,
    quayFrame,
    quayBell,
    proceduralQuayBell,
    quayBellSlot,
    tide,
    porterRig: porter,
    handRig: hand,
  };
}
