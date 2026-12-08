# MIDNIGHT GRID

A futuristic 3D arcade racing game built with **Three.js**, **React**, **TypeScript**, and **Vite** for Desktop and Mobile browsers.

**Play Live:** [https://navee-dev1821-maker.github.io/midnight-grid/](https://navee-dev1821-maker.github.io/midnight-grid/)

## Features

- **3 Game Modes:** Quick Race (6 racers), Time Trial (solo lap records), and 3-round Championship Series.
- **3 Circuits:** Cyber Circuit, Orbital Helix, and Hyperion Spire with banked corners, boost pads, and elevated neon skyline.
- **5 AI Opponents & 3 Difficulty Levels:** Waypoint lookahead, corner braking, overtaking, and collision avoidance across Easy, Medium, and Hard.
- **3D Garage & Career Progression:** Earn Credits and XP to level up and unlock/equip 4 futuristic hypercars (`APEX-01`, `VALKYRIE GT`, `HYPER NOVA`, `ECLIPSE-X`).
- **Graphics & Audio:** Procedural PBR reflections (`PMREMGenerator`), `UnrealBloomPass` post-processing, `Low`/`Medium`/`High` quality presets, and synthesized Web Audio engine, tire screech, nitro, collision SFX, and synthwave music.

## Controls

- **Desktop:** `W` / `↑` Accelerate · `S` / `↓` Brake/Reverse · `A`/`D` or `←`/`→` Steer · `Space` Handbrake · `Shift` Nitro · `C` Camera · `R` Reset · `Esc`/`P` Pause
- **Mobile:** On-screen touch steering, Brake, Handbrake, and Nitro buttons (with auto-throttle enabled).

## Local Development

```bash
npm install
npm run dev
```

## Testing & Production Build

```bash
npm test
npm run build
```
