"use strict";

import { DEFAULT_WIDTH, DEFAULT_HEIGHT } from './config.js';
import { createEmptyGrid, createRandomGrid, resizeGrid as resizeGridValue, countAlive } from './lifeCore.js';

// Module-level state: the grid the application is currently showing.
// The rules themselves live in lifeCore.js, which is pure and takes a grid as a value.
let grid = [];
let width = DEFAULT_WIDTH;
let height = DEFAULT_HEIGHT;
let generationCount = 0;
let paintedCells = []; // Cells painted since the last step was requested

/**
 * Replaces the current grid and dimensions, resetting the generation count.
 * @param {Array<Array<{age: number}>>} nextGrid - The new grid.
 * @param {number} nextWidth - The width of the new grid.
 * @param {number} nextHeight - The height of the new grid.
 */
function adopt(nextGrid, nextWidth, nextHeight) {
  grid = nextGrid;
  width = nextWidth;
  height = nextHeight;
  generationCount = 0; // Reset generation count when a new grid is created
}

/**
 * Initializes the grid state. Called once at the start.
 * @param {number} initialWidth - Initial width.
 * @param {number} initialHeight - Initial height.
 */
export function initializeGrid(initialWidth = DEFAULT_WIDTH, initialHeight = DEFAULT_HEIGHT) {
  adopt(createRandomGrid(initialWidth, initialHeight), initialWidth, initialHeight);
  console.log(`Grid state created: ${width}x${height}`);
}

/**
 * Resizes the grid and keeps the existing cells intact and centered.
 * Fills new areas with dead cells. The generation count is not reset.
 * @param {number} newWidth - The new width of the grid.
 * @param {number} newHeight - The new height of the grid.
 */
export function resizeGrid(newWidth, newHeight) {
  if (newWidth === width && newHeight === height) {
    return; // No change needed
  }
  console.log(`Resizing grid state from ${width}x${height} to ${newWidth}x${newHeight}`);
  grid = resizeGridValue(grid, width, height, newWidth, newHeight);
  width = newWidth;
  height = newHeight;
  // Do NOT reset generationCount
  console.log(`Resized grid state to ${width}x${height}.`);
}

/**
 * Clears the grid by setting all cells to dead. The generation count is not reset.
 */
export function clearGrid() {
  console.log("Clearing grid state.");
  grid = createEmptyGrid(width, height);
}

/**
 * Resets the grid to a new random state with current dimensions.
 * Resets the generation count.
 */
export function resetGrid() {
  console.log("Resetting grid state.");
  adopt(createRandomGrid(width, height), width, height);
}

/**
 * Marks the start of a step. updateGrid() keeps the cells painted after this.
 */
export function startStep() {
  paintedCells = [];
}

/**
 * Updates the grid state with the next generation's grid and keeps the cells
 * that were painted while the step was calculated.
 * Increments the generation counter.
 * @param {Array<Array<{age: number}>>} nextGrid - The computed next grid state.
 */
export function updateGrid(nextGrid) {
  grid = nextGrid;
  for (const { x, y, age } of paintedCells) {
    grid[y][x] = { age };
  }
  generationCount++;
}

/**
 * Gets the state of a specific cell.
 * @param {number} x - The x-coordinate.
 * @param {number} y - The y-coordinate.
 * @returns {{age: number} | undefined} The cell state object or undefined if out of bounds.
 */
export function getCellState(x, y) {
  return grid[y]?.[x];
}

/**
 * Sets the state (age) of a specific cell.
 * @param {number} x - The x-coordinate.
 * @param {number} y - The y-coordinate.
 * @param {number} age - The new age for the cell (0 for dead, >0 for alive).
 */
export function setCellState(x, y, age) {
  if (grid[y]?.[x] !== undefined) {
    grid[y][x] = { age: age };
    paintedCells.push({ x, y, age });
  } else {
    console.warn(`Attempted to set state for invalid cell coordinates: (${x}, ${y})`);
  }
}

/**
 * Gets the current grid width.
 * @returns {number}
 */
export function getWidth() {
  return width;
}

/**
 * Gets the current grid height.
 * @returns {number}
 */
export function getHeight() {
  return height;
}

/**
 * Gets the current generation count.
 * @returns {number}
 */
export function getGenerationCount() {
  return generationCount;
}

/**
 * Gets the entire grid data structure.
 * NOTE: Returns a direct reference for performance. Do not modify it outside this module.
 * @returns {Array<Array<{age: number}>>}
 */
export function getGrid() {
    return grid;
}

/**
 * Calculates statistics about the current grid state.
 * @returns {{aliveCount: number, totalCells: number, percentage: string}}
 */
export function getAliveStats() {
  return countAlive(grid, width, height);
}
