# Coding Standards and Guidelines

Follow these coding standards when you work on Conway's Game of Life (TRON Style). Consistent code is easier to maintain and to work on together.

## Technology Stack

*   **HTML:** HTML5
*   **CSS:** CSS3
*   **JavaScript:** Vanilla JavaScript (ES6+ syntax preferred) using ES Modules (`import`/`export`). Do not use external libraries or frameworks unless we explicitly agree on them.

## Code Style

### General
*   **Language:** Write all code comments and documentation in English.
*   **Character Encoding:** Use UTF-8 for all files.
*   **Line Endings:** Use Unix-style line endings (LF).

### JavaScript (Modules in `src/`)
*   **Modules:** Use ES6 `import` and `export` statements to manage dependencies between files in the `src/` directory.
*   **Strict Mode:** Start each module file with strict mode: `"use strict";`
*   **Indentation:** Use 2 spaces for indentation, not tabs.
*   **Semicolons:** Always use semicolons at the end of statements.
*   **Variable Declarations:** Use `const` for variables that won't be reassigned and `let` for variables that will. Avoid using `var`.
*   **Naming Conventions:**
    *   Variables and functions: `camelCase` (e.g., `gridSize`, `renderGrid`).
    *   Constants: `UPPER_SNAKE_CASE` (e.g., `DEFAULT_SPEED`).
    *   Classes: `PascalCase` (e.g., `GameController`).
*   **Function Declarations:** Prefer function declarations (`function myFunction() {}`) or `const` with arrow functions (`const myFunction = () => {}`) over function expressions assigned to `let` or `var`.
*   **Quotes:** Use single quotes (`'`) for strings unless double quotes (`"`) are needed (e.g., for JSON strings or strings containing single quotes).
*   **Whitespace:** Use whitespace where it improves readability (e.g., around operators, after commas).

### CSS (style.css)
*   **Indentation:** Use 2 spaces.
*   **Selectors:** Use meaningful class names. Keep selectors specific but simple. Consider BEM (Block, Element, Modifier) naming if the CSS becomes complex (e.g., `.grid`, `.grid__cell`, `.grid__cell--live`).
*   **Properties:** List properties alphabetically within a rule, or group related properties together (e.g., positioning, box model, typography, visual).
*   **Units:** Use appropriate units (e.g., `rem` or `em` for font sizes, `px` for borders, `%` or `vw`/`vh` for layout).
*   **Colors:** Define theme colors (like the TRON cyan) as CSS custom properties (variables) for easy modification (e.g., `--tron-cyan: #0ff;`).

### HTML (index.html)
*   **Indentation:** Use 2 spaces.
*   **Doctype:** Use `<!DOCTYPE html>`.
*   **Semantics:** Use semantic HTML5 elements where appropriate (`<header>`, `<main>`, `<footer>`, `<button>`, etc.).
*   **Accessibility:** Include basic accessibility features (e.g., `alt` attributes for images if any, proper labels for form controls).

## Architecture

The project follows ports and adapters. The rule is simple: **modules depend on interfaces, not on each other's internals.** A module that reaches for another module's DOM, state, or globals cannot be tested without a browser.

*   **Pure cores** are functions that work with plain values, without the DOM or globals. Put anything that computes something here, so it can be unit tested. These are `lifeCore.js` (the rules), `generationReport.js` (the statistics history), and `gridLayout.js` (the geometry).
*   **Adapters** translate between the pure core and the outside world. The Web Worker, the DOM renderer, and the timer are adapters.
*   **The state machine** (`simulationController.js`) makes the decisions and holds no references to anything visual. It receives the modules it works with as arguments. It *announces* what changed and does not update the DOM itself.
*   **The composition root** (`main.js`) is the only module that knows which concrete implementation is wired to which interface.

When you add a module, ask what it needs from the outside world. If the answer is "it reaches for a global", pass it in instead.

## Documentation

*   **JSDoc:** Give every JavaScript function a JSDoc comment. Describe the function's purpose, parameters (`@param {type} name - description`), and return value (`@return {type} - description`) if applicable.
    ```javascript
    /**
     * Counts the number of live neighbors for a cell, wrapping around the edges.
     * @param {number} x - The x-coordinate of the cell.
     * @param {number} y - The y-coordinate of the cell.
     * @param {number} width - The grid width.
     * @param {number} height - The grid height.
     * @param {object[][]} grid - The grid of cell states.
     * @returns {number} The count of live neighbors.
     */
    export function countNeighbors(x, y, width, height, grid) {
      // ... implementation ...
    }
    ```
*   **Inline Comments:** Use inline comments (`//`) to explain complex or non-obvious code.
*   **Explain the why, not the what.** A comment that restates the code is noise. A comment that records a decision, a constraint, or a non-obvious workaround is worth its place.

## Testing

*   **Runner:** Use the built-in Node test runner (`node --test`). Run the suite with `npm test`. There are no test framework dependencies.
*   **What to test:** Test pure functions and modules built on injected ports. These need no browser and no mocking framework, because the ports are arguments.
*   **The interface is the test surface.** If you can only test something by driving the browser, inject the module it depends on instead.
*   **Tests are documentation.** A test name states the behaviour, not the implementation: "a blinker oscillates", not "test stepGrid 2".

## File Structure

The project uses the following structure:
```
/game-of-life-tron-style/
├── src/
│   ├── lifeCore.js            # Pure domain core: the rules of the game
│   ├── generationReport.js    # Pure: owns the cumulative generation history
│   ├── gridLayout.js          # Pure: cell size and grid template arithmetic
│   ├── config.js              # Constants and defaults
│   ├── gridState.js           # The current grid; delegates to lifeCore
│   ├── gameLogic.worker.js    # Adapter: worker entry point, delegates to lifeCore
│   ├── workerStepper.js       # Adapter: promise-based interface to the worker
│   ├── simulationController.js# State machine; takes grid/stepper/timer as arguments
│   ├── uiController.js        # DOM controls; reacts to controller announcements
│   ├── renderer.js            # Builds and paints the grid DOM
│   ├── painter.js             # Turns pointer events into cell edits
│   ├── backgroundAnimation.js
│   ├── backgroundAnimation.css
│   └── main.js                # Composition root, loaded by index.html
├── test/                    # Unit tests for the modules that need no browser
│   ├── lifeCore.test.js
│   ├── generationReport.test.js
│   ├── gridLayout.test.js
│   ├── simulationController.test.js
│   └── workerStepper.test.js
├── index.html             # Main HTML file
├── style.css              # Main CSS file (UI, grid, etc.)
├── package.json           # Scripts only; no runtime dependencies
├── README.md              # Project overview and setup instructions
├── TODO.md                # Future tasks/ideas
└── CODING.md              # This file
```