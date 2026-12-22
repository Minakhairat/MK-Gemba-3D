# MK Gemba 3D — منظومة MK الصناعية للأجهزة المنزلية

> **First-Person Tactical 3D Industrial & Lean Engineering Simulator (PWA)**  
> Part of the **MK Tech** Engineering Suite (alongside **MK LineSim** & **MK CAD**) by **Eng. Mina Khairat**

Play live directly in your browser or install on Android/iOS as an **Offline PWA**:  
**https://minakhairat.github.io/MK-Gemba-3D/**

---

## Core Concept
**MK Gemba 3D** fuses the immersion of first-person tactical games (*Call of Duty* / *Medal of Honor* HUD, circular factory radar, live compass, tactical laser diagnostic scanner, squad radio comms) with rigorous **Industrial Engineering & Lean Six Sigma** problem-solving inside a Home Appliances Factory (**Desert Air Coolers & Microwave Ovens**).

### Playable Operations (v0.1)
1. **OP-01 — Desert Air Cooler Bay 5S & Waste Strike:**  
   Activate **Spaghetti AR Visor** `[2]`, record real Cycle Time on Station `ST-C2` with the **Digital Stopwatch** `[3]`, Red-Tag all 4 floor hazards & hidden hydraulic oil leak (`5S Sort/Shine`) `[4]`, and install a **5S Shadow Board** `[5]` to beat 45s Takt Time.
2. **OP-02 — Microwave Oven Bottleneck, 5 Whys & Poka-Yoke:**  
   Measure Bottleneck `ST-M4` (`68s > 45s Takt`), interview Operator Hassan using **Respect for People** (Trust Meter), scan the Red Reject Bin & Maintenance Terminal, crack the **5 Whys Root Cause Chain** & **Yamazumi Line Balance** in the **War Room** `[Tab]` (while avoiding the **TOC Local Optimization Trap**), and install a physical **Poka-Yoke Alignment Fixture** at `ST-M4`.

### Extensible Mission Architecture (`.gemba.json`)
Add Mission #3 through #100+ with zero engine code changes! Download the sample `.gemba.json` template from the Career Hub, edit stations/KPIs/evidence/5-Whys, and import it directly into **MK Gemba 3D**.

---

## Controls
- **Desktop:** `WASD` / Arrows to move • Mouse to look • `1–5` Switch Tactical Gear • `E` / Click to Scan, Time, Red-Tag, Interview, or Install • `Tab` Engineering War Room • `V` Toggle Spaghetti AR • `Esc` Release Cursor
- **Mobile PWA:** Virtual left thumbstick to walk • Right drag-pad to look • Tap **SCAN / APPLY** button

## Local Development
```bash
npm install
npm run dev
npm run lint
npm test
npm run build
```
