# OPERATION BLACKRIDGE

A browser-playable, Call-of-Duty-style first-person shooter built with **three.js** and **Vite**.
No anime, no cartoon stylisation — a grounded alpine bunker complex with hard sun lighting,
a rigged pair of hands, and a fully animated M4-style carbine.

Desktop only (mouse + keyboard, pointer lock).

## Play it on GitHub Pages

The playable build is committed to [`docs/`](docs), so GitHub serves it directly from this
repo — no Netlify, Vercel or other host involved. Turn it on once:

1. **Settings → Pages**
2. **Source:** `Deploy from a branch`
3. **Branch:** `arena/01a0006e-cod-in-browser`, **folder:** `/docs` → **Save**

A minute later the game is live at:

**https://harshi79.github.io/cod-in-browser/**

To publish changes afterwards, rebuild and commit the output:

```bash
npm run build     # regenerates docs/
git add docs && git commit -m "Rebuild site" && git push
```

`vite.config.js` sets `base: '/cod-in-browser/'` for production builds so assets resolve under
the project-pages sub-path, and `docs/.nojekyll` stops Jekyll from touching `assets/`. If you
ever rename the repo or move the site to a different branch, update that `base` to match.

> Note: this branch has no GitHub Actions workflow because the agent token that pushed it lacks
> the `workflows` permission. Committing `docs/` avoids needing one. If you'd rather build in
> CI, add a workflow using `actions/deploy-pages` and switch the Pages source to `GitHub Actions`.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
```

Production build:

```bash
npm run build
npm run preview
```

## Controls

| Input | Action |
|---|---|
| `W A S D` | Move |
| `Shift` | Sprint (drains stamina) |
| `Space` | Jump |
| `Ctrl` / `C` | Crouch (tighter spread) |
| `Mouse 1` | Fire |
| `Mouse 2` | Aim down sights |
| `R` | Reload |
| `V` | Cycle fire mode — AUTO / BURST / SEMI |
| `Esc` | Pause (releases pointer lock) |

## What's in it

**Weapon & hands.** The viewmodel is procedural geometry: lower/upper receiver, rail with
individual slots, flash hider, red-dot sight, magazine, adjustable stock, vertical foregrip.
Two articulated hands with per-finger joints grip the pistol grip and handguard.

Animation is fully procedural — no imported clips:
- **Idle** — breathing drift plus mouse-driven weapon sway that lags the camera.
- **Walk / sprint** — bob and roll scaled by velocity; sprint swings the rifle across the body and blocks firing.
- **Firing** — recoil kick on the gun pivot, trigger pull, bolt/charging-handle cycling, additive-blended muzzle flash with a point light, and physically simulated brass ejecting from the port.
- **Reload** — a five-phase choreography: tilt in, magazine drops free and falls, the left hand reaches down to the mag pouch and returns, the fresh mag slams home, the hand slaps the charging handle, then settles back on the handguard. Ammo is credited on the bolt-release beat, not at the start.
- **ADS** — blends to a centred pose so the red dot sits on target, narrows FOV, reduces sway, and hides the crosshair.

**World.** Value-noise terrain with a flat combat plateau and rising ridges, a central concrete
bunker with sloped glacis and embrasures, three pillboxes, sandbag walls, jersey barriers,
crates, barrels, two watchtowers, razor wire, 300 instanced pines, instanced rocks and 6,000
grass billboards, plus a distant displaced mountain ring.

**Lighting.** A warm low-angle sun with a shadow frustum that follows the player, hemisphere
sky/ground bounce, a warm fill light, exponential fog, and drifting dust motes in the sun.
Post chain: bloom → custom grade pass (chromatic aberration, filmic curve, vignette, ADS edge
darkening, damage tint, film grain) → SMAA.

**Audio.** Every sound is synthesised at runtime with the Web Audio API — no asset files.
Layered gunshots (crack + body + punch + stereo valley slap-back), dry fire, magazine in/out,
bolt release, impacts, flesh hits, footsteps and enemy fire panned by direction.

**Combat.** Soldiers with helmets, plate carriers and rifles advance, flank and strafe with a
small state machine, animate their walk and aim their weapons at you, and fire in bursts with
line-of-sight checks. Sphere-based hit detection separates head from body — headshots deal
3.2× damage. At most three hostiles engage at once so fights stay readable. Kills refund
reserve ammo, waves escalate, and health regenerates after a lull.

## Testing hooks

`window.__game.state`, `window.__sim(seconds)`, `window.__aimAndFire(seconds)` and
`window.__setAds(bool)` are exposed for automated smoke tests — `__sim` steps the simulation at
a fixed timestep independently of rendering, so gameplay can be verified in software-rendered
headless browsers where the framerate is too low to play in real time.

## Layout

```
index.html      markup + HUD
src/style.css   HUD and menu styling
src/main.js     renderer, post FX, player movement, shooting, waves, game loop
src/world.js    terrain, bunker complex, foliage, lighting
src/weapon.js   viewmodel: rifle, hands, all weapon animation
src/enemy.js    soldier model, animation, AI
src/effects.js  tracers, sparks, decals, smoke
src/audio.js    procedural Web Audio synthesis
docs/           built site served by GitHub Pages (generated by `npm run build`)
```
