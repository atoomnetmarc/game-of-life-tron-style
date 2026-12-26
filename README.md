# Conway's Game of Life (TRON Style)

See it in action: http://atoomnetmarc.github.io/game-of-life-tron-style

## Description

This is Conway's Game of Life in your browser, in a visual style inspired by the movie TRON. The British mathematician John Horton Conway devised this cellular automaton in 1970.

The "game" has zero players. The initial state determines how the grid evolves, without further input. You create a starting pattern and watch what happens.

Made with:

- [Google: Gemini Pro 2.5 Experimental (free)](https://openrouter.ai/google/gemini-2.5-pro-exp-03-25:free)
- [Space Bunny Alpha](https://openrouter.ai/stealth/space-bunny-alpha)

## Features

- **Visual Grid:** Displays the Game of Life cells.
- **Configurable Grid Size:** Adjust the width and height of the simulation grid (default: 42x32, from 4 to 100 cells per side). When you resize, the pattern stays centered. A smaller grid cuts off the cells that no longer fit.
- **Configurable Speed:** Control the time interval between simulation steps (default: 500ms, minimum: 50ms).
- **Simulation Controls:**
  - Start/Pause the simulation.
  - Advance the simulation by a single step.
  - Reset the grid to a new random state.
  - Clear the grid (set all cells to dead).
- **TRON Aesthetic:** Dark background with glowing elements for the grid and live cells.
- **Animated Background:** TRON-inspired light cycles move in the background.
- **Wrapping Boundaries:** The grid edges wrap around, so a cell on one edge has neighbours on the opposite edge (toroidal array).
- **Interactive Painting:** Click/touch and drag on the grid to paint cells alive or dead. Works whether the simulation is running or paused.
- **Dynamic Cell Sizing:** The cell size adjusts to the available window space.
- **Alive Cell Percentage:** Displays the current percentage of live cells.
- **Newly Alive Cell Highlighting:** A cell that becomes alive is white for one generation. This makes each birth stand out.
- **Mouse Wheel Input Control:** Use the mouse wheel over an input field to change the grid size or speed.

## How to Run

1.  Clone or download this repository.
2.  Go to the project directory in your terminal.
3.  **Start a local web server.** Opening `index.html` directly from the file system (`file://`) does not work. This project uses JavaScript modules (`type="module"`), and browser security rules (CORS) require those to be served over HTTP(S).
    - Run `npm start` in the project directory (serves on port 3000).
    - Or, if you have Python 3, run `python3 -m http.server`.
4.  Open the address that the server shows in your browser (e.g., `http://localhost:3000`).

## Running the Tests

The tests run without a browser, because the tested modules do not need the DOM:

```
npm test
```

This uses the test runner built into Node.js. There are no test dependencies to install.

## Controls

- **Grid Size Inputs (Width/Height):** Enter the size you want. The pattern stays centered. A smaller grid cuts off the cells that no longer fit. You can also use the mouse wheel.
- **Speed Input:** Enter the time between steps in milliseconds (ms). You can also use the mouse wheel.
- **Start/Pause Button:** Starts or pauses the simulation.
- **Step Button:** Advances the simulation by one generation. Works only when paused.
- **Randomize Button:** Pauses the simulation, fills the grid with a new random pattern, and resets the generation count and the statistics.
- **Clear Button:** Pauses the simulation, sets all cells to dead, and resets the statistics. The grid size, the speed, and the generation count stay the same.
- **Grid Cells:** Click/touch and drag on the grid to paint cells. If you start on a live cell, you paint dead cells. If you start on a dead cell, you paint live cells. This works while the simulation is running and while it is paused.

## Technology

- HTML5
- CSS3
- Vanilla JavaScript (ES6+) using ES Modules
  - The code is split into modules in the `src/` directory.
  - The simulation runs in a Web Worker, so stepping a large grid never blocks the interface.
  - No runtime or build dependencies.

## Architecture

The code uses ports and adapters. This separates the parts you can test from the parts that need a browser:

- **Pure cores** compute with plain values, without the DOM or globals: `lifeCore.js` (the rules), `generationReport.js` (the statistics history), and `gridLayout.js` (the cell sizing). The test suite covers these, plus `simulationController.js` and `workerStepper.js`.
- **Adapters** translate to and from the outside world: the Web Worker (`gameLogic.worker.js` plus `workerStepper.js`), the DOM (`renderer.js`), and the browser timer.
- **`simulationController.js`** is a state machine. It holds no visual references and takes the modules it works with as arguments. It announces what changed and does not update the DOM itself.
- **`main.js`** is the composition root: the only module that decides which concrete implementation is wired to which interface.

See `CODING.md` for the full module map and the conventions to follow.
