// Bundles the unmodified Nilo Ferry sources + slim host into one HTML file.
// Run: NODE_PATH=<dir with three & esbuild> node build.cjs
const path = require("path");
const fs = require("fs");
const esbuild = require("esbuild");

const SRC = path.join(__dirname, "src");
const OUT = path.join(__dirname, "playtest", "index.html");
const threeBuild = path.dirname(require.resolve("three")); // .../three/build
const threeEntry = path.join(threeBuild, "three.module.js");
const licenseFile = path.join(threeBuild, "..", "LICENSE");

esbuild
  .build({
    entryPoints: [path.join(SRC, "main.ts")],
    bundle: true,
    write: false,
    minify: true,
    format: "iife",
    target: "es2020",
    sourcemap: false,
    metafile: true,
    logLevel: "warning",
    alias: {
      "@nilo/entity": path.join(SRC, "host.ts"),
      "@nilo/std": path.join(SRC, "host.ts"),
      three: threeEntry,
    },
    tsconfigRaw: {
      compilerOptions: {
        experimentalDecorators: true,
        useDefineForClassFields: false,
      },
    },
  })
  .then((r) => {
    const js = r.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
    const license = fs.readFileSync(licenseFile, "utf8").trim();
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Counterweight Ferry | Wick Sound Post</title>
<meta name="description" content="A lighthouse has gone dark at Wick Sound. Bring the lamp glass ashore, then solve five hand-authored fog-bell counterweight challenges. No account needed.">
<meta property="og:title" content="Counterweight Ferry | Wick Sound Post">
<meta property="og:type" content="website">
<meta property="og:description" content="A lighthouse has gone dark at Wick Sound. Bring the lamp glass ashore, then solve five hand-authored fog-bell counterweight challenges. No account needed.">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:image" content="waybill.png">
<meta property="og:image:alt" content="Illustrated Wick Sound waybill: two crew bring a brass bell to the lighthouse.">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:image" content="waybill.png">
<style>html,body{margin:0;height:100%;background:#16323e;overflow:hidden}
#c{display:block;width:100vw;height:100vh;touch-action:none}
#err{position:fixed;left:0;right:0;bottom:0;z-index:20;padding:.9em;background:#f2e5c4;color:#21424a;font:15px Georgia,serif;text-align:center}
#err[hidden]{display:none}
#sound{position:fixed;top:10px;right:10px;z-index:15;min-height:44px;min-width:64px;padding:6px 10px;border:1.5px solid #21424a;border-radius:5px;background:#f2e5c4;color:#21424a;font:700 13px Georgia,serif;cursor:pointer}
#sound[data-invite="true"]{background:#ffd37e;border-color:#8f3227;color:#5f231d;box-shadow:2px 3px 0 rgba(33,66,74,.3)}
@media (prefers-reduced-motion:no-preference){#sound[data-invite="true"]{animation:soundInvite 2.4s ease-in-out infinite}}
@keyframes soundInvite{0%,100%{box-shadow:2px 3px 0 rgba(33,66,74,.3)}50%{box-shadow:2px 3px 0 rgba(33,66,74,.3),0 0 0 6px rgba(255,211,126,.32)}}
#sound:focus-visible{outline:3px solid #cf5248;outline-offset:1px}
body.capture #sound{top:10px;right:10px;bottom:auto;left:auto;max-width:none;opacity:.35;transform:scale(.86);transform-origin:top right}
body.capture #sound:hover,body.capture #sound:focus-visible{opacity:1}
#ns{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;margin:0;padding:2em;background:#16323e;color:#f2e5c4;font:16px Georgia,serif}
@media (max-width:600px){:root{--ferry-control-inset:max(68px,env(safe-area-inset-bottom,0px))}#sound{top:auto;right:auto;left:8px;bottom:max(8px,env(safe-area-inset-bottom,0px));max-width:116px}}
@media (max-height:420px) and (orientation:landscape){#sound{top:6px;right:6px;bottom:auto;left:auto;min-height:36px}}</style></head><body>
<canvas id="c" aria-label="Counterweight Ferry harbor">Counterweight Ferry needs a browser with WebGL2.</canvas>
<div id="err" role="alert" hidden></div>
<button id="sound" type="button" aria-pressed="false">Sound: off</button>
<noscript><p id="ns">Counterweight Ferry needs JavaScript. The game runs entirely from this file; no account or network is required.</p></noscript>
<!-- Bundled three.js license (MIT)
${license}
-->
<script>
${js}
</script>
</body></html>
`;
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, html);
    fs.copyFileSync(
      path.join(__dirname, "art", "waybill.png"),
      path.join(path.dirname(OUT), "waybill.png")
    );
    fs.copyFileSync(
      path.join(__dirname, "assets/generated/fal/waybill-illustration.jpg"),
      path.join(path.dirname(OUT), "waybill-illustration.jpg")
    );
    fs.copyFileSync(
      path.join(__dirname, "assets/generated/meshy/fog-bell.glb"),
      path.join(path.dirname(OUT), "fog-bell.glb")
    );
    fs.cpSync(
      path.join(__dirname, "assets/generated/elevenlabs"),
      path.join(path.dirname(OUT), "audio"),
      {
        recursive: true,
        filter: (src) => !src.endsWith("-raw.mp3"),
      }
    );
    console.log(`wrote ${OUT} (${Buffer.byteLength(html)} bytes)`);
    console.log(
      "inputs:",
      Object.keys(r.metafile.inputs).filter((i) => /ferry|host|main/i.test(i))
    );
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
