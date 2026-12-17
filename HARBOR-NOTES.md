# What moves at Wick Sound

**Playtester question:** "Is the fog bell the tower?" Knowing the dictionary definition is not the test. Before taking a step, a player should be able to point to the cargo, point to a different place where it belongs, and say who needs to hear it. The lantern is for seeing the quay; the brass bell is for finding it when you cannot see the lantern.

## Three references, three decisions

On Dec 4 I inspected the water cards on [Codrops page one](https://tympanus.net/codrops/hub/all/) and [page two](https://tympanus.net/codrops/hub/all/page/2/), their cover images for Koi Pond and Ultra Water, and the linked repositories. The stills illustrate composition; they are not evidence about animation speed or frame rate on a player's phone.

| Source | What matters here | What to leave out |
| --- | --- | --- |
| Himanshu Sangshetti's [Koi Pond / water.ts](https://github.com/Himanshu-Sangshetti/koipond/blob/main/src/water.ts) | Wind ripples are separate from wakes, taps and drops. A ring can tell you *something was just here*, even after it vanishes. | A continuous fish simulation, refracted floor and interactive pointer ripples would compete with the crew controls. |
| Ian Cadle's [Ultra Water / OceanSurface.js](https://github.com/Humpalumps/Ultra-Water/blob/master/src/water/OceanSurface.js) | White water depends on where a wave meets an obstacle. Give the player a stationary reference: the water can move around a piling without moving the piling. | FFT, travel-time textures and a reflection pass are unnecessary for a sheltered ferry seen from one angle. |
| [Tidewater / ShoreWaves.js](https://github.com/dgreenheck/tidewater/blob/main/src/ocean/ShoreWaves.js) | A crest varies along its length; a short patch should appear, break up, then disappear rather than stripe the whole sea. | No beach breakers, spray or first-person swimming. A quiet stretch of water makes one surfacing fin easier to notice. |

All three repos report MIT for their code. These are design references, not dependencies: no shader snippets, textures, audio, footage or other demo assets are incorporated. The cards themselves are not bundled.

## Build evidence

[Desktop opening](evidence/harbor-bell-desktop.webp) and [390px portrait opening](evidence/harbor-bell-portrait.webp): stills from the bell deep link in macOS WebKit, with the render loop replaced by a single frame in a private inspection copy. The world label sits over the brass load rather than the lighthouse. The illustrated ticket, crew controls and sound switch are visible at both sizes. These captures predate a mute-race fix that did not change the scene, HUD or styles. They do not test touch, the Netlify-injected badge, frame pacing or the sound mix.

The rebuilt standalone release passed 97 headless checks, including a late audio-resume completion after muting, restored tabs, both deliveries, catch recovery and the wake's origin. No real-device listening session or new human run has been recorded.

## How to ask for the next run

Start a returning player on the fog-bell crossing without explaining the name. Afterward ask, **"What did you bring ashore, where did it go, and what was it for?"** That's a stronger test than "did the instructions help?" For the atmosphere ask, **"What did you notice while you were deciding what to do?"** Don't mention the gull or fin first. If a player waits for the wildlife because they think it unlocks a move, the staging has taught the wrong rule.
