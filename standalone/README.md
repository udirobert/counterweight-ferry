# Counterweight Ferry — standalone/OpenGame host

This folder packages the Wick Sound Post crossing for OpenGame. The build
bundles the game sources (`../nilo/entities/Game.ts`,
`../nilo/shared/FerryHarbor.ts`, `../nilo/shared/FerryHud.ts`), the slim host
and three.js into `playtest/index.html`. The generated bundle is self-contained
code, but the packaged static assets beside it are required for the full game:

- `fog-bell.glb` — Meshy bell enhancement, with procedural fallback
- `waybill-illustration.jpg` — fal waybill illustration in the ticket
- `waybill.png` — social preview image
- `audio/*.mp3` — ElevenLabs ambience, effects and keeper lines, fetched only
  after sound is enabled

Deploy the whole contents of `playtest/`, not `index.html` alone.

## Current publication

Public game: https://opengame.io/g/8jnj59y6cb

Currently published release: `eb1ea362-54e7-4415-8993-3ca95106ac7e` /
`SUB-17728` (version 6.2). It is entered in Game Jam #1 as Puzzle & casual plus the
ElevenLabs, fal and Meshy sponsor tracks. The previous depth release was
`SUB-7379` / release `ac4e606a-4a62-499d-9aa7-f16cb58509a5` (version 6).

OpenGame challenge links use join codes, not the local hash form:

```text
https://opengame.io/g/8jnj59y6cb?join=BELL01
https://opengame.io/g/8jnj59y6cb?join=BELL02
https://opengame.io/g/8jnj59y6cb?join=BELL03
https://opengame.io/g/8jnj59y6cb?join=BELL04
https://opengame.io/g/8jnj59y6cb?join=BELL05
```

For direct local/offline use, `#bell-01` through `#bell-05` select waybills and
`#fog-bell` remains an alias for `bell-01`. Creator capture composition is
`?capture=creator#bell-02` on a direct build. Local builds run sled physics on
the bell waybills by default; add `?sled=0` to compare the previous flag-off
bell behavior.

The old Netlify site `wick-sound-ferry.netlify.app` has been deleted and now
returns 404. Do not use or revive those links for the OpenGame release.

## Gameplay and host behavior in the current local build

The current `playtest/index.html` (published as `SUB-17728`, version 6.2) runs
the sled third-body model on all five fog-bell waybills by default; the glass
crossing is unchanged. Local builds can pass `?sled=0` to compare the previous
flag-off bell behavior. It includes the complete second tester-feedback pass
plus prototype changes:

Second-pass safe-fix layer:

- persistent crew rule on the ticket; in the prototype it reads `Mara moves the
  load · Bram trims the ferry`
- cleat wording framed as a brake/fail-safe rather than a goal or failure
- contextual guidance after repeated deckhand-only trim oscillation
- `aria-disabled` controls that remain operable enough to explain refusals
- clean crossings require zero catches and at/under par
- bell opening copy names the empty frame and the post boat's need in fog
- pulsing `Hear the harbor` invitation, suppressed for reduced motion
- sound intent saved in local storage; explicit silence is also saved
- stored sound resumes only after a real gesture, never merely from page
  lifecycle events
- session-scoped crossing snapshots restore positions, active crew, moves,
  catches and the dynamic sway/swell clock if the host recreates the iframe
- successful WebGL boot clears the canvas fallback warning from the
  accessibility tree

Depth-prototype layer:

- `bell-03` is **Rope sling**: a light pendulum model is added to the plumb.
  Quick weight transfers ring the sling; waiting damps it. Status and cue text
  name `Sling swinging`, and rushing can carry the plumb into the brake.
- `bell-04` is **Swell tide**: a deterministic 7.2-second swell is added to
  the plumb. It is intentionally slow/readable. When the underlying trim is
  aligned but the swell is carrying the plumb, the game says to wait for slack
  water instead of chasing the trim.
- Mara and Bram are named in the persistent rule, first-move barks and
  in-world tags; HUD role labels remain for clarity.
- Bell receipts now carry one restrained mystery/world beat per waybill.
- The headless suite includes a seeded random-input audit showing that mashing
  or purposeless input loses badly compared with intentional play.

Narrative/depth direction recorded after publication:

- Research synthesis: narrative and characters primarily increase meaning,
  memory and attachment; mechanics primarily carry moment-to-moment fun. For
  this game, story should stay sparse and embedded in physical consequences —
  no cutscenes or lore volume.
