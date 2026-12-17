#!/usr/bin/env node
/**
 * Approved sponsor pilot for Counterweight Ferry.
 * ElevenLabs cap: 2,000 Creator credits. fal cap: US$0.25.
 * Secrets are read locally and never printed. Generated files are baked assets;
 * the game never calls either provider at runtime.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EL_OUT = join(ROOT, "assets/generated/elevenlabs");
const FAL_OUT = join(ROOT, "assets/generated/fal");
const LEDGER = join(ROOT, "docs/devlog/sponsor-production-ledger.json");
mkdirSync(EL_OUT, { recursive: true });
mkdirSync(FAL_OUT, { recursive: true });

function readSecret(path) {
  return existsSync(path) ? readFileSync(path, "utf8").trim() : "";
}
function envFileKey(file, key) {
  if (!existsSync(file)) return "";
  const line = readFileSync(file, "utf8").split(/\r?\n/).find((l) => l.startsWith(`${key}=`));
  return line ? line.slice(key.length + 1).trim() : "";
}
const EL_KEY = process.env.ELEVENLABS_API_KEY || readSecret(join(process.env.HOME, ".config/elevenlabs/key"));
const FAL_KEY = process.env.FAL_KEY || envFileKey("/Users/udingethe/Dev/games/miseenmosh/.env.local", "FAL_KEY");
if (!EL_KEY) throw new Error("ElevenLabs key missing");
if (!FAL_KEY) throw new Error("fal key missing");

const ledgerPath = LEDGER;
const ledger = existsSync(ledgerPath)
  ? JSON.parse(readFileSync(ledgerPath, "utf8"))
  : { approval: "Owner approved pilot caps: 2,000 ElevenLabs Creator credits, US$0.25 fal, 30 Meshy credits.", generated_at: new Date().toISOString(), elevenlabs: [], fal: [] };
ledger.elevenlabs ??= [];
ledger.fal ??= [];
function saveLedger() {
  writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + "\n");
}
function have(provider, key) {
  return ledger[provider].some((x) => x.key === key && existsSync(x.file));
}

async function postBinary(url, headers, body, out) {
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${url} -> ${res.status}: ${(await res.text()).slice(0, 240)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(out, buf);
  return buf.length;
}
function ffmpeg(input, output, filter) {
  execFileSync("ffmpeg", ["-y", "-i", input, "-af", filter, "-c:a", "libmp3lame", "-q:a", "4", output], { stdio: "pipe" });
}

const voiceId = "nPczCjzI2devNBz1zQrb"; // Brian: low, weathered keeper voice.
const sfx = [
  { key: "harbor-loop", duration: 12, loop: true, influence: 0.65, gain: "0.9", prompt: "Quiet cold harbor at night, gentle water lapping against a wooden ferry hull and stone quay, occasional rope creak, no music, no birds, no voices, seamless loop" },
  { key: "bell-toll", duration: 2.4, influence: 0.75, gain: "1.0", prompt: "Single deep brass harbor bell toll, warm metallic resonance, outdoor fog, dignified, no music" },
  { key: "cleat-catch", duration: 0.8, influence: 0.8, gain: "0.9", prompt: "Small brass cleat catching a steel pin, sharp mechanical clank, dry close sound" },
  { key: "sled-release", duration: 0.9, influence: 0.75, gain: "0.9", prompt: "Wooden cargo sled releasing from a small metal catch, soft thunk and short sliding wood, dry close sound" },
  { key: "gull-cry", duration: 1.6, influence: 0.65, gain: "0.55", prompt: "One distant seagull cry over a quiet harbor, natural, restrained, not cartoonish" },
];
const lines = [
  { key: "keeper-open", text: "The lamp needs its glass. Mind your trim." },
  { key: "keeper-caught", text: "She's caught. Shift the weight." },
  { key: "keeper-delivered", text: "Bell hung. The post boat has your signal." },
];

let estimatedElevenCredits = 0;
for (const item of sfx) {
  const raw = join(EL_OUT, `${item.key}-raw.mp3`);
  const baked = join(EL_OUT, `${item.key}.mp3`);
  estimatedElevenCredits += 200;
  if (!have("elevenlabs", item.key)) {
    const bytes = await postBinary("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
      "xi-api-key": EL_KEY, "Content-Type": "application/json",
    }, {
      text: item.prompt,
      model_id: "eleven_text_to_sound_v2",
      duration_seconds: item.duration,
      prompt_influence: item.influence,
      loop: !!item.loop,
    }, raw);
    ffmpeg(raw, baked, `loudnorm=I=-22:TP=-2.0:LRA=11,volume=${item.gain}`);
    ledger.elevenlabs.push({ key: item.key, kind: "sound-effect", provider_model: "eleven_text_to_sound_v2", prompt: item.prompt, duration_seconds: item.duration, loop: !!item.loop, estimated_credits: 200, file: baked, bytes });
    console.log(`elevenlabs sfx ${item.key}: ${bytes} bytes`);
    saveLedger();
  }
}
for (const line of lines) {
  const raw = join(EL_OUT, `${line.key}-raw.mp3`);
  const baked = join(EL_OUT, `${line.key}.mp3`);
  estimatedElevenCredits += line.text.length;
  if (!have("elevenlabs", line.key)) {
    const bytes = await postBinary(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      "xi-api-key": EL_KEY, "Content-Type": "application/json",
    }, {
      text: line.text,
      model_id: "eleven_turbo_v2_5",
      voice_settings: { stability: 0.62, similarity_boost: 0.78, style: 0.16, use_speaker_boost: true },
    }, raw);
    ffmpeg(raw, baked, "loudnorm=I=-20:TP=-2.0:LRA=11");
    ledger.elevenlabs.push({ key: line.key, kind: "voice", provider_model: "eleven_turbo_v2_5", voice: "Brian", prompt: line.text, estimated_credits: line.text.length, file: baked, bytes });
    console.log(`elevenlabs voice ${line.key}: ${bytes} bytes`);
    saveLedger();
  }
}

async function falJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { Authorization: `Key ${FAL_KEY}`, "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (!res.ok) throw new Error(`${url} -> ${res.status}: ${(await res.text()).slice(0, 240)}`);
  return res.json();
}
async function falImage(item) {
  const raw = join(FAL_OUT, `${item.key}-raw.jpg`);
  const final = join(FAL_OUT, `${item.key}.jpg`);
  if (have("fal", item.key)) return;
  const submit = await falJson("https://queue.fal.run/fal-ai/flux/dev", {
    method: "POST",
    body: JSON.stringify({
      prompt: item.prompt,
      image_size: item.size,
      num_images: 1,
      output_format: "jpeg",
      enable_safety_checker: true,
    }),
  });
  let status;
  for (;;) {
    await new Promise((r) => setTimeout(r, 3000));
    status = await falJson(submit.status_url);
    if (status.status === "COMPLETED") break;
    if (["FAILED", "CANCELED"].includes(status.status)) throw new Error(`fal ${item.key} ${status.status}`);
  }
  const result = await falJson(submit.response_url);
  const url = result.images?.[0]?.url;
  if (!url) throw new Error(`fal ${item.key}: no image url`);
  const img = Buffer.from(await (await fetch(url)).arrayBuffer());
  writeFileSync(raw, img);
  // Normalise to a web-sized JPEG without changing the artwork crop.
  execFileSync("ffmpeg", ["-y", "-i", raw, "-vf", item.scale, "-q:v", "4", final], { stdio: "pipe" });
  ledger.fal.push({ key: item.key, kind: "image", provider_model: "fal-ai/flux/dev", prompt: item.prompt, estimated_cost_usd: item.cost, file: final, bytes: img.length, request_id: submit.request_id });
  console.log(`fal image ${item.key}: ${img.length} bytes`);
  saveLedger();
}
await falImage({
  key: "waybill-illustration",
  size: "square_hd",
  scale: "scale=768:768",
  cost: 0.025,
  prompt: "Painterly maritime game illustration of a small brass harbor fog bell bolted to a wooden cargo sled on the deck of a small tipping ferry, distant lighthouse and stone quay in cold blue mist, warm brass focal point, simple readable shapes, hand-painted gouache texture, no text, no letters, no logo, no people close-up",
});
await falImage({
  key: "share-artwork",
  size: "landscape_16_9",
  scale: "scale=1200:675:force_original_aspect_ratio=increase,crop=1200:630",
  cost: 0.05,
  prompt: "Cinematic painterly wide game key art: a tiny harbor ferry tilting under a heavy brass fog bell on a wooden sled, two tiny crew figures counterbalancing it, lighthouse lamp and empty bell frame on a stone quay, cold blue-green fog, warm brass and lantern highlights, readable silhouette, hand-painted gouache texture, no text, no letters, no logo",
});
ledger.elevenlabs_estimated_credits = ledger.elevenlabs.reduce((n, x) => n + (x.estimated_credits || 0), 0);
ledger.fal_estimated_cost_usd = ledger.fal.reduce((n, x) => n + (x.estimated_cost_usd || 0), 0).toFixed(3);
saveLedger();
console.log(`done. estimated ElevenLabs credits ${ledger.elevenlabs_estimated_credits}; fal US$${ledger.fal_estimated_cost_usd}`);
