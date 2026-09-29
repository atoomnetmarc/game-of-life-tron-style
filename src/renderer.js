"use strict";

import * as gridState from './gridState.js';
import { computeCellSize, computeGridTemplate } from './gridLayout.js';

// DOM Element References (Consider passing these in during initialization for better decoupling)
const gridContainer = document.getElementById("grid-container");
const mainContainer = document.querySelector(".container");
const titleElement = document.querySelector(".container h1");
const controlsElement = document.querySelector(".controls");
const infoElement = document.querySelector(".info");
const bodyElement = document.body;

// Cell elements, indexed [y][x]. Mounted once per size change and reused.
let cellElements = [];
let mountedWidth = 0;
let mountedHeight = 0;

/**
 * Calculates and applies the optimal cell size based on available container space.
 *
 * This measures the DOM; the arithmetic lives in the pure gridLayout module.
 * Individual cells take their size from the `--cell-size` custom property
 * via style.css, so this costs two style writes no matter how big the grid is.
 */
export function updateGridAppearance() {
  const width = gridState.getWidth();
  const height = gridState.getHeight();

  if (!gridContainer || !mainContainer || width <= 0 || height <= 0) {
    console.warn("Cannot update grid appearance: Missing elements or invalid grid dimensions.");
    return;
  }

  // Get container dimensions and padding
  const containerStyle = window.getComputedStyle(mainContainer);
  const containerPaddingX = parseFloat(containerStyle.paddingLeft) + parseFloat(containerStyle.paddingRight);
  const containerPaddingY = parseFloat(containerStyle.paddingTop) + parseFloat(containerStyle.paddingBottom);

  // Get available space within the container
  const availableWidth = mainContainer.clientWidth - containerPaddingX;

  // Calculate available height by subtracting heights of other elements
  let nonGridElementsHeight = 0;
  [titleElement, controlsElement, infoElement].forEach(el => {
    if (el) {
      const style = window.getComputedStyle(el);
      nonGridElementsHeight += el.offsetHeight + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
    }
  });

  const gridStyle = window.getComputedStyle(gridContainer);
  nonGridElementsHeight += parseFloat(gridStyle.marginTop) + parseFloat(gridStyle.marginBottom);

  const bodyStyle = window.getComputedStyle(bodyElement);
  const bodyPaddingY = parseFloat(bodyStyle.paddingTop) + parseFloat(bodyStyle.paddingBottom);
  const totalPaddingY = bodyPaddingY + containerPaddingY;

  const availableHeight = window.innerHeight - totalPaddingY - nonGridElementsHeight;

  // The cell size arithmetic itself lives in gridLayout.js and is pure.
  const cellSize = computeCellSize({
    availableWidth,
    availableHeight,
    columns: width,
    rows: height,
  });

  // Apply the calculated size to the grid container
  const template = computeGridTemplate({ columns: width, rows: height, cellSize });
  gridContainer.style.gridTemplateColumns = template.columns;
  gridContainer.style.gridTemplateRows = template.rows;

  // Publish the size on the container so other modules (painter) can read
  // the same number instead of reverse-engineering it from the CSS.
  gridContainer.style.setProperty('--cell-size', `${cellSize}px`);
}


/**
 * Applies the state of a single cell to its element.
 *
 * Age is the single source of truth: age 0 is dead, age 1 is newly alive,
 * anything higher is alive and old.
 *
 * @param {number} x
 * @param {number} y
 * @returns {void}
 */
function applyCellState(x, y) {
  const cell = cellElements[y]?.[x];
  if (!cell) return;

  const state = gridState.getCellState(x, y);

  if (!state) {
    cell.classList.add("dead");
    cell.classList.remove("live", "newly-alive");
    return;
  }

  cell.classList.toggle("live", state.age > 0);
  cell.classList.toggle("dead", state.age === 0);
  cell.classList.toggle("newly-alive", state.age === 1);
}

/**
 * Creates the cell elements for the current grid dimensions.
 *
 * This is the only expensive operation in this module and it only runs when
 * the dimensions actually changed. Painting reuses the elements.
 *
 * @returns {void}
 */
export function mountGrid() {
  if (!gridContainer) {
    console.error("Grid container not found for rendering.");
    return;
  }

  const width = gridState.getWidth();
  const height = gridState.getHeight();

  if (cellElements.length && mountedWidth === width && mountedHeight === height) {
    return; // Structure is already in place.
  }

  gridContainer.innerHTML = "";
  cellElements = [];

  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) {
      const cell = document.createElement("div");
      cell.classList.add("cell", "dead");
      // Store coordinates for event handling (e.g., painting)
      cell.dataset.x = x;
      cell.dataset.y = y;
      gridContainer.appendChild(cell);
      row.push(cell);
    }
    cellElements.push(row);
  }

  mountedWidth = width;
  mountedHeight = height;

  // The container now has rows and columns to measure against.
  updateGridAppearance();
}

/**
 * Repaints every cell from the current grid state.
 * Cheap relative to mounting: it only toggles classes on existing elements.
 * @returns {void}
 */
export function paintGeneration() {
  const width = gridState.getWidth();
  const height = gridState.getHeight();

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      applyCellState(x, y);
    }
  }
}

/**
 * Repaints a single cell. Used while painting, where rebuilding or even
 * repainting the whole grid would be wasteful.
 * @param {number} x
 * @param {number} y
 * @returns {void}
 */
export function paintCell(x, y) {
  mountGrid();
  applyCellState(x, y);
}

/**
 * Brings the DOM in line with the current grid state, mounting the cell
 * elements if the dimensions changed.
 * @returns {void}
 */
export function renderGrid() {
  mountGrid();
  paintGeneration();
}