- Next depth prototype rule: every primitive must create a named decision,
  interact with the existing brake/sway/swell systems, and be taught in the
  scene. Planned additions/combinations include ratcheted commitment, earlier
  momentum, later swell interaction and the unlashed sled as consequence.
- Any candidate build must keep authored clean solutions at par and keep the
  seeded random-input audit clearly worse than intentional play before it is
  considered for deployment.

Earlier escalation prototype (historical, superseded by the sled port below):

- `bell-02` introduces the live sling earlier, while `bell-03` adds visible
  ratchet teeth and removes backward correction as a free recovery action.
- `bell-04` now combines swell with a live sling; `bell-05` is a five-move
  no-cleat synthesis with sling, moving water and spill consequence.
- Ratchet refusals are verbalized: `The ratchet holds the sled. It will not
  roll back.` Browser verification also confirmed the final spill/recovery
  card.
- Verified locally at 170/170 headless checks, build 777,494 bytes, and
  `opengame check . --build` with no blockers in 12 files.
- Browser evidence: `evidence/ratchet-browser.png` and
  `evidence/bell05-spill-browser.png`. Brake physics update: the cleat now physically arrests most sling momentum when it catches, so spending a catch can be a deliberate stabilization tactic; `bell-04` also finishes slightly high statically, making favorable water/sling timing part of the solution rather than merely a hazard. The exact candidate is preserved at
  `../depth-ratchet-prototype/`; the current live game is `SUB-17728` (see above).

Progress snapshots use `sessionStorage` and are scoped to the tab/session.
Sound preference uses `localStorage` as a player setting. Neither mechanism
stores identity, text input, a user agent or a persistent analytics visitor ID.

## Sled third-body port and consequence layer (live in 6.2)

The bell/sled is a third body with its own position and velocity: Mara pushes
from behind, braces from in front, or steps seaward to release it; Bram's trim
steers the deck; the brake clamps the sled dead at the cost of a catch; delivery
requires it to rest on the ramp plate. All five bell waybills now use the sled
model by default in the standalone build (published in `SUB-17728`, version 6.2);
local builds can pass `?sled=0` to compare the previous flag-off bell behavior,
and the glass crossing is unchanged.

- `bell-01` **Walk it** (par 6): hold the handle and push her to the ramp; releasing on the high stern slope rolls her back into the stern rail.
- `bell-02` **She rolls** (par 4): trim before the first push, release, then level her before the lip. Keep all three keeper's marks (*Soft landing*, *Hands off*, *One push*).
- `bell-03` **Let her run** (par 3): release and ride the roll; trim level before the plate or slam the lip and crack the bell.
- `bell-04` **Swell tide** (par 3): let the swell carry her and trim near the crest.
- `bell-05` **Read the plumb** (par 3, no cleat): let her run untrimmed and she spills; trim before the lip with the swell to finish clean.

Consequence layer build 1 is included in the standalone build: soft/hard landings and
misaligned ramp-lip or stern-rail slams crack the bell (visible fractures, chips,
clang, deck jolt and crew flinch); a third crack splits the bell and restarts the
waybill on recovery; keeper's marks appear on the receipt; the bell hums while
rolling and rings/clangs on arrival. Rope strands, delivery commit, salvage,
buoys and the channel finale remain for build 2.

The headless suite (229 checks) proves every waybill's clean route and marks, the
catch rescue, hard/misaligned crack causes, the split and recovery, snapshot
carry-over and audio paths, plus seeded random play losing to intentional input.
Full plan and decisions: root `README.md`, "Structural leap plan" and
"Consequence layer".

## Measurement and platform integration

OpenGame measurement is intentionally narrow:

- `delivery` events carry waybill, moves, catches/result and mode
- `spill` events carry waybill and moves
- `share_copy` events carry waybill and mode
- deliveries also submit to the `fewest_moves` leaderboard with catches as a
  stat and waybill as a tag/variant

The first trusted input can enable sound when the player has not explicitly
chosen silence. Host pause/mute state suppresses game audio through the SDK.
The old Netlify measurement function remains in the repository only as
historical/unused mirror infrastructure; the shipped OpenGame page does not
post to it.

## Rebuild and verify

Requires Node plus the dependencies in `package.json`:

```sh
cd standalone
npm install
npm test             # headless crossing, sound, persistence and static checks
npm run build        # node build.cjs
opengame check . --build
```

Current verified state of the published build (version 6.2):

