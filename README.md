# Counterweight Ferry

**Current game:** https://opengame.io/g/8jnj59y6cb — live on OpenGame as Game Jam #1 entry `SUB-17728` (release `eb1ea362-54e7-4415-8993-3ca95106ac7e`, version 6.2). The jam entry is in Puzzle & casual plus the ElevenLabs, fal and Meshy sponsor tracks. Waybill invite links use OpenGame join codes: `?join=BELL01` through `?join=BELL05`; for example https://opengame.io/g/8jnj59y6cb?join=BELL01.

**Build state:** the sled third-body port and consequence layer build 1 are now live as `SUB-17728` / release `eb1ea362-54e7-4415-8993-3ca95106ac7e` (version 6.2). All five fog-bell waybills use the sled model by default while the glass opener is unchanged. The earlier depth release remains `SUB-7379` / release `ac4e606a-4a62-499d-9aa7-f16cb58509a5` (version 6); the feedback build is preserved in `safe-feedback2/` and the depth build/sources in `depth-prototype/` as rollback references. Local builds keep a `?sled=0` flag to compare the previous flag-off bell behavior. Post-publication browser verification confirmed `BELL-04` shows the sled **Swell tide** copy through the public OpenGame iframe and the default page still opens the glass crossing (see the Dec 17 section below).

**Git repository:** https://github.com/udirobert/counterweight-ferry. Enable the committed secret-scanning hook in a fresh clone with `git config core.hooksPath .githooks`; the pre-commit hook blocks staged secrets and credential files, and `.gitignore` excludes dependencies, local tooling state, backups, root evidence captures and scratch media.

**Netlify mirror:** deleted. The old `wick-sound-ferry.netlify.app` links now 404 and must not be used. Netlify measurement notes below are historical unless reactivated for a non-OpenGame mirror.

**Nilo edition (account required):** https://play.nilo.io/play/bfeOowt7A90OfEindp3d. Still the original one-crossing release; the second crossing has not been synced there. Published with cloning off; not a jam submission. The first outside tester saw either a broken forwarded link or a Google/Discord login and never reached the game.

A porter needs to get a crate of lighthouse glass ashore. Every step toward the dock lowers that end of the ferry. Switch to the deckhand with the brass ballast pack and walk the other way. You win when the two white stripes on the ramp and dock meet and the glass slides across. One person controls both crew; no matchmaking or partner required.

## OpenGame release and second tester pass - Dec 5

The game is published on OpenGame at https://opengame.io/g/8jnj59y6cb. The first live verification completed the glass crossing in five moves, entered `BELL-01`, and confirmed the waybill, controls and Meshy bell in the public iframe. `SUB-7379` was the depth release that followed this pass; it is now superseded by live release `SUB-17728` (see above). `SUB-7139` is the prior release/rollback reference.

Second-pass tester findings and the response that is now included in the live depth release:

| Finding | Local response |
| --- | --- |
| Crew roles were only discoverable through a hint | Persistent ticket rule now names the crew (`Mara moves the load · Bram trims the ferry` in the depth prototype; the safe build uses the explicit role wording); the opening bell copy now also says the post boat needs the bell in fog |
| `Cleat caught` read as failure or as the secret goal | Status is now `Brake holding`; cues and hints say the cleat is only a brake, not the hanger |
| Refused inputs could be silent | Buttons use `aria-disabled` rather than native disabling, so pressing one can still produce the refusal cue; rail-end feedback was browser-verified |
| `BELL-01` had a dead-air trim loop | Repeated deckhand-only oscillation now surfaces role guidance instead of repeating the objective |
| 23 moves against par 5 still counted as clean | Clean now requires zero catches **and** at/under par; over-par zero-catch crossings say `No catches` |
| The fog bell's purpose was opaque before delivery | Opening copy names the empty frame and the post boat's need in fog |
| Players missed sound or lost it on reload | The invitation pulses, sound intent is stored, explicit silence remains sticky, and stored sound resumes only after a real gesture |
| Host iframe recreation reset progress | Session-scoped snapshots restore challenge, positions, active crew, moves and catches after a reload; no persistent profile is stored |
| A false WebGL2 warning stayed in the accessibility tree | Successful renderer boot clears the canvas fallback text |
| Small-viewport embedding was uncertain | Direct 390x844 play was verified locally; OpenGame's small viewport uses theater chrome with Play now in emulation. A real phone test remains outstanding |

