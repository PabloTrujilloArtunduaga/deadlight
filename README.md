# DEADLIGHT — Zombie Survival

Top-down zombie survival game in plain JavaScript, HTML, and CSS. No build
step, no dependencies, no framework. Survive escalating waves in ruined
Sector 4, scavenge the ruins, and escape by boat from the south dock before
dawn.

```text
index.html   markup: canvas, HUD, menus (start / pause / end / note modal)
style.css    layout, HUD, overlays, panels
game.js      entire game: state, input, map, AI, combat, audio, rendering (~4,630 lines)
Sprites/     Niko sprite frames + portrait
zombies/     zombie sprite sheets (plus source frames, atlas.json, demo page)
```

## Run

Open `index.html` in a browser, or serve the folder (recommended — sprite
sheets load over HTTP):

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Syntax-check after editing code:

```bash
node --check game.js
```

## Controls

| Input | Action |
| --- | --- |
| `WASD` / arrow keys | Move |
| `Shift` | Sprint (drains stamina; exhaustion blocks sprint until stamina recovers) |
| Mouse | Aim (player faces cursor) |
| Left click | Shoot (hold for automatic weapons) |
| `1`–`6` / mouse wheel | Switch weapon |
| `R` | Reload |
| `E` | Interact: open/close doors, use stairs, search containers, read notes, descend manholes/cavern entrances, fill fuel tank, close note modal |
| `V` | Attach carried boat part (also starts escape once boat is ready) |
| `C` | Craft ammo for current weapon — 3 scrap |
| `F` | Craft bandage (+25 HP) — 3 scrap |
| `P` | Pause / resume |
| `M` | Music on / off |
| `Enter` | Start / restart from menu or game-over screen |
| `Esc` / `Enter` | Close lore note modal |

## Story premise

Sector 4's grid collapsed in the "Deadlight" blackout. Pick a survivor:

- **Marcus Vance** — substation engineer who stayed behind to keep the
  emergency beacons alive. Drawn as a vector figure (`MV` badge).
- **Niko** — lost traveler from a dying world, drawn with the sprite frames
  in `Sprites/` (4 directions × 4 frames: `caminar_<dir>_<frame>.png`,
  Spanish direction names `abajo/arriba/derecha/izquierda`). HUD shows
  `Sprites/Niko_face.png` portrait badge.

Characters differ only in sprite/story text — same stats, weapons, and rules.

## Objective: escape by boat

1. **Repair tools** — one random spot among 6 (: Outpost Bunker, Signal
   Garage, Rusted Bungalow, Collapsed Duplex, Checkpoint Cabin, South
   Ranger Post).
2. **Fuel tank** — find the empty tank (one random spot among 6), then fill
   it at a **Sector-4 Gas Station** pump with `E`.
3. **Boat engine** — recover from the **East Freight Warehouse** (one random
   bay of 4).
4. **Attach & escape** — at the South Dock, press `V` per part. Each attach
   channels for **20 s**; moving away cancels progress. With all three
   parts attached, press `E`/`V` at the boat to escape (4 s sailing cutscene
   → win screen).

Escape part locations re-randomize every run. Glowing beacons mark them on
the ground and the minimap.

## Difficulty

Selected on the start screen; stored as `game.difficulty` and read through
the `DIFFICULTIES` table (`game.js` ~line 42). Multipliers scale every
zombie's HP, speed, damage, and ability cooldowns:

| Difficulty | AI level | HP × | Speed × | Damage × | Ability CD × | AI behaviour |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Easy | 1 | 0.85 | 0.88 | 0.80 | 1.45 | Direct pursuit + slight aimless wobble. No steering probes. |
| Medium | 2 | 1.00 | 1.00 | 1.00 | 1.00 | Smart steering around obstacles, stuck-recovery (flips flank side). |
| Hard | 3 | 1.20 | 1.12 | 1.20 | 0.72 | Everything in medium, plus: wider steering probes, open-field flanking (±0.36 rad) so the horde surrounds you, lead-targeting for runners/crawlers, faster windups/attacks. |

## Waves & spawning

- Run starts immediately at wave 1 (zombies trickle in from the world
  edges, far from spawn); each cleared wave gives a **6 s intermission**,
  then the next wave.
- Surface wave size: `min(56, 20 + (n − 1) × 4)` zombies, queued and trickled
  in from the world edges (≥480 px from the player, never inside a house).
  Further spawn pacing speeds up slightly each wave.