- 229/229 headless checks pass, including the five-waybill sled port and
  consequence layer build 1
- 40/40 Playwright browser checks pass in a Daytona sandbox (desktop
  1280x720 and 390x844 mobile), plus the default-on and `?sled=0` comparison
  checks
- `opengame check . --build`: no blockers in 12 files; deployed build hash
  `64271508...` matched the sandbox-verified artifact
- published live game is `SUB-17728` / release
  `eb1ea362-54e7-4415-8993-3ca95106ac7e` (version 6.2)
- post-publication iframe checks: `?join=BELL04` exposes sled **Swell tide**
  (`WICK SOUND · BELL-04 · 5/6`); default page still opens **Get the glass ashore**
- earlier depth-release browser checks (rope-sling cue, swell slack-water cue,
  `bell-04` clean delivery and mystery receipt) remain in evidence below
- earlier local browser checks passed at desktop and 390x844, and reload
  restoration for sound intent and crossing position was browser-verified
- real-phone playtesting and human audio listening remain outstanding

Evidence:

Sled build and live verification:

- `evidence/sled-bell-02-delivered.png`
- `evidence/sled-bell-04-delivered.png`
- `evidence/sled-bell-05-two-cracks.png`
- `evidence/sled-bell-05-spill.png`
- `evidence/sled-bell-01-split.png`
- `evidence/sled-mobile-bell-01-delivered.png`
- `evidence/live-sled-bell04-opening.png`

Earlier depth and feedback captures:

- `evidence/depth-sling.png`
- `evidence/depth-swell-opening.png`
- `evidence/depth-swell-delivery.png`
- `evidence/feedback2-opening.png`
- `evidence/feedback2-mobile.png`
- `evidence/feedback2-brake.png`

`build.cjs` aliases the two `@nilo/*` imports to `src/host.ts` (a slim
shadow-DOM HUD renderer + `GameModule` base), bundles/minifies with esbuild and
inlines the script plus the three.js MIT license into the HTML template.
`src/main.ts` owns renderer boot/failure, camera resize, fixed-timestep input,
progress persistence, sound persistence and OpenGame SDK wiring.

## Deployment result and rollback references

The sled third-body port and consequence layer build 1 was published on Dec 17
as `SUB-17728`, release `eb1ea362-54e7-4415-8993-3ca95106ac7e`, version 6.2.
The first push (`SUB-17715`, version 6.1) kept sled physics behind `?sled=1`;
live checking showed OpenGame loads the game iframe without query parameters, so
6.2 enables sled physics by default and keeps `?sled=0` for local comparison.
Live iframe verification on `?join=BELL04` showed `WICK SOUND · BELL-04 · 5/6`
and the sled **Swell tide** brief; the default page still opens the glass
crossing. Evidence: `evidence/live-sled-bell04-opening.png`.

The depth prototype was published on Dec 6 as `SUB-7379`, release
`ac4e606a-4a62-499d-9aa7-f16cb58509a5`, version 6. OpenGame initially refused
the first attempt with `deploy_day_limited`; a scheduled retry reran the test
suite and deployed once the rolling quota opened. The published jam entry keeps
Puzzle & casual plus the ElevenLabs, fal and Meshy tracks.

Live public verification after publication (depth release `SUB-7379`):

- `https://opengame.io/g/8jnj59y6cb?join=BELL04` opened the correct swell
  waybill in the iframe, with the slack-water opening copy.
- The authored five-move route delivered `5 moves · par 5 · Clean crossing`
  and showed the fog-light mystery receipt.
- `https://opengame.io/g/8jnj59y6cb?join=BELL03` opened the correct rope-sling
  waybill; one push produced `The sling is still swinging. Wait, or time the
  next step.`
- The accessibility tree showed the running canvas without the old false
  WebGL fallback warning.

Evidence:

- `evidence/live-depth-bell03-sling.png`
- `evidence/live-depth-bell04-delivery.png`

Rollback/fallback references:

- `../safe-feedback2/` — prior verified feedback build and exact HTML
- `../depth-prototype/` — exact depth build/sources as deployed

For future updates, use the full verification sequence:

```sh
cd standalone
npm test
npm run build
opengame check . --build
opengame deploy . --publish
```

After publication, verify the public URL rather than only the private preview.
For depth-specific behavior, verify `bell-03` sling feedback and the `bell-04`
slack-water/delivery path in the real iframe. A real-phone pass is still
outstanding.