Verification for that safe-fix layer before depth work: 163/163 headless checks, `opengame check . --build` with no blockers in 12 files, direct local browser checks at desktop and 390x844, brake-copy and blocked-input browser checks, and reload checks for sound/progress. Evidence captures: [opening ticket](standalone/evidence/feedback2-opening.png), [390px layout](standalone/evidence/feedback2-mobile.png) and [brake state](standalone/evidence/feedback2-brake.png).

### Depth prototype - Dec 5 evening

The next tester concern was that the game had become understandable but predictable: later waybills changed numbers more than decisions. The current local prototype attacks that structurally rather than adding lore volume:

- `BELL-03` is now **Rope sling**. Crew movement rings a light pendulum model in the load; quick weight transfers make the plumb swing, while waiting damps it. The cargo visibly rolls with the sling, the status/cue say `Sling swinging`, and rushing can carry the plumb into the brake. A patient six-move clean route is verified.
- `BELL-04` is now **Swell tide**. A deterministic 7.2-second harbor swell is added to the plumb. It is slow enough to read rather than a random twitch hazard. Browser verification reached the ramp in five moves, received `The trim is sound; the swell is carrying the plumb. Wait for slack water.`, waited, and then delivered clean at par.
- The crew now have minimal identities: **Mara** is the porter and **Bram** is the deckhand. Their names appear in the persistent rule, in-world tags and short barks; the HUD still keeps their role labels for clarity.
- Each bell receipt now returns one restrained mystery/world beat rather than repeating the same payoff: lantern flashes, chalked tide lines, blue wool in the rope, a light in the fog, and finally a second bell beyond the point.
- A persistent seeded random-input audit is now part of the headless suite. Random play may occasionally finish early bells, but only far over par; on the final sled it usually spills. This is a guard against “mashing is about as good as intent.”

Verification for the depth prototype: **167/167 headless checks**, `opengame check . --build` with no blockers in 12 files, and browser checks of the rope-sling cue, swell slack-water cue, clean `BELL-04` delivery and mystery receipt. Evidence captures: [rope sling](standalone/evidence/depth-sling.png), [swell opening](standalone/evidence/depth-swell-opening.png) and [swell delivery](standalone/evidence/depth-swell-delivery.png).

Deployment result: the depth prototype was published as `SUB-7379` on Dec 6 after OpenGame's rolling quota cleared. Live verification used the public iframe: `?join=BELL04` opened the correct swell waybill and completed `5 moves · par 5 · Clean crossing` with the fog-light mystery receipt; `?join=BELL03` opened the correct rope-sling waybill and one push produced the sling-timing cue. Evidence: [live rope sling](standalone/evidence/live-depth-bell03-sling.png) and [live swell delivery](standalone/evidence/live-depth-bell04-delivery.png). The earlier feedback build remains preserved in `safe-feedback2/` as the rollback/fallback, and the exact depth build/sources are preserved in `depth-prototype/`.

## Narrative research and next depth increment - Dec 6

Research conclusion: story and character work are strongest at making a good game **memorable, meaningful and emotionally attachable**; they are not a substitute for a strong core loop. The useful distinction in the literature is that mechanics tend to drive enjoyment while story, relationships and moral/emotional consequence drive appreciation — the thing players usually mean when they say they *love* a game. Character attachment can be built through competence, consistency, vulnerability and care; it does not require long dialogue. Bolted-on story does not reliably improve retention, especially in casual games. For Ferry, the correct form is therefore sparse narrative embedded in play: purpose, behavioral character, world response and a small causal mystery — not cutscenes or lore volume.

Useful evidence behind that conclusion:

- A controlled high/low-narrative game experiment found higher enjoyment in the high-narrative condition, mediated by narrative transportation; absorption mattered more than text volume.
- Player-recollection studies separate “fun” games, usually described through mechanics, from “meaningful” games, usually described through characters, relationships, story and moral/emotional consequence.
- Character-attachment research shows players attach in several ways: admiring competence, wanting to emulate a character, enjoying a rival, feeling sympathy, or caring for a character's wellbeing.
- Self-determination theory frames the integration test: narrative should support autonomy, competence and relatedness rather than interrupt control or bury the rules.
- Bain's 2025 survey still puts gameplay first, but more than 30% of players rank liked characters, an immersive world or a compelling storyline among their top five reasons for choosing a game.
- A 2025 mobile-story telemetry study found story consumption alone did not correlate with better retention or monetization; narrative has to work with the core mechanics.