- Every wave also respawns side-zone hordes (replaced, not stacked):
  **train station** surface horde (`3 + min(5, n)`), **sewer** horde
  (`5 + min(6, n)`), and **cave** horde (`6 + min(6, n)`).
- Type weights shift with wave number: common fade out; runners/crawlers
  and spitters join at wave 2; tanks and soldiers at wave 3.
- Zombie stats scale per wave: HP × `(1 + (n−1) × 0.14)`, damage up to
  +65%, speed up to +45% (all × difficulty multipliers).
- Threat banner per wave: `MODERATE` → `RISING` → `HIGH` (wave 4+) →
  `EXTREME` (wave 6+).

### On wave clear

- Magazine of every owned weapon refilled; reserve topped up to at least
  its starting value.
- Collected *original* ammo/medkit pickups respawn at their spots.
- **50% chance** (player on surface) a special-weapon pickup
  (SMG / sniper / grenade) drops near you — duplicates give reserve ammo
  instead.

## Weapons

Defined in the `WEAPONS` table (`game.js` ~line 99). Player starts with
pistol, shotgun, rifle; each weapon keeps its own magazine + reserve.

| Weapon | Damage | Fire interval | Mag | Starting reserve | Auto | Special |
| --- | ---: | ---: | ---: | ---: | :---: | --- |
| Pistol | 24 | 0.25 s | 12 | 48 | — | — |
| Shotgun | 14 × 7 pellets | 0.80 s | 6 | 24 | — | wide spread |
| Rifle | 34 | 0.14 s | 20 | 60 | ✓ | — |
| SMG | 17 | 0.075 s | 30 | 90 | ✓ | special pickup |
| Sniper | 110 | 0.85 s | 6 | 18 | — | special; pierces through zombies |
| Grenade | 120 | 1.10 s | 4 | 8 | — | special; explosive splash (115 px) |

Reloads are timed per weapon (`1.0`–`1.6 s`); switching weapons cancels a
reload. Bullets collide with walls (floor-aware), closed doors, and
obstacles, and track already-hit zombies so piercing shots don't double-hit.

## Zombie types

Defined in `ZOMBIE_TYPES` (`game.js` ~line 160); animated from 64 px-cell
sprite sheets in `zombies/zombie_<name>_sheet.png` (idle / walk / attack /
hit / death rows, 4 directions).

| Type | HP | Speed | Damage | Score | Behaviour |
| --- | ---: | ---: | ---: | ---: | --- |
| Common | 60 | 72 | 12 | 15 | Baseline shambler. |
| Runner | 38 | 132 | 11 | 25 | Fast; winds up then lunges (2.55× speed burst). |
| Tank | 230 | 46 | 24 | 65 | Slow bruiser; ground-slam shockwave + knockback. Frontal hits (within ±1.15 rad of facing) reduced to 45% damage ("ricochet") — flank it. |
| Spitter | 54 | 74 | 10 | 40 | Keeps ~130–190 px distance (backs away closer); lobs acid projectiles that leave toxic pools (damage-over-time hazards). On death bursts into a larger acid pool. |
| Crawler | 46 | 108 | 10 | 35 | Fast and low; melee slows you (`LEG GRABBED! SLOWED`, 1.8 s at 0.58× speed). |
| Soldier | 155 | 62 | 16 | 55 | Armored: all incoming damage reduced to 60%. 55% chance to drop ammo (70%) or a medkit. |

All zombies: path to the player (door-targeting when you're inside a house,
stairs navigation between floors), attack doors blocking them, separate
from each other, and attack on contact with per-zombie cooldowns. Med/hard
AI adds obstacle-probe steering and stuck recovery; hard adds flanking.

## Player & survival rules

- **HP 100.** Death ends the run (game-over screen with run stats).
- **Stamina 100.** Sprinting drains 30/s; regenerates 18/s moving, 28/s
  standing still. Exhaustion at 0 (HUD flashes) blocks sprint and slows you
  until stamina passes 25.
- **Medkits heal 35 HP**, never a full heal, and are not consumed at full
  health. 11 medkit spots + 14 ammo spots on the surface; ammo crates give
  every owned weapon a `crateAmmo` top-up (not consumed while all reserves
  are full-to-max).
- **Scrap:** search containers (`E`) for 2–4 scrap (+20 score) plus a roll of
  ammo for a random owned weapon (45%) or +20 HP heal (27%). Spend scrap:
  `C` crafts `ceil(crateAmmo × 0.75)` reserve ammo for current weapon,
  `F` crafts a +25 HP bandage. Both cost 3 scrap.
