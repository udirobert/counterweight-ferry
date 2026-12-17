const base = {
  space: "screen",
  width: "viewport",
  height: "viewport",
  anchor: "top-left",
} as const;

// Passive briefing slip: a shipping label pinned top-center. Never modal,
// never a Start screen — the first offered action already moves a worker.
export const ferryHud = {
  ...base,
  input: "passive" as const,
  html: `<div class="slip" data-hud-hidden="end"><h1 data-hud-text="objective">Get the glass ashore</h1><p class="cue" data-hud-text="cue">Our post boat needs that light. Can you bring the glass ashore?</p><div class="beats"><figure class="beat" data-hud-hidden="hide0g"><svg aria-hidden="true" viewBox="0 0 84 40" width="84" height="40"><rect x="4" y="14" width="24" height="20" rx="2" fill="#437e79" stroke="#21424a"/><rect x="10" y="19" width="12" height="12" transform="rotate(45 16 25)" fill="#a0dacf" stroke="#c38b32"/><path d="M32 24h22m0 0-5-4m5 4-5 4" stroke="#21424a" stroke-width="2" fill="none"/><rect x="60" y="8" width="18" height="26" fill="#b1a08c" stroke="#21424a"/><rect x="66" y="13" width="8" height="8" transform="rotate(45 70 17)" fill="#203841"/></svg></figure><figure class="beat" data-hud-hidden="hide0b"><img src="waybill-illustration.jpg" alt="" width="84" height="40"></figure><figure class="beat" data-hud-hidden="hide1"><svg aria-hidden="true" viewBox="0 0 84 40" width="84" height="40"><path d="M10 24 74 16" stroke="#21424a" stroke-width="2.5"/><rect x="14" y="2" width="12" height="18" rx="2" fill="#233e69"/><rect x="10" y="19" width="20" height="3" fill="#c38b32"/><path d="M74 16v14" stroke="#b1a08c" stroke-width="4"/><rect x="56" y="18" width="10" height="2" fill="#fff5df"/></svg></figure><figure class="beat" data-hud-hidden="hide2"><svg aria-hidden="true" viewBox="0 0 84 40" width="84" height="40"><rect x="20" y="18" width="16" height="4" fill="#fff5df" stroke="#21424a" stroke-width=".8"/><rect x="48" y="18" width="16" height="4" fill="#fff5df" stroke="#21424a" stroke-width=".8"/><path d="M36 20h12" stroke="#cf5248" stroke-width="2"/><rect x="8" y="12" width="10" height="12" rx="1" fill="#437e79" stroke="#21424a"/><path d="M10 26h8" stroke="#21424a" stroke-width="2"/></svg></figure><small class="stamp" data-hud-text="beat">01 / Cargo</small></div><p class="meta"><b class="worker" data-hud-class-porter="porter" data-hud-class-deckhand="deckhand" data-hud-text="worker">Porter</b><span class="status" data-hud-text="status">Ramp level</span></p><small class="rule" data-hud-text="rule">Porter moves the load · Deckhand trims the ferry</small><small class="manifest" data-hud-text="manifest">WICK SOUND POST &middot; 1 / 2</small></div><span class="sr" role="status" aria-live="polite" aria-atomic="true" data-hud-text="announcement"></span>`,
  css: `.slip{position:absolute;left:50%;top:10px;transform:translateX(-50%);width:max-content;max-width:min(340px,calc(100% - 16px));box-sizing:border-box;padding:8px 14px 9px;display:grid;grid-template-columns:92px 1fr;column-gap:9px;align-items:center;text-align:center;color:#21424a;background:#f2e5c4;border:1.5px solid #21424a;border-radius:3px;box-shadow:3px 4px 0 rgba(33,66,74,.25);font:400 13px Georgia,"Times New Roman",serif}h1{grid-column:2;grid-row:1;text-align:left;font-family:inherit;font-size:clamp(15px,3.4vw,19px);line-height:1.1;margin:2px 0 3px;letter-spacing:.04em}.cue{grid-column:2;grid-row:2;text-align:left;margin:0;font-style:italic;font-size:clamp(12px,3vw,14px);line-height:1.25}.meta{grid-column:1/-1;margin:6px 0 0;display:flex;justify-content:center;align-items:center;gap:8px;font-size:11px}.worker{padding:2px 7px;border-radius:3px;font-weight:700;letter-spacing:.05em}.worker.porter{background:#98382f;color:#fdf0e2}.worker.deckhand{background:#233e69;color:#dfe9f7}.status{color:#21424a;font-family:"Courier New",monospace;font-size:11px}.rule{display:block;grid-column:1/-1;margin-top:2px;font-family:"Courier New",monospace;font-size:9px;letter-spacing:.45px;color:#4a5d52}.manifest{display:block;grid-column:1/-1;margin-top:3px;font-family:"Courier New",monospace;font-size:8px;letter-spacing:2px;color:#7a6a4a}.beats{grid-column:1;grid-row:1/3;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px;margin:1px 0}.beat{margin:0;line-height:0}.beat svg{display:block}.beat img{display:block;width:84px;height:40px;object-fit:cover;object-position:center 64%;border:1px solid #21424a;background:#16323e}.stamp{display:block;flex-basis:100%;margin-top:1px;font-family:"Courier New",monospace;font-size:9px;letter-spacing:2.5px;color:#7a6a4a}.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}`,
};

