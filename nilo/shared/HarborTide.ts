import * as THREE from "three";
type Resource = { dispose(): void };
type Vec = [number, number, number];

// Wick Sound atmosphere: one opaque procedural sea plane, one perched gull
// with a quiet flight, one far fin arc. Everything here is created once and
// driven by a single deterministic 42s clock in update(); nothing touches the
// deck, the cargo, the controls or the camera.
export function buildTide(
  root: THREE.Group,
  track: (resource: Resource) => void
) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  [box, cyl].forEach(track);
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const material = (color: string) => {
    let m = mats.get(color);
    if (m) return m;
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
    mats.set(color, m);
    track(m);
    return m;
  };
  function shape(
    parent: THREE.Object3D,
    color: string,
    at: Vec,
    size: Vec,
    geo: THREE.BufferGeometry = box
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, material(color));
    m.position.set(...at);
    m.scale.set(...size);
    parent.add(m);
    return m;
  }

  // --- water -------------------------------------------------------------
  const seaGeo = new THREE.PlaneGeometry(440, 440, 1, 1);
  seaGeo.rotateX(-Math.PI / 2);
  track(seaGeo);
  const uniforms = {
    uT: { value: 0 },
    uLit: { value: 0 },
    uWake: { value: new THREE.Vector3(0, 0, -1) }, // x, z, age seconds
    uDeep: { value: new THREE.Color("#16323c") },
    uShallow: { value: new THREE.Color("#286069") },
    uFoam: { value: new THREE.Color("#cfe3d8") },
    uAmber: { value: new THREE.Color("#e7b85b") },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 p;
      void main() {
        p = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 p;
      uniform float uT, uLit;
      uniform vec3 uWake, uDeep, uShallow, uFoam, uAmber;
      // Imperfect foam arcs: gaps around each piling from a low sine of the
      // angle to it, opening and closing slowly with the water clock.
      float collar(vec2 c, vec2 o, float r, float w, float seed) {
        vec2 d2 = (c - o) * vec2(1.0, 1.4);
        float d = length(d2);
        float ang = atan(d2.y, d2.x);
        float arc = 0.55 + 0.45 * sin(ang * 3.0 + seed + uT * 0.4);
        return (1.0 - smoothstep(w * 0.35, w, abs(d - r))) *
               smoothstep(0.1, 0.45, arc);
      }
      void main() {
        float slow = uT * 0.16;
        // broad muted petrol / sea-glass fields
        vec3 col = mix(uDeep, uShallow, 0.5 + 0.5 * sin(p.x * 0.023 + p.y * 0.017 + slow * 0.35));
        col = mix(col, uShallow * 0.92, 0.35 + 0.35 * sin(p.y * 0.031 - p.x * 0.019 - slow * 0.27));
        // high frequencies die with distance so nothing shimmers far out
        float far = smoothstep(10.0, 60.0, length(p - vec2(2.0, 1.0)));
        // nested low-frequency fields vary wavelet length, width and phase
        float warp = sin(p.x * 0.6 + p.y * 0.19 + slow);
        float crest =
          smoothstep(0.66, 0.97,
            sin(p.y * (2.6 + 0.9 * sin(p.x * 0.31 + slow * 0.5)) +
                p.x * (0.38 + 0.16 * warp) + 0.7 * warp + slow * 1.6)) *
          smoothstep(0.1, 0.9,
            sin(p.x * 1.45 - p.y * 0.39 + 0.6 * warp + uT * 0.14)) *
          (0.45 + 0.55 * sin(p.x * 0.9 + p.y * 0.7 + slow * 0.8));
        // near-crest accent in sea-glass, never chalk white
        col = mix(col, uFoam * vec3(0.62, 0.8, 0.76),
                  crest * (1.0 - far) * 0.4);
        // localized broken amber reflection under the lit lamp
        float lamp = 1.0 - smoothstep(1.5, 6.0, length(p - vec2(9.0, -0.88)));
        float broken = 0.5 + 0.5 * sin(p.y * 9.7 + p.x * 4.1 + uT * 0.9);
        col = mix(col, uAmber, lamp * crest * (1.0 - far) * broken * 0.5 * uLit);
        // thin broken foam arcs where the pilings meet the water
        float foam = 0.0;
        foam = max(foam, collar(p, vec2(6.17, 1.28), 0.55, 0.16, 0.0));
        foam = max(foam, collar(p, vec2(6.17, -1.33), 0.5, 0.15, 2.1));
        foam = max(foam, collar(p, vec2(9.56, 1.28), 0.6, 0.17, 4.2));
        foam = max(foam, collar(p, vec2(9.56, -1.33), 0.52, 0.15, 5.7));
        col = mix(col, uFoam * vec3(0.85, 0.9, 0.88),
                  foam * (0.14 + 0.06 * sin(uT * 0.5 + p.x * 2.0)));
        // one fading outward ring, only while a real wake event is young
        float age = uWake.z;
        if (age >= 0.0 && age < 2.2) {
          float a = 1.0 - age / 2.2;
          col = mix(col, uFoam, collar(p, uWake.xy, age * 1.4, 0.24, 8.3) * a * 0.5);
        }
        // muted blue-grey haze settling over the far bank
        float haze = smoothstep(18.0, 52.0, length(p - vec2(-6.0, 4.0)));
        col = mix(col, vec3(0.3, 0.4, 0.44), haze * 0.55);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  track(waterMat);
  const water = new THREE.Mesh(seaGeo, waterMat);
  water.position.y = -0.08;
  root.add(water);

  // The far bank: one low cut-paper skerry line behind the harbor, close to
  // the sea haze in value, clear of the lamp and never over the action.
  const shore = new THREE.Shape();
  shore.moveTo(0, 0);
  const ridge = [0.0, 0.5, 0.95, 0.5, 1.15, 0.7, 0.9, 0.45, 0.75, 0.3];
  for (let i = 0; i < ridge.length; i++)
    shore.lineTo(i * 3.2, ridge[i]);
  shore.lineTo((ridge.length - 1) * 3.2, 0);
  shore.lineTo(0, 0);
  const skerryGeo = new THREE.ShapeGeometry(shore);
  track(skerryGeo);
  const skerry = new THREE.Mesh(
    skerryGeo,
    material("#46606b")
  );
  skerry.position.set(34, -0.05, -14);
  skerry.rotation.y = -0.42; // lies along the +X/-Z viewing distance
  root.add(skerry);

  // --- the gull ----------------------------------------------------------
  // A cream tipped-wing gull on the outer mooring piling (far corner, clear
  // of the ramp). It rides a fixed curved out-and-back path once per cycle
  // and leaves one lucky daub on its post.
  // A mooring bollard on the clear outer edge of the quay, capped at deck
  // height + 0.38 so the bird reads above the waterline clutter.
  const BOLLARD = new THREE.Vector3(9.55, 0, 1.43);
  shape(root, "#3a3f42", [BOLLARD.x, 2.26, BOLLARD.z], [0.11, 0.52, 0.11], cyl);
  shape(root, "#565c5f", [BOLLARD.x, 2.53, BOLLARD.z], [0.24, 0.06, 0.24]);
  const PERCH = new THREE.Vector3(BOLLARD.x, 2.58, BOLLARD.z);
  const gull = new THREE.Group();
  shape(gull, "#f3ecd8", [0, 0.05, 0], [0.22, 0.11, 0.12]);
  shape(gull, "#f3ecd8", [0.13, 0.11, 0], [0.09, 0.08, 0.08]);
  shape(gull, "#cf8a3a", [0.2, 0.1, 0], [0.07, 0.025, 0.025]);
  shape(gull, "#8a8f92", [-0.12, 0.06, 0], [0.1, 0.05, 0.09]);
  const wingL = new THREE.Group();
  wingL.position.set(0, 0.08, 0.06);
  shape(wingL, "#e9e2cf", [-0.04, 0, 0.1], [0.3, 0.015, 0.22]);
  shape(wingL, "#4a4f52", [-0.12, 0, 0.2], [0.12, 0.014, 0.07]);
  const wingR = wingL.clone() as THREE.Group;
  wingR.position.z = -0.06;
  wingR.scale.z = -1;
  gull.add(wingL, wingR);
  gull.position.copy(PERCH);
  gull.rotation.y = -0.6;
  gull.scale.setScalar(1.5);
  root.add(gull);
  // The daub: a quiet white mark on the post, left after the first flight.
  const luck = new THREE.Group();
  shape(luck, "#f3ecd8", [0, 0, 0], [0.07, 0.03, 0.06]);
  shape(luck, "#e2d9c2", [0.05, -0.015, 0.02], [0.045, 0.02, 0.04]);
  luck.position.set(BOLLARD.x + 0.06, 2.57, BOLLARD.z + 0.03);
  luck.visible = false;
  root.add(luck);

  // --- the fin -----------------------------------------------------------
  // A curved triangular fin arcs once off the far side each cycle; its
  // surfacing drops one fading ring through the water's wake uniform.
  // Five-vertex silhouette: upright leading edge, apex, and a curved
  // trailing edge swept back into the water.
  const finGeo = new THREE.BufferGeometry();
  finGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        0.34, 0, 0, // leading base
        0.02, 0.56, 0, // apex
        -0.08, 0.36, 0, // trailing curve, upper
        -0.2, 0.15, 0, // trailing curve, lower
        -0.32, 0, 0, // trailing base
      ],
      3
    )
  );
  finGeo.setIndex([0, 4, 3, 0, 3, 2, 0, 2, 1]);
  finGeo.computeVertexNormals();
  track(finGeo);
  const finMat = new THREE.MeshStandardMaterial({
    color: "#33454d",
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  track(finMat);
  const fin = new THREE.Mesh(finGeo, finMat);
  fin.visible = false;
  root.add(fin);
  const FIN_XZ = new THREE.Vector2(1.5, -6.2);

  // --- the clock ----------------------------------------------------------
  let anim = 0,
    last = -1,
    flown = false,
    finWakeStart = -1;
  const CYCLE = 42,
    GULL0 = 10,
    GULL1 = 17,
    FIN0 = 25,
    FIN1 = 30;

  return {
    water,
    gull,
    fin,
    luck,
    update(
      seconds: number,
      calm: boolean,
      lit: boolean,
      boatX: number,
      boatZ: number,
      wakeSeconds: number
    ): void {
      if (last < 0) last = seconds;
      if (!calm) anim += Math.max(0, Math.min(0.25, seconds - last));
      last = seconds;
      uniforms.uT.value = anim;
      uniforms.uLit.value = lit ? 1 : 0;
      const t = anim % CYCLE;

      if (calm) {
        gull.position.copy(PERCH);
        gull.rotation.y = -0.6;
        fin.visible = false;
        uniforms.uWake.value.z = -1;
        return;
      }

      // Gull: perched outside [10,17), out-and-back curved hop inside it.
      if (t >= GULL0 && t < GULL1) {
        const u = (t - GULL0) / (GULL1 - GULL0);
        const h = Math.sin(Math.PI * u);
        gull.position.set(
          PERCH.x + 2.4 * h,
          PERCH.y + 2.7 * h,
          PERCH.z - 3.6 * h
        );
        gull.rotation.y = -0.6 - 1.2 * h;
        wingL.rotation.x = Math.sin(anim * 16) * 0.65 * h;
        wingR.rotation.x = -wingL.rotation.x;
        if (u > 0.08) flown = true; // airborne: the daub is down
      } else {
        gull.position.copy(PERCH);
        gull.rotation.y = -0.6;
        wingL.rotation.x = wingR.rotation.x = 0;
      }
      luck.visible = flown;

      // Fin: a single slow arc off the far side inside [25,30).
      if (t >= FIN0 && t < FIN1) {
        const u = (t - FIN0) / (FIN1 - FIN0);
        const rise = Math.sin(Math.PI * u);
        fin.visible = rise > 0.12;
        // The base never leaves the water; only the curve breaches.
        fin.position.set(
          FIN_XZ.x + 1.4 * u,
          -0.62 + 0.52 * rise,
          FIN_XZ.y
        );
        fin.rotation.z = (u - 0.5) * 1.5;
        if (finWakeStart < 0 && fin.visible) finWakeStart = t;
      } else {
        fin.visible = false;
        finWakeStart = -1;
      }

      // Wake priority: a fresh boat departure wins; otherwise the ring the
      // fin's first surfacing dropped fades over ~2s from radius zero.
      const finAge = finWakeStart >= 0 ? t - finWakeStart : -1;
      if (wakeSeconds >= 0 && wakeSeconds < 2.2) {
        uniforms.uWake.value.set(boatX, boatZ, wakeSeconds);
      } else if (finAge >= 0 && finAge < 2.2) {
        uniforms.uWake.value.set(FIN_XZ.x, FIN_XZ.y, finAge);
      } else {
        uniforms.uWake.value.z = -1;
      }
    },
  };
}
