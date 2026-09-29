# Game of Life - Development TODO List

## Done

The original build-out is complete: HTML structure and controls, the TRON
aesthetic, cell styling with the glowing live/dead states, separate X/Y grid
dimensions, Conway's rules with toroidal wrapping, generation counter, the
start/pause/step/reset/clear controls, size and speed inputs (including mouse
wheel), and cell painting.

A refactoring pass then:

- Extracted the rules into a pure `lifeCore.js` and made the Web Worker a thin
  adapter, so the rules became unit testable.
- Gave the cumulative generation statistics a single owner in
  `generationReport.js` instead of five copy-pasted counters.
- Turned `simulationController.js` into a state machine that takes its grid,
  stepper, and timer as arguments and announces changes, rather than reaching
  for the renderer and the state.
- Centralized the cell size in the pure `gridLayout.js`, so the renderer and the
  painter can no longer disagree about the geometry.
- Split rendering into `mountGrid()` (build once per resize) and
  `paintGeneration()` / `paintCell()` (toggle classes), so painting a stroke no
  longer rebuilds the entire DOM.
- Added a `package.json` and a test suite (`npm test`, 72 tests).

## Open

- [ ] Refine CSS styling, responsiveness, and visual effects.
- [ ] Perform final testing across different browsers and scenarios.
- [ ] Debug any identified issues.
- [ ] Test on a touch device: the touch painting path takes a different code
      route than the mouse path and has never been verified on real hardware.
- [ ] Make the `newly-alive` highlight time independent of the step interval.
      At the moment it lasts one generation, which is invisible at high speeds.
- [ ] Decide whether a generation archive (scrub back through past states) is
      worth building, given `generationReport` now tracks the history.
