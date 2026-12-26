# Game of Life - Development TODO List

## Done

Original build:

- HTML structure and controls
- TRON aesthetic
- Cell styling with the glowing live/dead states
- Separate X/Y grid dimensions
- Conway's rules with toroidal wrapping
- Generation counter
- Start/pause/step/reset/clear controls
- Size and speed inputs (including mouse wheel)
- Cell painting

Refactoring:

- Moved the rules into a pure `lifeCore.js` and made the Web Worker a thin adapter. This makes the rules unit testable.
- Gave the cumulative generation statistics a single owner in `generationReport.js`, instead of five copy-pasted counters.
- Turned `simulationController.js` into a state machine. It takes its grid, stepper, and timer as arguments and announces changes, instead of reaching for the renderer and the state.
- Moved the cell size to the pure `gridLayout.js`, so the renderer and the painter always agree about the geometry.
- Split rendering into `mountGrid()` (build once per resize) and `paintGeneration()` / `paintCell()` (toggle classes). Painting a stroke does not rebuild the entire DOM.
- Added a `package.json` and a test suite (`npm test`, 75 tests).

## Open

- [ ] Refine CSS styling, responsiveness, and visual effects.
- [ ] Test in different browsers and scenarios.
- [ ] Fix the issues that this testing finds.
- [ ] Test on a touch device. Touch painting uses different code than mouse painting and is not verified on real hardware.
- [ ] Make the `newly-alive` highlight time independent of the step interval. It lasts one generation, which is invisible at high speeds.
- [ ] Decide whether a generation archive (scrub back through past states) is worth building, given that `generationReport` tracks the history.
