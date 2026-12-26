"use strict";

/**
 * Pure domain core for Conway's Game of Life (Tron Style).
 *
 * Nothing in this module touches the DOM, the network, timers or module-level
 * state. Every function takes a grid as a value and returns a new grid, which
 * is what makes the rules of the simulation testable without a browser.
 *
 * Domain vocabulary:
 * - **Cell**: `{ age: number }`. `age === 0` is dead, `age > 0` is alive.
 * - **Age**: how many generations a cell has been alive. A cell that is born
 *   this generation has `age === 1`.
 * - **Grid**: `Array<Array<Cell>>`, indexed as `grid[y][x]`.
 */

/** Fraction of cells that start dead on a random grid, so about 30% start alive (matches the original behaviour). */
const RANDOM_DENSITY = 0.7;

/**
 * Counts the number of live neighbours for a given cell using the provided grid data.
 * Handles toroidal wrapping around the grid edges.
 * @param {number} x - The x-coordinate of the cell.
 * @param {number} y - The y-coordinate of the cell.
 * @param {number} width - The grid width.
 * @param {number} height - The grid height.
 * @param {Array<Array<{age: number}>>} grid - The grid data.
 * @returns {number} The count of live neighbours.
 */
export function countNeighbors(x, y, width, height, grid) {
  let count = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      // Skip the cell itself
      if (dx === 0 && dy === 0) {
        continue;
      }

      // Calculate neighbor coordinates with wrapping
      const nx = (x + dx + width) % width;
      const ny = (y + dy + height) % height;

      // Get neighbor state from grid
      const neighborState = grid[ny]?.[nx];

      // Add to count if the neighbor exists and is alive (age > 0)
      if (neighborState?.age > 0) {
        count++;
      }
    }
  }
  return count;
}

/**
 * Creates a grid of the given size where every cell is dead.
 * @param {number} width - The width of the grid.
 * @param {number} height - The height of the grid.
 * @returns {Array<Array<{age: number}>>} A new grid of dead cells.
 */
export function createEmptyGrid(width, height) {
  const grid = [];
  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) {
      row.push({ age: 0 });
    }
    grid.push(row);
  }
  return grid;
}

/**
 * Creates the initial grid state with a random pattern (~30% live cells).
 * @param {number} width - The width of the grid.
 * @param {number} height - The height of the grid.
 * @param {Function} [random] - Source of randomness, injectable for tests.
 * @returns {Array<Array<{age: number}>>} A new grid with age 1 on live cells, age 0 on dead cells.
 */
export function createRandomGrid(width, height, random = Math.random) {
  const grid = createEmptyGrid(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Age 1 if alive, 0 if dead
      grid[y][x] = { age: random() > RANDOM_DENSITY ? 1 : 0 };
    }
  }
  return grid;
}

/**
 * Computes the next state of the grid based on Conway's Game of Life rules
 * and calculates statistics about the transition (born, died, oldest cell).
 * @param {Array<Array<{age: number}>>} currentGrid - The current grid state.
 * @param {number} width - The grid width.
 * @param {number} height - The grid height.
 * @returns {{nextGrid: Array<Array<{age: number}>>, stats: {born: number, died: number, oldest: number}}}
 *          An object containing the grid for the next generation and statistics.
 */