- Score: kills (per-type score), +75 per escape part found, +150 per
  achievement, +250 for the secret encounter below.

## World map

Procedural/hand-placed canvas world (`buildMap()` ~line 1079), three zones
sharing one coordinate style but separate spaces:

- **Surface** — 4200×3000 px overrun district: cracked roads, railroad +
  train cars, overrun station, gas station, south dock/boat/water, wrecked
  cars/buses, barricades, burning barrels, flickering lamps, fog, ash,
  blood decals.
- **12 buildings** — station building + 11 houses/shacks (5 two-story:
  Collapsed Duplex, Substation House, Outskirts Clinic, Forester Lodge,
  South Ranger Post). Doors toggle with `E` (65 HP — zombies can breach
  them), roofs fade when you're inside, stairs switch floors, each floor
  has lootable containers and furniture decor.
- **Sewer** — 1800×1200 system below Sector 4 (3 manholes: Crossroads,
  Clinic, Station). Flooded canal, red/green emergency lights, 4 containers.
  Dark vignette lighting.
- **Dark Cavern** — 1760×1260 cave (2 entrances: east cliffs, SE mine
  shaft). Stalagmites, mine carts, glowing crystals, ritual altar, spores,
  5 containers. Very dark — flashlight-radius visibility only.

## Lore notes & achievements

- **12 survivor notes** (`LORE_NOTES`, ~line 193) scattered across surface,
  sewer, and cave. Read with `E`; modal pauses gameplay (`reading` mode).
  Counter in HUD (`NOTES 0/12`).
- **8 achievements** (`ACHIEVEMENTS`, ~line 27), toast + end-screen list:
  First Blood (25 kills), Deadlight Slayer (100 kills), Lore Hunter (6+
  notes), Into the Abyss (visit sewer *and* cave), Grease Monkey (attach a
  part), Wave Survivor (reach wave 5), Dawn Breaker (escape), and the
  secret **Eighth Page**.
- **Secret encounter:** "The Tall Man" (Slenderman-style figure) spawns near
  eerie spots (NW/SE woods, train station, sewer, cave). Looking at him
  (or getting close) triggers static/shake, vanishes him, and grants the
  Eighth Page achievement.

## HUD & minimap

- Top-left: portrait badge (Niko only), HP/stamina bars, wave, status
  (NEXT countdown / ACTIVE), difficulty tag (green/yellow/red), zombies
  remaining (by current zone), kills, scrap, notes, score.
- Location badge names houses/zones/landmarks as you enter them.
- Bottom-left: weapon slots (key number, ammo/reserve, red when empty).
- Bottom-right: minimap (surface/sewer/cave views, player arrow, zombies
  red, pickups/escape beacons) + craft-bar hint when scrap ≥ 3.
- Right side: escape-boat checklist with carried/attached state and the
  20 s attach progress bar.

## Audio (all procedural, Web Audio API)

- `sfx` object (~line 486): synthesized shots, explosions, door, reload,
  pickup, hurt, wave sting, slam, shriek/ricochet, slender sting — no audio
  files.
- `music` object (~line 537): dark ambient loop (detuned drones, sub pulse,
  kick/hat pattern, sparse minor-key melody with feedback delay). Starts on
  deploy, intensifies during active waves, ducks while paused, stops on
  death/escape/menu; `M` toggles mute.

## Code structure (`game.js`)

Everything lives in one `'use strict'` IIFE. Top-level sections, in order:

