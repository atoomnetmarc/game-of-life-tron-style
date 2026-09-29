"use strict";

import * as gridState from './gridState.js';
import * as renderer from './renderer.js';

// DOM Element Reference
const gridContainer = document.getElementById("grid-container");

// Module-level state
let isPainting = false; // Track if the user is currently painting cells
let paintingState = false; // State being painted (true for alive, false for dead)

/**
 * Resolves the grid coordinates of the element an event landed on.
 *
 * Each cell carries its own coordinates in `data-x` / `data-y` (written by
 * the renderer), so the answer is a read of the DOM rather than a guess
 * derived from geometry.
 *
 * @param {MouseEvent|TouchEvent} event
 * @returns {{x: number, y: number}|null}
 */
function getCellCoordsFromTarget(event) {
  const target = event.target;
  if (!target || typeof target.closest !== "function") return null;

  const cell = target.closest(".cell");
  if (!cell || !gridContainer.contains(cell)) return null;

  const x = Number.parseInt(cell.dataset.x, 10);
  const y = Number.parseInt(cell.dataset.y, 10);
  if (Number.isNaN(x) || Number.isNaN(y)) return null;

  return { x, y };
}

/**
 * Geometric fallback for `touchmove`, where `event.target` stays pinned to
 * the element the touch started on and therefore cannot be trusted.
 *
 * Uses the cell size the renderer publishes as a custom property, so this
 * path and the renderer can never disagree about the geometry.
 *
 * @param {MouseEvent|TouchEvent} event
 * @returns {{x: number, y: number}|null}
 */
function getCellCoordsFromGeometry(event) {
  if (!gridContainer) return null;

  const touch = event.touches && event.touches.length > 0 ? event.touches[0] : null;
  if (!touch && (event.clientX === undefined || event.clientY === undefined)) return null;

  const clientX = touch ? touch.clientX : event.clientX;
  const clientY = touch ? touch.clientY : event.clientY;

  const cellSize = parseFloat(
    window.getComputedStyle(gridContainer).getPropertyValue("--cell-size")
  );
  if (!Number.isFinite(cellSize) || cellSize <= 0) return null;

  const rect = gridContainer.getBoundingClientRect();
  const x = Math.floor((clientX - rect.left) / cellSize);
  const y = Math.floor((clientY - rect.top) / cellSize);

  const width = gridState.getWidth();
  const height = gridState.getHeight();
  if (x < 0 || x >= width || y < 0 || y >= height) return null;

  return { x, y };
}

/**
 * Gets the cell coordinates (x, y) under a pointer or touch event.
 * @param {MouseEvent|TouchEvent} event
 * @returns {{x: number, y: number}|null} The cell coordinates, or null if the
 *   event did not land on a valid cell.
 */
function getCellCoordsFromEvent(event) {
  if (!gridContainer) return null;

  const fromTarget = getCellCoordsFromTarget(event);
  if (fromTarget) return fromTarget;

  return getCellCoordsFromGeometry(event);
}

/**
 * Handles the start of a painting action (mousedown or touchstart).
 * Toggles the initial cell and sets the painting state.
 * @param {MouseEvent|TouchEvent} event - The mousedown or touchstart event.
 */
function handlePointerDown(event) {
  // Prevent default scrolling/selection behavior, especially for touch
  if (event.type === 'touchstart') {
    event.preventDefault();
  }

  const coords = getCellCoordsFromEvent(event);
  if (!coords) return; // Click was not on a valid cell

  const { x, y } = coords;
  const currentCellState = gridState.getCellState(x, y);

  if (!currentCellState) {
      console.error("Invalid cell state on pointer down:", x, y);
      return;
  }

  const currentIsAlive = currentCellState.age > 0;
  const newAge = currentIsAlive ? 0 : 1; // Toggle age
  const newIsAliveState = newAge > 0; // The boolean state corresponding to the new age

  // Update the cell state via gridState module
  gridState.setCellState(x, y, newAge);
  console.log(`Painter Down: Toggled cell (${x}, ${y}) to age: ${newAge}`);

  // Start painting
  isPainting = true;
  paintingState = newIsAliveState; // Set painting state (boolean)

  // Repaint just this cell; the rest of the grid has not changed.
  renderer.paintCell(x, y);
}

/**
 * Handles the continuation of a painting action (mousemove or touchmove).
 * Sets the state of cells under the pointer to the current painting state.
 * @param {MouseEvent|TouchEvent} event - The mousemove or touchmove event.
 */
function handlePointerMove(event) {
  if (!isPainting) return;

  // Prevent default scrolling/selection behavior
   if (event.type === 'touchmove') {
    event.preventDefault();
  }

  const coords = getCellCoordsFromEvent(event);
   if (!coords) return; // Pointer is outside the grid

  const { x, y } = coords;
  const currentCellState = gridState.getCellState(x, y);

  if (!currentCellState) {
      // Can happen if moving quickly outside grid bounds
      return;
  }

  const currentIsAlive = currentCellState.age > 0;

  // Only update if the cell's state is different from the painting state
  if (currentIsAlive !== paintingState) {
    const newAge = paintingState ? 1 : 0; // Age based on boolean painting state
    gridState.setCellState(x, y, newAge);
    console.log(`Painter Move: Set cell (${x}, ${y}) to age: ${newAge}`);

    // Repaint just this cell: a stroke of ten cells costs ten class toggles
    // instead of rebuilding the whole grid ten times.
    renderer.paintCell(x, y);
  }
}

/**
 * Handles the end of a painting action (mouseup or touchend).
 * Stops the painting state.
 * @param {MouseEvent|TouchEvent} event - The mouseup or touchend event.
 */
function handlePointerUp(event) {
  if (isPainting) {
    console.log("Painter Up: Painting stopped.");
    isPainting = false;
    // No repaint needed here, the last move event handled it.
  }
}

/**
 * Sets up event listeners for painting on the grid container.
 */
export function setupPaintingListeners() {
    if (!gridContainer) {
        console.error("Grid container not found. Cannot attach painting listeners.");
        return;
    }
    console.log("Setting up painting listeners...");

    gridContainer.addEventListener("mousedown", handlePointerDown);
    gridContainer.addEventListener("mousemove", handlePointerMove);
    // Listen on window to catch pointer up outside the grid
    window.addEventListener("mouseup", handlePointerUp);

    // Touch events
    gridContainer.addEventListener("touchstart", handlePointerDown, { passive: false });
    gridContainer.addEventListener("touchmove", handlePointerMove, { passive: false });
    window.addEventListener("touchend", handlePointerUp);

    console.log("Painting listeners attached.");
}