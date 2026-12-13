# DEADLIGHT — Zombie Survival

Small top-down zombie survival game in plain JavaScript and HTML. No build step, no dependencies.

## Run

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Controls

| Input | Action |
| --- | --- |
| `WASD` / arrows | Move |
| `Shift` | Sprint (drains stamina) |
| Mouse | Aim |
| Left click | Shoot |
| `1` – `6` / mouse wheel | Switch weapon |
| `R` | Reload |
| `P` | Pause / resume |
| `M` | Music on / off |
| `Enter` | Start / restart |

## Rules

- Health starts at 100. Zombies damage you on contact or with ranged acid.
- Sprint drains stamina fast; stamina regenerates when not sprinting. Exhaustion blocks sprint until some stamina returns.
- **Medkits heal 35 HP**, never a full heal, and are not consumed at full health.
- Start with pistol, shotgun, and rifle. Each weapon has its own magazine and reserve ammo.
- **8 ammo crates** and **6 medkits** are scattered across the map.
- **After every cleared wave:**
  - Every owned weapon is refilled to a full magazine and at least its starting reserve.
  - Only the ammo crates and medkits you already picked up are restored (at their original spots).
- **Special weapons** (SMG, sniper rifle, grenade launcher) can appear as glowing pickups after a wave. Each wave has a **50/50** chance to spawn one.
- Each wave contains **10 to 20 zombies** (10 at wave 1, then +2 per wave, capped at 20). The HUD zombie counter shows how many are left and drops with every kill.
- Waves get deadlier and add new enemy types:
  - **Walker** — baseline shambler.
  - **Runner** — fast and fragile.
  - **Brute** — slow, heavily armored, heavy melee.
  - **Spitter** — keeps its distance and lobs acid projectiles.
  - **Bloater** — slow bruiser that bursts into a toxic cloud when killed.
- Death ends the run.

## HUD / minimap

- Top-left: health, stamina, wave, zombies remaining, kills, score.
- Top-right minimap: local roads, ruins, obstacles, supplies, zombies in **red**, and the player as a **green** arrow.

## Map

Post-apocalyptic city outskirts: cracked roads and faded lane markings, collapsed building slabs, wrecked cars and buses, dumpsters, sandbag stacks, road barriers, dead trees, burning barrels with smoke, rubble, craters, corpses, blood stains, scattered debris, flickering street lamps, drifting fog, and falling ash.

## Audio

- Procedural dark ambient background music (drone, low pulse, sparse minor-key notes), synthesized with the Web Audio API. Starts with the run, ducks while paused, stops on death.
- Weapon, hit, pickup, explosion, and wave SFX.

## Files

- `index.html` — markup, HUD, menus
- `style.css` — layout and visuals
- `game.js` — game loop, combat, waves, AI, pickups, map, audio, rendering
