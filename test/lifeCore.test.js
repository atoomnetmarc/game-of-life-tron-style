"use strict";

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  countNeighbors,
  createEmptyGrid,
  createRandomGrid,
  stepGrid,
  resizeGrid,
  countAlive,
} from '../src/lifeCore.js';

/**
 * Builds a grid of the given size from an array of row strings.
 * '#' means alive (age 1), anything else means dead (age 0).
 * @param {string[]} rows - Row strings, each character is one cell.
 * @returns {{grid: Array<Array<{age: number}>>, width: number, height: number}}
 */
function gridFrom(rows) {
  const height = rows.length;
  const width = rows[0].length;
  const grid = createEmptyGrid(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      grid[y][x] = { age: rows[y][x] === '#' ? 1 : 0 };
    }
  }
  return { grid, width, height };
}

/**
 * Renders a grid back to row strings for readable assertions.
 * @param {Array<Array<{age: number}>>} grid - The grid to render.
 * @returns {string[]} One string per row, '#' for alive and '.' for dead.
 */
function toRows(grid) {
  return grid.map((row) => row.map((cell) => (cell.age > 0 ? '#' : '.')).join(''));
}

/**
 * Steps a grid a number of times and returns the final grid plus the last step's stats.
 * @param {Array<Array<{age: number}>>} grid - The starting grid.
 * @param {number} width - Grid width.
 * @param {number} height - Grid height.
 * @param {number} times - How many generations to advance.
 * @returns {{grid: Array<Array<{age: number}>>, stats: {born: number, died: number, oldest: number}}}
 */
function stepTimes(grid, width, height, times) {
  let current = grid;
  let stats = null;
  for (let i = 0; i < times; i++) {
    const result = stepGrid(current, width, height);
    current = result.nextGrid;
    stats = result.stats;
  }
  return { grid: current, stats };
}

// --- countNeighbors -------------------------------------------------------

test('countNeighbors wraps toroidally around both edges', () => {
  const { grid, width, height } = gridFrom([
    '#..',
    '...',
    '...',
  ]);
  // The bottom-right cell sees the top-left cell across both wrapped edges.
  assert.equal(countNeighbors(2, 2, width, height, grid), 1);
});

test('countNeighbors ignores the cell itself and dead cells', () => {
  const { grid, width, height } = gridFrom([
    '#..',
    '.#.',
    '...',
  ]);
  // (0,0) has exactly one live neighbour: the diagonal (1,1).
  assert.equal(countNeighbors(0, 0, width, height, grid), 1);
});

// --- still lifes ----------------------------------------------------------

test('a 2x2 block is a still life and ages every generation', () => {
  const { grid, width, height } = gridFrom([
    '....',
    '.##.',
    '.##.',
    '....',
  ]);

  const { stats } = stepTimes(grid, width, height, 1);

  assert.deepEqual(toRows(stepGrid(grid, width, height).nextGrid), [
    '....',
    '.##.',
    '.##.',
    '....',
  ]);
  assert.deepEqual(stats, { born: 0, died: 0, oldest: 2 });
});

test('a block keeps ageing without ever being born or dying', () => {
  const { grid, width, height } = gridFrom([
    '....',
    '.##.',
    '.##.',
    '....',
  ]);

  const { grid: aged, stats } = stepTimes(grid, width, height, 10);

  assert.deepEqual(stats, { born: 0, died: 0, oldest: 11 });
  assert.deepEqual(aged[1][1], { age: 11 });
});

// --- oscillators ----------------------------------------------------------

test('a horizontal blinker becomes vertical', () => {
  const { grid, width, height } = gridFrom([
    '.......',
    '.......',
    '.......',
    '..###..',
    '.......',
    '.......',
    '.......',
  ]);

  const { nextGrid, stats } = stepGrid(grid, width, height);

  assert.deepEqual(toRows(nextGrid), [
    '.......',
    '.......',
    '...#...',
    '...#...',
    '...#...',
    '.......',
    '.......',
  ]);
  // The two outer cells die, the two cells above and below are born,
  // and the centre survives for a second generation.
  assert.deepEqual(stats, { born: 2, died: 2, oldest: 2 });
  assert.deepEqual(nextGrid[3][3], { age: 2 });
  assert.deepEqual(nextGrid[2][3], { age: 1 });
});

test('a blinker oscillates back to its original shape after two generations', () => {
  const { grid, width, height } = gridFrom([
    '.......',
    '.......',
    '.......',
    '..###..',
    '.......',
    '.......',
    '.......',
  ]);

  const { grid: afterTwo } = stepTimes(grid, width, height, 2);

  assert.deepEqual(toRows(afterTwo), toRows(grid));
});

test('a blinker on the edge wraps instead of dying', () => {
  const { grid, width, height } = gridFrom([
    '###..',
    '.....',
    '.....',
    '.....',
    '.....',
  ]);

  const { nextGrid, stats } = stepGrid(grid, width, height);

  // The vertical blinker straddles the top/bottom border.
  assert.deepEqual(toRows(nextGrid), [
    '.#...',
    '.#...',
    '.....',
    '.....',
    '.#...',
  ]);
  assert.deepEqual(stats, { born: 2, died: 2, oldest: 2 });
});

// --- spaceships -----------------------------------------------------------

test('a glider translates one cell diagonally after four generations', () => {
  const { grid, width, height } = gridFrom([
    '.......',
    '.......',
    '.#.....',
    '..#....',
    '###....',
    '.......',
    '.......',
  ]);

  const { grid: afterFour } = stepTimes(grid, width, height, 4);

  assert.deepEqual(toRows(afterFour), [
    '.......',
    '.......',
    '.......',
    '..#....',
    '...#...',
    '.###...',
    '.......',
  ]);
});