| Section | Lines (approx.) | Contents |
| --- | ---: | --- |
| Setup | 4–37 | Canvas/resize, `WORLD`, constants (`PLAYER_MAX_HP 100`, `MEDKIT_HEAL 35`, `WAVE_INTERMISSION 6`, `CRAFT_COST 3`, `ATTACH_DURATION 20`), achievements |
| Characters & difficulty | 38–98 | `DIFFICULTIES`, Niko sprites, menu wiring for `.char-card` / `.diff-btn` |
| Weapons & zombies data | 99–191 | `WEAPONS`, `GUN_SHAPES` (drawn gun silhouettes), `ZOMBIE_ATLAS`/`ZOMBIE_SHEETS`, `ZOMBIE_TYPES` |
| Lore data | 193–254 | `LORE_NOTES` (12 entries) |
| State | 256–328 | Single mutable `game` object (mode, wave, zombies, player, camera, world arrays…), input sets, `rnd`/`clamp` |
| Input | 329–430 | Keyboard (move/interact/craft/pause/music/weapons), mouse aim/shoot, wheel switching, menu buttons |
| SFX & music | 431–769 | `audioCtx`, `tone`/`noiseBurst`, `sfx`, generative `music` engine |
| Player | 770–813 | `makePlayer()` (start pos 1400,1020; pistol/shotgun/rifle; `escapeInv` flags), `makeInv()` |
| Map building | 814–1611 | `buildHouse()` (walls/doors/stairs/containers from specs), `buildSewerSystem()`, `buildCaveSystem()`, `buildMap()` (roads, station, gas station, dock/boat, obstacles, lights, decals, pickups, notes, ash/fog), collision helpers |
| HUD | 1613–1758 | `updateHud()`, `buildWeaponHud()`, achievements toast, floating texts/messages |
| Lifecycle | 1760–1905 | `startGame()` (resets `game` with chosen difficulty, builds map, spawns wave 1), `togglePause()`, `returnToMainMenu()`, `gameOver()` |
| Waves & spawning | 1907–2050 | `makeZombieObj()` (difficulty × wave scaling), `spawnZoneHordes()`, `spawnWave()`, `spawnZombie()`, `onWaveCleared()` |
| Interactions | 2052–2385 | `findNearestInteractable()`, `interact()` (doors/stairs/containers/notes/manholes/pumps), `tryAttachBoatPart()`, `startEscapeSequence()`, `craftAmmo()`, `craftBandage()` |
| Combat | 2387–2611 | `tryShoot()`, `explodeAt()`, `damageZombie()` (tank/soldier armor), `killZombie()` (drops, acid burst, decals), `hurtPlayer()` |
| Pickups & secret | 2613–2761 | `collectPickups()` (medkits/ammo/weapons/escape items), `updateSlenderman()` |
| Zombie AI | 2762–3064 | `findDoorTargetForZombie()`, `isPointBlockedForZombie()`, `computeSmartSteerAngle()`, `updateZombies()` (per-type attacks: lunge, slam, spit, flank) |
| Update | 3066–3420 | `update(dt)` — movement/stamina, bullets, acid, hazards, wave flow, boat channel, particles, camera |
| Rendering | 3422–4555 | `drawZombie()` (atlas frames), `drawPlayer()` (Marcus vector / Niko sprites), `drawHouses()`, `drawNotes()`, `renderSewer()`, `renderCave()`, `renderMinimap()`, `render()` |
| Main loop | 4558–4629 | `updateEscapeSequence()` (boat sails off), `frame(now)` — RAF loop; next frame is scheduled first so an exception in update/render can't permanently kill the loop |

Game modes: `menu` → `playing` ⇄ `paused` / `reading` → `escaping` →
`gameover`. Rendering dispatches by player zone (`surface` / `sewer` /
`cave`); zombies, bullets, hazards, and pickups are all zone- and
floor-tagged so systems never cross zones.

### Tuning knobs

All balance data is table-driven at the top of `game.js` — edit
`DIFFICULTIES`, `WEAPONS`, `ZOMBIE_TYPES`, `LORE_NOTES`, or constants
(`WORLD`, `WAVE_INTERMISSION`, `CRAFT_COST`, `MEDKIT_HEAL`) and the rest of
the game follows. Map content lives in `buildMap()` / house configs.

## Assets

- `Sprites/caminar_<dir>_<frame>.png` — Niko walk cycle (16 frames),
  `Sprites/Niko_face.png` — portrait.
- `zombies/zombie_<type>_sheet.png` — 6 loaded sheets
  (`comun/corredor/tanque/escupidor/rastrero/soldado`), 64 px cells,
  rows: idle, walk, attack, hit, death.
- `zombies/frames/`, `zombies/atlas.json`, `zombies/demo_zombies.html`,
  `zombies/caminata_4_direcciones.gif` — source/art-reference material,
  not loaded by `game.js`.

## Troubleshooting

- **Black screen after starting (any difficulty):** reload the page — the
  main loop is scheduled before update/render, so a transient error no
  longer bricks the session; check the browser console for the error.
- **No music:** audio starts on first click/deploy (browser autoplay
  policy); press `M` to toggle mute.
- **Sprites not loading:** serve over HTTP (`python3 -m http.server 8000`)
  instead of opening via `file://`.