Depth design rule adopted here: each new system must change a decision, state what it interacts with, and explain how the player learns it before implementation. The next local increment is therefore not “more waybills.” It is a faster escalation of interacting physical constraints:

| Prototype primitive | Decision it creates | Interacts with | Scene teaching |
| --- | --- | --- | --- |
| Ratcheted sled | “Am I prepared enough to commit to a push I cannot undo?” | brake, trim order, spill risk | visible ratchet teeth on the sled; blocked back-step names the ratchet |
| Rope-sling momentum | “Do I wait, or use the swing?” | brake, swell, ratchet, final delivery window | swinging load, `Sling swinging` status and explicit timing cue |
| Harbor swell | “Do I commit now or wait for slack water?” | sling, brake, final alignment | slow readable plumb movement and slack-water cue |
| Unlashed sled | “Is preservation worth more than speed?” | all of the above | no cleat visible; spill/recovery instead of a catch |

Earlier local escalation prototype (superseded by the sled third-body port; not separately deployed): `bell-01` still teaches the brake cleanly; `bell-02` now introduces a live sling alongside counterweight-first reading; `bell-03` is **Ratchet sling**, combining momentum with visible one-way ratchet teeth so backward correction is no longer free; `bell-04` combines swell with a live sling; `bell-05` is now a five-move synthesis with no cleat, a live sling, moving water and spill consequence. The ratchet has a browser-verified refusal cue: `The ratchet holds the sled. It will not roll back.` The historical candidate is preserved in `depth-ratchet-prototype/` as an explicit rollback copy.

Verification for this increment: **170/170 headless checks pass**, build succeeds at 777,494 bytes, and `opengame check . --build` reports no blockers in 12 files. Browser verification confirmed the ratchet refusal cue and the final unlashed-sled spill/recovery card. Evidence: [ratchet refusal](standalone/evidence/ratchet-browser.png) and [bell-05 spill](standalone/evidence/bell05-spill-browser.png). The seeded random-input audit still loses badly to intentional play, though it also shows the brake can rescue some purposeless play on `bell-03`; treat this as a prototype needing human play before deployment, not as a finished difficulty verdict. Brake physics update: the cleat now physically arrests most sling momentum when it catches, so spending a catch can be a deliberate stabilization tactic; `bell-04` also finishes slightly high statically, making favorable water/sling timing part of the solution rather than merely a hazard.

## Captivating physics-puzzle research - Dec 6

Research synthesis: captivating puzzles create a loop of understanding, hypothesis, experiment, surprising-but-legible feedback and revised understanding. The strongest relevant lessons are:

- Simple rules matter only when their interactions keep unfolding; complexity alone is not depth.
- Physics puzzles stay interesting when foreknowledge does not collapse them into a fixed sequence. *World of Goo* is the key reference: returning players remember the goal but still improvise because the structure keeps moving.
- The productive uncertainty band is deterministic but beyond exact human prediction: readable enough to plan, sensitive enough that judgment matters.
- Flow peaks at optimal difficulty, not maximum difficulty. The goal is faster arrival at judgment, not harsher punishment.
- Failure works when it communicates what the player misread. Player disengagement is the real failure.
- Good progression alternates complications with new capabilities. A ratchet is only a complication unless it also enables a tactic.
- The player should be able to say “I am doing this because…”, not merely “the cue told me.”

Design consequence for Ferry: the brake must become a real physical tool, not merely a penalty state. Momentum must sometimes be useful, not only something to avoid. The longer-term structural candidate remains separating sled position from Mara's station, but the first tractable prototype step is to give the existing brake a meaningful physical tradeoff: intentionally using it can arrest sling momentum at the cost of a catch, while expert clean play preserves momentum and stays out of the brake.

## Structural leap plan: the bell as a third body - Dec 6 (design, not built)

Today Mara *is* the load: the bell sits wherever she stands, so the puzzle reduces to two counters on a number line. The planned leap makes the bell/sled a **third body nobody controls directly**. It is also the heaviest weight aboard, so it creates a ball-on-beam feedback loop: the sled rolls, the deck tilts toward it, the tilt accelerates the sled. Controls stay `A/D` step and `Q` switch.