// Always-operable controls: pointer, touch and keyboard share these actions.
export const controlHud = {
  space: "screen" as const,
  input: "panel" as const,
  anchor: "bottom" as const,
  width: 292,
  height: 128,
  actions: ["left", "right", "swap", "hint", "retry"],
  html: `<div class="pad" data-hud-hidden="off"><div class="row"><button type="button" data-hud-action="left" data-hud-disabled="leftBlocked" data-hud-class-glow="glowLeft" aria-label="Step left">&larr; Step left</button><button type="button" data-hud-action="right" data-hud-disabled="rightBlocked" data-hud-class-glow="glowRight" aria-label="Step right">Step right &rarr;</button></div><div class="row"><button type="button" data-hud-action="swap" data-hud-class-glow="offerSwap">Switch crew <kbd>Q</kbd></button><button type="button" data-hud-action="hint">Hint</button><button type="button" data-hud-action="retry">Retry <kbd>R</kbd></button></div><div class="legend" data-hud-text="help"></div></div>`,
  css: `.pad{box-sizing:border-box;width:100%;padding:6px 8px 5px;font:500 12px Georgia,"Times New Roman",serif}.row{display:flex;gap:6px;justify-content:center}.row+.row{margin-top:6px}.row+.row button:first-child{flex-grow:1.35}button{flex:1;min-width:0;height:44px;padding:0 6px;border:1.5px solid #21424a;border-radius:5px;background:#f2e5c4;color:#21424a;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap}button:hover:not([aria-disabled="true"]){background:#f9efd4}button:focus-visible{outline:3px solid #cf5248;outline-offset:1px}button:active:not([aria-disabled="true"]){background:#e3d3ab}button[aria-disabled="true"]{cursor:default;color:#6b7a72;border-style:dashed;background:repeating-linear-gradient(45deg,#f2e5c4 0 6px,#e9dab6 6px 12px)}button.glow{background:#98382f;border-color:#5f231d;color:#fdf0e2;box-shadow:0 0 0 2px rgba(152,56,47,.4)}kbd{font-family:"Courier New",monospace;font-size:10px;opacity:.75}.legend{min-height:12px;margin-top:3px;padding:1px 4px;text-align:center;font-family:"Courier New",monospace;font-size:10px;letter-spacing:.4px;color:#21424a;background:#f2e5c4;border:1px solid #b8a67c;border-radius:3px}.legend:empty{display:none}`,
};

// Delivered: the keeper answers. One real button, no forced lesson on retry.
export const retryHud = {
  space: "screen" as const,
  input: "panel" as const,
  width: 320,
  height: 168,
  anchor: "top" as const,
  y: 12,
  visible: false,
  actions: ["manifest", "retry", "share"],
  html: `<div class="result"><strong data-hud-text="title">Glass delivered</strong><p class="receipt" data-hud-text="receipt">The glass is ashore. The post boat has your signal.</p><small data-hud-text="result"></small><small class="manifest" data-hud-text="manifest">WICK SOUND POST &middot; 1 / 2</small><div class="actions"><button type="button" class="primary" data-hud-action="manifest" data-hud-text="manifestLabel">Take the fog bell &rarr;</button><button type="button" data-hud-action="retry" data-hud-text="retryLabel">Cross again</button><button type="button" data-hud-action="share" data-hud-text="shareLabel">Copy result</button></div></div>`,
  css: `.result{box-sizing:border-box;width:100%;padding:11px 14px;text-align:center;color:#21424a;background:#f2e5c4;border:1.5px solid #21424a;border-radius:3px;box-shadow:3px 4px 0 rgba(33,66,74,.25);font:400 14px Georgia,"Times New Roman",serif}.result strong{display:block;font-size:16px;letter-spacing:.04em}.receipt{display:block;margin:4px 0 2px;font-style:italic;font-size:13px;color:#4a5d52}.result small{display:block;font-family:"Courier New",monospace;font-size:11px;color:#7a6a4a;margin-bottom:8px}.actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}.actions .primary{grid-column:1/-1}.manifest{display:block;margin-bottom:7px;font-family:"Courier New",monospace;font-size:9px;letter-spacing:2.5px;color:#7a6a4a}button{min-height:44px;min-width:0;padding:8px 10px;border:1.5px solid #8f3227;border-radius:5px;background:#cf5248;color:#fdf0e2;font:inherit;font-weight:800;cursor:pointer}button:not(.primary){background:#f2e5c4;color:#21424a;border-color:#21424a;font-weight:700}button:hover,button:focus-visible{background:#a8402f;outline:2px solid #21424a;outline-offset:1px}button:not(.primary):hover,button:not(.primary):focus-visible{background:#f9efd4;color:#21424a}button:active{background:#8f3227;color:#fdf0e2}`,
};