// --- death and survival ---------------------------------------------------

test('an isolated cell dies of loneliness', () => {
  const { grid, width, height } = gridFrom([
    '...',
    '.#.',
    '...',
  ]);

  const { nextGrid, stats } = stepGrid(grid, width, height);

  assert.deepEqual(toRows(nextGrid), ['...', '...', '...']);
  assert.deepEqual(stats, { born: 0, died: 1, oldest: 0 });
});

test('a cell with too many neighbours dies of overcrowding', () => {
  // A plus sign: the centre has four neighbours and dies, the four arms
  // have three each and survive, the four diagonals are born.
  const { grid, width, height } = gridFrom([
    '.......',
    '.......',
    '...#...',
    '..###..',
    '...#...',
    '.......',
    '.......',
  ]);

  const { nextGrid, stats } = stepGrid(grid, width, height);

  assert.deepEqual(toRows(nextGrid), [
    '.......',
    '.......',
    '..###..',
    '..#.#..',
    '..###..',
    '.......',
    '.......',
  ]);
  assert.deepEqual(stats, { born: 4, died: 1, oldest: 2 });
  assert.deepEqual(nextGrid[3][3], { age: 0 }, 'the overcrowded centre dies');
});

test('a dead cell with exactly three neighbours is born', () => {
  const { grid, width, height } = gridFrom([
    '.......',
    '.......',
    '..##...',
    '..#....',
    '.......',
    '.......',
    '.......',
  ]);

  const { nextGrid, stats } = stepGrid(grid, width, height);

  // The cell at (3,3) is dead and has exactly the three live neighbours
  // at (2,2), (3,2) and (2,3), so it is born with age 1.
  assert.deepEqual(nextGrid[3][3], { age: 1 });
  // None of the three existing cells dies: each has two neighbours.
  assert.deepEqual(stats, { born: 1, died: 0, oldest: 2 });
});

test('an empty grid stays empty forever', () => {
  const grid = createEmptyGrid(4, 3);
  const { grid: afterTen, stats } = stepTimes(grid, 4, 3, 10);

  assert.deepEqual(toRows(afterTen), ['....', '....', '....']);
  assert.deepEqual(stats, { born: 0, died: 0, oldest: 0 });
});

test('stepping does not mutate the grid it was given', () => {
  const { grid, width, height } = gridFrom([
    '.....',
    '.....',
    '.###.',
    '.....',
    '.....',
  ]);
  const before = JSON.stringify(grid);

  stepGrid(grid, width, height);

  assert.equal(JSON.stringify(grid), before);
});

// --- grid construction ----------------------------------------------------

test('createEmptyGrid gives every cell its own object', () => {
  const grid = createEmptyGrid(3, 3);
  grid[0][0].age = 5;

  assert.equal(grid[0][1].age, 0);
  assert.equal(grid[1][0].age, 0);
});

test('createRandomGrid accepts an injected source of randomness', () => {
  const alwaysAlive = createRandomGrid(2, 2, () => 1);
  const alwaysDead = createRandomGrid(2, 2, () => 0);

  assert.deepEqual(toRows(alwaysAlive), ['##', '##']);
  assert.deepEqual(toRows(alwaysDead), ['..', '..']);
});

// --- resize ---------------------------------------------------------------

test('growing a grid centres the old cells and fills the rest with dead ones', () => {
  const { grid } = gridFrom([
    '##',
    '##',
  ]);

  const grown = resizeGrid(grid, 2, 2, 4, 4);

  assert.deepEqual(toRows(grown), [
    '....',
    '.##.',
    '.##.',
    '....',
  ]);
});

test('shrinking a grid keeps the centre and drops the edges', () => {
  const { grid } = gridFrom([
    '####',
    '####',
    '####',
    '####',
  ]);

  const shrunk = resizeGrid(grid, 4, 4, 2, 2);

  assert.deepEqual(toRows(shrunk), ['##', '##']);
});

test('resizing to a very different size never throws or leaves undefined cells', () => {
  const { grid } = gridFrom([
    '#####',
    '#####',
    '#####',
  ]);

  const grown = resizeGrid(grid, 5, 3, 40, 20);
  const shrunk = resizeGrid(grid, 5, 3, 1, 1);

  assert.equal(grown.length, 20);
  assert.equal(grown[0].length, 40);
  assert.ok(grown.flat().every((cell) => cell && typeof cell.age === 'number'));
  assert.equal(shrunk.length, 1);
  assert.equal(shrunk[0].length, 1);
});

test('resizing does not alias cells between the old and new grid', () => {
  const { grid } = gridFrom([
    '##',
    '##',
  ]);

  const grown = resizeGrid(grid, 2, 2, 4, 4);
  grown[1][1].age = 99;

  assert.equal(grid[0][0].age, 1);
});

// --- statistics -----------------------------------------------------------

test('countAlive reports counts and a one-decimal percentage', () => {
  const { grid } = gridFrom([
    '####',
    '####',
    '....',
    '....',
  ]);

  assert.deepEqual(countAlive(grid, 4, 4), {
    aliveCount: 8,
    totalCells: 16,
    percentage: '50.0',
  });
});

test('countAlive on an empty grid reports 0.0', () => {
  assert.deepEqual(countAlive(createEmptyGrid(4, 4), 4, 4), {
    aliveCount: 0,
    totalCells: 16,
    percentage: '0.0',
  });
});