Minimal model:

| Body | Behavior |
|---|---|
| Mara | Steps stations; behind the sled she **pushes**, in front she **braces**, apart it runs **free** |
| Sled + bell | Own position and velocity; rolls with tilt, keeps momentum, decays on friction |
| Bram | Trims the deck, which now steers the sled indirectly |
| Deck tilt | Mara + Bram + the sled's own weight + swell |
| Brake / chocks | Stop the sled dead; cost all its momentum |

Target moments: **let her run** (release, tilt, catch on the ramp plate in two moves instead of six); **the leash** (on a shoreward slope Mara must brace in front and walk backwards); **ride the swell** (release as the swell lifts the seaward side); **the catch** (Bram counterweights at the last instant for a soft stop); **ratchet teeth as resting points** (a rolling sled settles into the next tooth, so irreversibility also gives checkpoints); **brake as resource** (a catch rescues a runaway but kills momentum on a slope).

Feedback: the bell reports its own speed. It hums as it rolls, rising in pitch with speed, rings once on a soft landing, and clangs on a hard one. Rope taut/slack, Mara's lean and short state barks (`She's running!`, `Got her.`) carry the rest. No projected landing line after the first teaching crossing; imperfect estimation is the toy.

Routes per waybill: **walk it** (safe, many moves), **let it run** (few moves, timing risk), **brake-hop** (clean moves, spends catches), **ride the tide** (fastest, most skill). Optional keeper's marks: *Soft landing*, *Hands off* (no contact for the last three stations), *One push*.

Progression sketch: 1 *Walk it* (flat; push/brace) → 2 *She rolls* (first slope; release/recapture) → 3 *Let her run* (release-and-catch is clearly best) → 4 *Swell tide* (riding the swell is the fast route) → 5 *Read the plumb* (no cleat; a hard landing or overshoot puts the bell in the shallows). Glass stays the calm opener.

Working decisions (recommended, pending sign-off): continuous real-time physics with heavy damping and high friction, since only that makes release timing and swell-riding real; deliberate chocks/teeth on the track rather than only an automatic over-band catch. The sled must be heavy and slow, not twitchy, for phones and puzzle players.

Greybox plan:

1. Behind a flag in `nilo/entities/Game.ts`, add `sledX`/`sledV`, contact state from Mara's station relative to the sled, sled weight in the tilt sum, tilt-driven acceleration, friction, chock stops and delivery when the sled rests on the ramp plate with the ferry aligned.
2. Build only waybill 3, *Let her run*, plus the bell hum/ring/clang audio.
3. Extend `standalone/test-crossings.cjs`: scripted *walk it* and *let it run* routes both deliver; a deliberate catch rescues a runaway; random input still loses clearly; arrival speed grades soft vs hard landing.
4. Human test with one question: *"Tell me what you did on that crossing."* Success means players describe releasing, catching or riding, not alternating keys.
5. Only then port the other waybills.

Risks: twitchiness, solvability (continuous routes must be proven by the harness, not by hand), readability (the plumb and safe band stay primary), and scope (this rewrites the balance core, so it stays flagged until proven).

## Sled third-body port and consequence layer build 1 - Dec 17 (live as `SUB-17728`)

All five bell waybills are now live on the sled third-body model as `SUB-17728` /
release `eb1ea362-54e7-4415-8993-3ca95106ac7e` (version 6.2); the glass crossing
is unchanged. Local builds can pass `?sled=0` to compare the previous flag-off
bell behavior. `bell-01` **Walk it** (par 6, walk/push, stern-rail crack on an early release),
`bell-02` **She rolls** (par 4, trim-push-release-pretrim, all three keeper's
marks), `bell-03` **Let her run** (par 3, release and pretrim before the lip),
`bell-04` **Swell tide** (par 3, ride the swell and trim near the crest) and
`bell-05` **Read the plumb** (par 3, no cleat, spill if untrimmed). Consequence
layer build 1 is in: rolling arrivals above 1.55 station/s or misaligned onto the
plate crack the bell, as does a stern-rail slam; cracks show on the carried and
hung casting with chips, clang, deck jolt and crew flinch; a third crack splits
the bell and recovery restarts the waybill; keeper's marks (*Soft landing*,
*Hands off*, *One push*) ride on the receipt; rolling hum and soft ring/hard clang
use the existing audio path.

Verification before publication: 229/229 headless checks pass; 40/40 Playwright
browser checks pass in a Daytona sandbox (desktop 1280x720 and 390x844 mobile)
covering flag-off glass opening/delivery, all five sled waybills, all three
keeper's marks, two-crack arrival, spill/recovery, split/recovery, creator
capture, sound toggle and all eight audio assets, plus a focused check that a
plain `#bell-01` opens **Walk it** and `?sled=0` keeps the old waybill; the
production build and `opengame check . --build` are clean (12 files,
`treeSha256 f51fdbd2...`). A first deploy (`SUB-17715`, version 6.1) kept sled
behind `?sled=1`, but live inspection showed OpenGame loads the game frame at
`.../index.html` without query parameters; 6.2 therefore enables sled physics
by default and keeps `?sled=0` for local comparison. Live public iframe checks
on 6.2 showed `?join=BELL04` opening `WICK SOUND · BELL-04 · 5/6` with the
**Swell tide** sled brief, and the default page still opening **Get the glass
ashore**. Evidence: [BELL-02 delivery and marks](standalone/evidence/sled-bell-02-delivered.png),
[BELL-05 two cracks](standalone/evidence/sled-bell-05-two-cracks.png),
[BELL-05 spill](standalone/evidence/sled-bell-05-spill.png),
[BELL-01 split](standalone/evidence/sled-bell-01-split.png),
[390x844 mobile](standalone/evidence/sled-mobile-bell-01-delivered.png) and
[live BELL-04](standalone/evidence/live-sled-bell04-opening.png).
Real-phone playtesting and human audio listening remain outstanding. Build 2
(rope strands, delivery commit, salvage, buoys, channel run/finale, voyage
persistence) remains.