// Spilled: a recoverable failure, plainly named. One action only — the post
// boat fishes the bell out and the same waybill starts again.
export const spillHud = {
  space: "screen" as const,
  input: "panel" as const,
  width: 320,
  height: 152,
  anchor: "top" as const,
  y: 12,
  visible: false,
  actions: ["recover"],
  html: `<div class="spill"><strong data-hud-text="title">Bell in the shallows</strong><p class="receipt" data-hud-text="receipt">The sled slipped its straps.</p><small data-hud-text="result"></small><button type="button" data-hud-action="recover" data-hud-text="recoverLabel">Recover the bell</button></div>`,
  css: `.spill{box-sizing:border-box;width:100%;padding:11px 14px;text-align:center;color:#21424a;background:#f2e5c4;border:1.5px solid #21424a;border-radius:3px;box-shadow:3px 4px 0 rgba(33,66,74,.25);font:400 14px Georgia,"Times New Roman",serif}.spill strong{display:block;font-size:16px;letter-spacing:.04em}.receipt{display:block;margin:4px 0 2px;font-style:italic;font-size:13px;color:#4a5d52}.spill small{display:block;font-family:"Courier New",monospace;font-size:11px;color:#7a6a4a;margin-bottom:9px}.spill button{width:100%;min-height:44px;padding:8px 10px;border:1.5px solid #8f3227;border-radius:5px;background:#cf5248;color:#fdf0e2;font:inherit;font-weight:800;cursor:pointer}.spill button:hover,.spill button:focus-visible{background:#a8402f;outline:2px solid #21424a;outline-offset:1px}.spill button:active{background:#8f3227}`,
};

// Capture-only overlay: one large, sparse caption for vertical creator footage.
// The normal ticket and button pad stay available to players; this mode leaves
// the top band quiet for a facecam and keeps game text out of thumbnail scale.
export const creatorHud = {
  ...base,
  input: "passive" as const,
  html: `<div class="film"><div class="waybill" data-hud-text="filmTitle"></div><div class="state" data-hud-text="filmLine"></div><div class="note" data-hud-text="filmNote"></div></div>`,
  css: `.film{position:absolute;left:4vw;right:4vw;bottom:7vh;display:grid;justify-items:center;gap:.45em;text-align:center;color:#fff5df;text-shadow:0 2px 0 #16323e,0 0 12px rgba(22,50,62,.85);font:700 clamp(20px,4.8vh,42px) Georgia,"Times New Roman",serif;letter-spacing:.015em}.waybill{font-family:"Courier New",monospace;font-size:.48em;letter-spacing:.18em;color:#ffd37e}.state{font-size:1em;line-height:1.05}.note{max-width:24em;font-size:.58em;font-style:italic;line-height:1.18;color:#f2e5c4}.note:empty{display:none}`,
};

// Edit-mode-only placard: the private world opens on a close deck crop with
// the platform Play control top-center. One passive ticket, never in play.
export const previewHud = {
  space: "screen" as const,
  input: "passive" as const,
  anchor: "top" as const,
  width: 278,
  height: 54,
  y: 56,
  html: '<div class="ticket"><small>WICK SOUND POST</small><b>Press Play above to board the ferry.</b></div>',
  css: ".ticket{box-sizing:border-box;padding:5px 10px;text-align:center;color:#21424a;background:#f2e5c4;border:1px solid #514a35;font:14px Georgia,serif}.ticket small,.ticket b{display:block}.ticket small{font:9px monospace;letter-spacing:2px}",
};
