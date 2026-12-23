# BATIK DOSYA: NOVA PELAGOS (Sunken File)

[![CI](https://github.com/yusufkepir/batik-dosya/actions/workflows/ci.yml/badge.svg)](https://github.com/yusufkepir/batik-dosya/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Play%20Live-GitHub%20Pages-0ea5e9.svg)](https://yusufkepir.github.io/batik-dosya/)

An open-source 3D **Deep-Sea Colony Builder + Archaeological Detective + First-Person ROV Submarine Dive** game built with zero external build tools using vanilla ES Modules, **Three.js**, custom **GLSL underwater shaders**, and a real-time **procedural Web Audio DSP engine**.

▶ **[Play Live in Your Browser](https://yusufkepir.github.io/batik-dosya/)** *(UI currently in Turkish; full English i18n planned in v1.1)*

---

## Highlights & Technical Architecture

- **Custom GLSL Underwater Shaders (`js/world.js`, `js/postfx.js`):**
  - Real-time procedural underwater caustics and expanding **3D Sonar Shockwave** rings rendered directly on the seabed geometry.
  - Optional GPU Bloom post-processing toggle (`FX`) plus a lightweight 60 FPS direct render mode for integrated GPUs.
- **Zero-Asset Procedural Web Audio DSP Engine (`js/audio.js`):**
  - Synthesizes abyssal ocean currents, distant metallic hull creaks, multi-echo sonar pings, hydraulic build locks, dynamic ROV thruster hum, and ultrasonic forensic laser scanner tones in real time using Web Audio API oscillators, biquad filters, and noise buffers — **0 KB of external audio files**.
- **First-Person 6-DOF ROV Submarine Mode (`js/rov.js`):**
  - Seamlessly switch (`[V]`) from Colony Command Camera into the **ROV-01 "Nautilus"** cockpit with hydrodynamic drag, spotlight (`[F]`), compass/depth/knot telemetry, and a 3D forensic laser scanner (`[R]`).
- **Two-Chapter Detective Mystery & Interrogation Room (`js/caseData.js`, `js/main.js`):**
  - **Chapter I — Seismic Lie (420m):** 6 buried artifacts, red-string Case Board (`[TAB]`), and 3 forensic deductions.
  - **Chapter II — The Deep Trench (780m):** Lost *SS Borealis* shipwreck, 3 new artifacts, suspect interrogation room (`[I]`) with contradiction detection, and Grand Finale.
- **Smart Easy Mode Guide & Local Save/Load:**
  - Real-time contextual step-by-step assistant (`Kolay Mod`) with camera focus shortcuts and automatic `localStorage` persistence.

---

## Run Locally

### Option A: Traditional Setup (No `npm install` Required!)
```bash
git clone https://github.com/yusufkepir/batik-dosya.git
cd batik-dosya
python -m http.server 8765
```
Open `http://localhost:8765` in Chrome, Edge, or Firefox — or play instantly online at **https://yusufkepir.github.io/batik-dosya/**.

### Option B: One-Sentence Setup with AI Coding Agents
- **Google Antigravity:** *"Clone https://github.com/yusufkepir/batik-dosya, start a local HTTP server on port 8765, and open it in the browser so I can play."*
- **OpenAI Codex (`codex`):** *"Clone https://github.com/yusufkepir/batik-dosya, verify all ES modules with `node --check js/*.js`, and serve the game locally on port 8765."*
- **Claude Code (`claude`):** *"Clone https://github.com/yusufkepir/batik-dosya, serve it with `python -m http.server 8765`, and walk me through the GLSL underwater shaders and Web Audio DSP engine."*

---

## License
Released under the [MIT License](LICENSE).