## Consequence layer and build decision - Dec 6 (in progress)

Owner decision: the bell's tone alone is too subtle a consequence. Go ambitious and build the third-body model and the consequence layer now, across all five bell waybills, not as a single-waybill greybox. Rollback copy of the pre-leap candidate: `brake-physics-candidate/`.

Contact rule (refines the plan above): **Mara can push and hold, never pull.** Stepping toward shore into the sled pushes it and takes the handle. Stepping seaward lets go. A sled rolling back into her is braced at her station. The ratchet now belongs to the sled: teeth along the rail stop it from rolling back past a tooth it has crossed. The brake still engages when the plumb leaves the band, and now clamps the sled dead.

Consequences, from immediate to voyage-long:

1. **Cracks, visible and physical.** Hard landings, slamming the ramp lip when misaligned, and slamming the stern rail crack the bell: a dark fracture line on the casting, chips, a clang, a deck jolt and a crew flinch. Cracks stay on the hung bell. A third crack in one crossing **splits the bell**, and that waybill must be carried again.
2. **Brake rope strands across the voyage.** Three strands. Each catch frays one; a clean crossing lets Bram splice one back. At zero, the cleat is gone and spill rules apply until a clean delivery. Strands are visible on the cleat and named on the ticket.
3. **Delivery commits.** `R` stays free mid-crossing. Once delivered, the receipt offers *Hang her* or *Carry her again*, and carrying again costs one strand. Trading brake safety for a better bell is a deliberate decision.
4. **Salvage instead of restart.** A spill puts the bell in the shallows and starts a short salvage: Bram hauls, and on swell waybills hauling with the rising water gains while hauling against it slips. The bell comes back aboard at the stern with one more crack, and the moves count.
5. **The channel run.** Each delivered bell is hung on a channel buoy that appears in the harbor, with cracked bells showing a weak, flickering lamp. After the fifth bell the post boat runs the channel in fog: sound bells hold its course, cracked bells ring false and push it toward the rocks. Voyage total: 0-2 cracks *Safe passage* (the keeper comes home); 3-5 *Scraped through*; 6+ *Aground* (the keeper's light stays out in the fog). The mystery resolves in every outcome, but what you see depends on your cracks.

Clean crossing now means zero catches, zero cracks and at/under par. Keeper's marks: *Soft landing*, *Hands off*, *One push*. Direct join links start a fresh voyage: three strands, and unplayed bells count as sound.

Build order: (1) sled physics, five ported waybills, cracks, marks, HUD, audio and route-proof tests; (2) rope strands, commit, salvage, buoys, finale, voyage persistence.

## Social-distribution research - Dec 4

Research used Monid's TikTok integration and the signed-in Oriane account. Four Monid searches cost US$0.00124 in total. No creator was contacted, nothing was posted and no game change was made during the research. Oriane samples were small and their aggregate engagement figures were distorted by sponsored posts, listicles and established platforms; treat them as directional evidence, not benchmarks.

Useful evidence:

- "Free browser game" is a conversion benefit, not the scroll-stopping premise. Large generic browser-game posts depended on recognisable games, a platform or sponsorship.
- The repeatable puzzle format is a creator thinking aloud over legible gameplay: compact facecam, game filling most of the vertical frame, visible mistakes and recovery. PapaPupp's indie-puzzle clips repeatedly used this shape, with Oriane examples around 21K-125K views.
- Ferry's social hook is the physical predicament, not the water or wildlife: a heavy bell, a tipping ferry, brass limits and a person acting as counterweight.
- One fixed crossing supports one clip, not a series. The Trainwreck Labs interview argues that creators benefit from games they can cover repeatedly; a one-off creator bump need not produce returning players.
- The measurement funnel matters more than raw views: video view -> arrival -> first input -> delivery -> retry or share.

Implementation basis agreed with the owner:

1. Add a vertical creator/capture composition with room for facecam, larger gameplay and no dense player HUD.
2. Add five hand-authored bell waybills before considering a daily generator. Variations should test when to move the counterweight, not merely change arithmetic.
3. Make the result a challenge receipt with moves, catches and clean/caught status that can be copied with its deep link.
4. Add privacy-respecting first-party measurement using a creator code and an ephemeral per-page session, without cookies or fingerprinting.
5. Test exact-fit creators only after the game can support several short posts. Do not lead outreach with mass-market horror/general creators.

## Historical social gameplay release - Dec 4 (Netlify mirror, superseded)

Implemented from the distribution research above and verified with 116/116 headless checks before deployment:

- **Five hand-authored bell waybills.** `bell-01` is the original first hang. `bell-02` starts one push out of trim so the correct first move is the counterweight. `bell-03` narrows the brass safe band. `bell-04` makes ballast stronger than the load. `bell-05` starts the crew out of trim on an unlashed sled: it has no cleat, so passing a notch spills the bell into the shallows and offers a same-waybill recovery. Every waybill has a clean solution at par; the first four have tested wrong-order catches, and the final waybill has a tested spill and recovery.
- **Authored starts and dynamic limits.** Starting crew positions and tilt are visible immediately. Brass safe ticks move to the active waybill's angular width rather than falsely staying at ±6 degrees.
- **Creator capture mode.** `?capture=creator#bell-02` hides the dense player HUD, keeps keyboard play, uses a tighter lower composition with a quiet facecam band and shows one large caption. A local [540x960 inspection capture](evidence/creator-bell02-portrait.png) confirmed the composition; it was not a creator recording test.
- **Shareable result.** Delivery offers Copy result. The copied text names the waybill, moves and catches/clean state, plus a clean deep link preserving only the creator code. The result card layout now fits manifest, replay and copy actions.
- **Measurement.** The page emits only arrival, first input, delivery, spill and share-copy events. Events carry a sanitised creator code, challenge, mode, outcome numbers and a random per-page session. No cookies, persistent visitor id, fingerprint, free text or stored user agent. `standalone/netlify/functions/ferry-events.mjs` stores events in Netlify Blobs and exposes aggregate counts only. One arrival event was already visible in the live aggregate after deployment; treat it as deployment/early traffic, not evidence of player completion.

The Nilo edition remains the older one-crossing release. Real creator footage, actual clipboard behaviour in several browsers, phone composition and real player completion rates are still unverified.

## Historical first completed external run - Dec 4 (Netlify mirror)

For the subsequent report that players mistook the fog bell for the tower, see [harbor art, visual teaching and sound notes](HARBOR-NOTES.md), including the Codrops sources and render evidence.

On tested deploy `6b1200c8b0ae555b1fd1da2d`, the tester read the Netlify build through HUD text, DOM state and behavior, not the 3D art. They understood the goal before moving. After three porter steps the status and cue both said "Too low". A fourth push revealed Switch crew. As the deckhand they pressed right three times; the line about the ballast rail read as dialogue, not a limit. Two left steps delivered the parcel. They described a solved run as roughly 20 seconds **once you know the moves**; this was not a timed first completion.

Keep the opening objective, early-action emphasis, keyboard/pad parity and recoverable first crossing. Fix controls at the ends of the rails, not directions for entire roles: either worker can walk back. The tester also reported the Netlify badge over Retry at 390px width, a disappearing receipt and a bare link preview. This is evidence about the HUD and host, not a verdict on camera composition, sound or the 3D performance.

**Shipped with the second crossing:** Rail-end buttons disable, settled misses name the legal next action, Hint explains the weight shift, and the keyboard legend is visible from the start. Delivery keeps the receipt and shows a five-move par. The standalone build adds a polite live region, link metadata and narrow-screen clearance for the reported hosting badge. Thirty-five headless checks passed. These checks do not verify real screen-reader announcements, platform link previews, or badge placement on a phone. The published Nilo edition has not been synced with the local source edits.

**Second crossing, now live:** The heavier fog bell rides on a sled. Passing either brass notch engages its cleat: forward pushes are blocked, but the crew can rebalance without a restart. The receipt records moves and catches separately; six moves can be clean or caught. The quay bell appears when the delivery lands. The original glass run stays forgiving. No external feedback yet on the bell crossing, actual screen-reader output, or the phone layout in this release. Ask after a blind run: What did you change between the two deliveries, and why?

## Why this game on Nilo?

On Dec 3, 2026, the signed-in [Explore](https://play.nilo.io/) **Featured Games** cards displayed the following labeled counters. These are a snapshot, not a leaderboard; a play isn't a unique or returning player and featuring changes exposure.

| Featured world | Plays | Favorites | Clones |
| --- | ---: | ---: | ---: |
| Space Brawl Guys | 731 | 15 | 9 |
| Rocket Circuit | 546 | 13 | 12 |
| TOWTAL MAYHEM | 454 | 12 | 6 |
| Snail Battle Racers | 371 | 14 | 54 |
| Sumo Snowdown | 235 | 3 | 2 |
| Orbit Lifeline | 91 | 2 | 0 |

- **Design for a spectator's first glance.** The jam page showcases Rocket Circuit and Sumo Snowdown. Nilo's own [creator examples](https://nilo.io/resources/best-ai-game-makers) explain snow sumo in terms of one surface, a shove, and an edge. Our equivalent is a fixed dock against a deck that tips. Not a race, clone, or meter-filling game.
- **Pay attention to what the numbers don't establish.** Snail Battle Racers had more clones than Space Brawl Guys despite fewer plays. Clone interest and reach are different; neither measures fun or proves that racing is the winning genre. The [jam rubric](https://nilo.io/jam) judges gameplay, creativity, theme interpretation and polish, not popularity. Start with a distinct physical consequence, not a feature count.
- **Make both roles necessary rather than just labeling the world co-op.** A porter at +3 with the deckhand at 0 produces a 12-degree heel; at +3 and -2 the target is level. The first is a recoverable miss, the second delivers. Color plus silhouettes distinguish roles. The active ring changes on swap; the dock doesn't rotate with the ferry.
- **Keep the next decision honest.** The five station changes are enough for a first solved crossing, not a campaign. Watch a fresh player at the first low ramp: do they choose the opposite worker without help? If they can explain why but never want to retry, improve the puzzle or add a different load, not a prettier harbor. The creator's first-run report now identifies a problem before that decision: it was unclear how to start or what to do. See the [research and proposed first crossing](FIRST-CROSSING.md).

## Editor and budget

**Shore-camera revision, Dec 3.** The private game now uses a level shore view in Play; switching crews does not change it. In the first run the porter plants a boot and reaches for the handle beside a painted footprint. On the first settled miss, if the player has not already switched, the porter looks back and the deckhand taps the brass pack. Movement and switching interrupt the gestures. Retry skips them. The editor retains its free camera. A reload confirmed the saved source, Private and No problems. State/geometry checks passed, including the five-move delivery; no Nilo play session, touch test or external capture was run. Next: a silent clip from the owner or an authorized tester, starting at the link and continuing through Play, one step and a crew switch. It distinguishes editor navigation from gameplay camera drift. The sight glass and animated demo remain deferred.

**Wick Sound craft pass, Dec 3.** On the signed-in owner link, an edit-mode boarding ticket now points to Nilo's Play button; confirmed visually on a fresh visit. The crossing has a brass plumb line, rail-end responses from the worker who actually moved, and a waiting post boat. When the glass lands, the keeper raises an arm; the boat answers with a pennant and a short horn and comes alongside. Retry is available throughout. No change to the five-move solution, no generated assets, and nothing published. Reloaded editor: Private, Saved, No problems; all three source files read back. Lightweight state checks passed, not a live gameplay, listening, or touch test. For a fresh player, ask after the run: *What changed out on the water when you got the glass ashore?* Don't tell them to watch for the boat beforehand.

**Private onboarding revision, Dec 3.** [Open the owner preview](https://play.nilo.io/world/bfeOowt7A90OfEindp3d) while signed in; press **Play** at the top of the Nilo editor. The private owner route was observed opening in edit mode, not directly in play. The playable revision includes the keeper's first request, labeled crew, clickable Step/Switch/Hint/Retry controls, a state-aware dock nudge, and the glass-to-light payoff. Updated by direct source edits, not a second AI build. After a fresh reload Nilo showed `Private`, `Saved`, and `No problems`; the [game](nilo/entities/Game.ts), [HUD](nilo/shared/FerryHud.ts) and [harbor](nilo/shared/FerryHarbor.ts) here mirror that saved source. A stubbed logic check passed 32 assertions; this is not a visual, touch, or human playtest.

**Historical private tester handoff (superseded by the public link above):** In the editor, **Playtest options > Start shared playtest** is described as a session collaborators can join. No session was started, nobody was invited, and no non-editor join was verified. Arrange access for one tester at a time and verify the private join path before sharing it more widely. Blind invite: *Open this and play until you'd normally stop.* Only add the host's Play instruction if they land in the editor. Record entry/access friction separately from the first deliberate move, reaction at the ramp, use of Hint, and voluntary replay. Afterward ask what they were trying to do and what they expected when moving the other worker. Three fresh-player observations are still outstanding.

**First build, Dec 3:** The editor displayed `Counterweight Ferry, Publishing: Private, edit mode` and `Saved`. Nilo's completed run reports that it verified a porter-only low miss, a five-move successful delivery, and `R` restoring the starting state. The scene browser listed zero placed entities outside its built-ins/spawnables; that view does not independently establish what is drawn in play. I did not start a local play session. Touch controls, the on-screen Retry button, audio, and readability to a first-time player remain unverified.

One build prompt was sent. After it finished, the refreshed account page still displayed **100% session meter, 105 Bonus Bits, auto-top-up disabled**. No decrease was visible in the bonus balance; meter rounding, recharge and reporting lag mean this is not evidence of zero computational cost. No second generation, purchase or publish action.

- [Owner editor](https://play.nilo.io/world/bfeOowt7A90OfEindp3d) - not the tester link. The [jam](https://nilo.io/jam) requires a separate Discord submission; none was made.
- Before building, the account showed Starter, a 100% session meter, 105 Bonus Bits and auto-top-up disabled. [Bits are variable](https://help.nilo.io/articles/7940229-how-are-bits-calculated); a single prompt is **not** a fixed number of Bits. No top-ups or subscriptions.
- [Primitives, lights and user uploads](https://nilo.io/faq) avoid paid asset generation. One world-agent request for the playable loop; [exact text](first-build.txt). No follow-up art or audio generation. In a greybox, align the deck's right edge and the dock at *neutral* before judging balance. Check camera, clamp inputs, and reset in [direct JavaScript edits](https://help.nilo.io/articles/4933157-code-editor) before paying for another agent pass.
- Nilo supports a [world design document](https://help.nilo.io/en/articles/2037054-nilo-ai), scene hierarchy and [manual versions](https://help.nilo.io/articles/0009764-how-to-save-and-load-a-game). The [published thumbnail](https://help.nilo.io/articles/6758316-how-to-publish-your-game) uses the displayed view: frame the parcel, both workers and the gap, not an empty ocean. Leave publishing for after an external first run.
- Don't assume Chroma cross-entry. Nilo's [game-maker guide](https://nilo.io/ai-game-maker) says shared games require a free account, while its [social discovery article](https://nilo.io/articles/ai-game-creation-social-discovery) describes no-account play. Verify the published link anonymously before using it as a judge URL.
