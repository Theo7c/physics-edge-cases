# At the edge of physics

An interactive educational companion to the [31 December 2026 OpenAI mathematics release](https://github.com/openai/math/blob/main/history.md#december-31-2026).

**Live site:** [t7labs.uk/physics](https://t7labs.uk/physics/)

Four silent, browser-rendered animated films (`films.js`, HTML5 Canvas) walk through the mechanisms with play/pause, replay, loop, chapter jumps, mode presets, and timeline scrubbing. All original interactive SVG schematics (`visuals.js`) remain available inside each section's collapsible *Detailed schematic & manual controls* panel. Animations start paused for reliable manual playback, pause when scrolled fully off-screen, respect `prefers-reduced-motion`, throttle on smaller/low-power devices, use versioned static asset links (`?v=3`) with defensive canvas sizing, automatically fall back to opening the interactive SVG panel if Canvas 2D cannot initialise, and use zero audio, external libraries, or CDNs.

| Illustration | Animated film | Detailed schematic |
| --- | --- | --- |
| Fluid blowup | 18 s 3D-projected shrinking vortex core, filament swirl, amplitude spike, and finite energy balance bars. | Toy shrinking vortex core, rising amplitude and finite local energy. |
| Newtonian escape | 20 s log-scale zoom-out comparing 6+ finite-time, 5+ superlinear, and linear separation curves. | Schematic finite-time and superlinear separation curves, contrasted with linear growth. |
| Cosmic censorship | 20 s conceptual spacetime sheet, horizon dissolution, escaping rays, and branching future sheets. | Conceptual causal diagrams comparing hidden, visible, and branching extensions. |
| Vaidya toy | 16 s analytic sweep across the exact μ = 1/16 threshold (`2a² − a + 2μ = 0`). | Self-similar null-dust collapse curve with manual μ slider and threshold jump. |

**Scope:** The first two displays and the causal diagrams are schematic, not numerical solutions of the governing equations. The Vaidya example is a classical analytic toy with matter, not the claimed four-dimensional vacuum construction. This project does not verify, reproduce, or establish any of the claimed proofs. See the linked primary papers and formal statements for the actual results.

## Run locally

Open `index.html` directly in a browser, or serve the directory:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. No build tools, API keys, external fonts, libraries, or backend are required.

## Contents

- `index.html`: explanatory text, animated film stages, and collapsible SVG diagrams.
- `styles.css`: responsive styling, transport controls, and reduced-motion support.
- `films.js`: silent procedural HTML5 Canvas animated films (no external dependencies).
- `visuals.js`: original manual SVG controls and toy models.

## Sources

- [Family 388: unforced Navier–Stokes](https://github.com/openai/math/blob/main/lean/docs/388.md)
- [Family 390: cosmic censorship in vacuum](https://github.com/openai/math/blob/main/lean/docs/390.md)
- [Family 391: Newtonian gravity](https://github.com/openai/math/blob/main/lean/docs/391.md)

Created with AI assistance. Not affiliated with or endorsed by OpenAI; not peer-reviewed scientific research.