export function stepGrid(currentGrid, width, height) {
  const nextGrid = [];
  let cellsBorn = 0;
  let cellsDied = 0;
  let currentOldestAge = 0;

  for (let y = 0; y < height; y++) {
    nextGrid[y] = [];
    for (let x = 0; x < width; x++) {
      const neighbors = countNeighbors(x, y, width, height, currentGrid);
      const currentCellState = currentGrid[y]?.[x];
      const currentAge = currentCellState?.age || 0;
      const currentIsAlive = currentAge > 0;

      let nextIsAlive = currentIsAlive;
      let nextAge = currentAge;

      // Apply Game of Life rules
      if (currentIsAlive) {
        // Cell is alive
        if (neighbors < 2 || neighbors > 3) {
          nextIsAlive = false; // Dies
        }
        // else stays alive
      } else {
        // Cell is dead
        if (neighbors === 3) {
          nextIsAlive = true; // Becomes alive
        }
        // else stays dead
      }

      // Calculate the next age and update stats
      if (nextIsAlive) {
        if (currentIsAlive) {
          nextAge = currentAge + 1; // Survived: Increment age
        } else {
          nextAge = 1; // Born: Set age to 1
          cellsBorn++;
        }
        // Update oldest age for this generation
        if (nextAge > currentOldestAge) {
          currentOldestAge = nextAge;
        }
      } else {
        nextAge = 0; // Died or stayed dead: Reset age
        if (currentIsAlive) {
          cellsDied++; // Died
        }
      }

      // Store the new state object in the next grid
      nextGrid[y][x] = { age: nextAge };
    }
  }

  const stats = {
    born: cellsBorn,
    died: cellsDied,
    oldest: currentOldestAge
  };

  return { nextGrid, stats };
}

/**
 * Resizes a grid and keeps the existing cells intact and centered.
 * Fills new areas with dead cells.
 * @param {Array<Array<{age: number}>>} grid - The grid to resize.
 * @param {number} oldWidth - The current width of the grid.
 * @param {number} oldHeight - The current height of the grid.
 * @param {number} newWidth - The new width of the grid.
 * @param {number} newHeight - The new height of the grid.
 * @returns {Array<Array<{age: number}>>} A new grid of the requested size.
 */
export function resizeGrid(grid, oldWidth, oldHeight, newWidth, newHeight) {
  // Create the new grid, initialized with dead cells
  const newGrid = createEmptyGrid(newWidth, newHeight);

  // Calculate offsets to center the old grid
  const deltaWidth = newWidth - oldWidth;
  const deltaHeight = newHeight - oldHeight;

  let offsetX;
  if (deltaWidth % 2 !== 0 && oldWidth % 2 === 0) {
    offsetX = Math.ceil(deltaWidth / 2);
  } else {
    offsetX = Math.floor(deltaWidth / 2);
  }

  let offsetY;
  if (deltaHeight % 2 !== 0 && oldHeight % 2 === 0) {
    offsetY = Math.ceil(deltaHeight / 2);
  } else {
    offsetY = Math.floor(deltaHeight / 2);
  }

  // Determine copy boundaries
  const copyStartX = Math.max(0, -offsetX);
  const copyStartY = Math.max(0, -offsetY);
  const copyEndX = Math.min(oldWidth, newWidth - offsetX);
  const copyEndY = Math.min(oldHeight, newHeight - offsetY);

  // Copy the relevant part
  for (let oldY = copyStartY; oldY < copyEndY; oldY++) {
    for (let oldX = copyStartX; oldX < copyEndX; oldX++) {
      const newX = oldX + offsetX;
      const newY = oldY + offsetY;
      if (newX >= 0 && newX < newWidth && newY >= 0 && newY < newHeight) {
        if (grid[oldY]?.[oldX] !== undefined) {
          newGrid[newY][newX] = { age: grid[oldY][oldX].age };
        }
      }
    }
  }

  return newGrid;
}

/**
 * Counts how many cells are alive in a grid.
 * @param {Array<Array<{age: number}>>} grid - The grid to inspect.
 * @param {number} width - The grid width.
 * @param {number} height - The grid height.
 * @returns {{aliveCount: number, totalCells: number, percentage: string}} Counts plus a one-decimal percentage string.
 */
export function countAlive(grid, width, height) {
  let aliveCount = 0;
  const totalCells = width * height;
  if (totalCells > 0) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (grid[y]?.[x]?.age > 0) {
          aliveCount++;
        }
      }
    }
  }
  const percentage = totalCells > 0 ? ((aliveCount / totalCells) * 100).toFixed(1) : "0.0";
  return { aliveCount, totalCells, percentage };
}
