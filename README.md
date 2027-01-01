# At the edge of physics

An interactive educational companion to the [31 December 2026 OpenAI mathematics release](https://github.com/openai/math/blob/main/history.md#december-31-2026).

**Live site:** [t7labs.uk/physics](https://t7labs.uk/physics/)

Three browser-based illustrations explore counterintuitive claims in mathematical physics:

| Illustration | What you can explore |
| --- | --- |
| Fluid blowup | A toy shrinking vortex core, rising amplitude and finite local energy. |
| Newtonian escape | Schematic finite-time and superlinear separation curves, contrasted with linear growth. |
| Cosmic censorship | Conceptual causal diagrams, with a self-similar Vaidya null-dust collapse example. |

**Scope:** The first two displays and the causal diagrams are schematic, not numerical solutions of the governing equations. The Vaidya example is a classical analytic toy with matter, not the claimed four-dimensional vacuum construction. This project does not verify, reproduce, or establish any of the claimed proofs. See the linked primary papers and formal statements for the actual results.

## Run locally

Open `index.html` directly in a browser, or serve the directory:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. No build tools, API keys, external fonts, libraries, or backend are required.

## Contents

- `index.html`: explanatory text and SVG diagrams.
- `styles.css`: responsive styling.
- `visuals.js`: interactive controls and toy models.

## Sources

- [Family 388: unforced Navier–Stokes](https://github.com/openai/math/blob/main/lean/docs/388.md)
- [Family 390: cosmic censorship in vacuum](https://github.com/openai/math/blob/main/lean/docs/390.md)
- [Family 391: Newtonian gravity](https://github.com/openai/math/blob/main/lean/docs/391.md)

Created with AI assistance. Not affiliated with or endorsed by OpenAI; not peer-reviewed scientific research.
