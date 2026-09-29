"use strict";

/**
 * Grid layout arithmetic.
 *
 * This module owns one invariant: how big a cell is, given the space
 * available and the number of columns/rows. It is pure so it can be
 * tested without a browser. Measuring the DOM is the caller's job.
 */

/** The smallest cell we are willing to draw, in CSS pixels. */
export const MIN_CELL_SIZE = 1;

/**
 * Computes the square cell size that fills the available space best.
 *
 * Cells are square, so the binding constraint is whichever of the two
 * axes yields the smaller cell. Both are floored so the grid never
 * overflows its container by a fraction of a pixel.
 *
 * @param {object} options
 * @param {number} options.availableWidth  Usable width in pixels.
 * @param {number} options.availableHeight Usable height in pixels.
 * @param {number} options.columns         Number of grid columns.
 * @param {number} options.rows            Number of grid rows.
 * @returns {number} Cell size in pixels, at least MIN_CELL_SIZE.
 */
export function computeCellSize({ availableWidth, availableHeight, columns, rows }) {
  if (!Number.isFinite(availableWidth) || !Number.isFinite(availableHeight)) {
    return MIN_CELL_SIZE;
  }
  if (!Number.isFinite(columns) || !Number.isFinite(rows) || columns <= 0 || rows <= 0) {
    return MIN_CELL_SIZE;
  }

  const byWidth = Math.floor(availableWidth / columns);
  const byHeight = Math.floor(availableHeight / rows);

  return Math.max(MIN_CELL_SIZE, Math.min(byWidth, byHeight));
}

/**
 * Builds the CSS grid template value for a grid of the given size.
 *
 * @param {number} columns
 * @param {number} rows
 * @param {number} cellSize
 * @returns {{columns: string, rows: string}}
 */
export function computeGridTemplate({ columns, rows, cellSize }) {
  return {
    columns: `repeat(${columns}, ${cellSize}px)`,
    rows: `repeat(${rows}, ${cellSize}px)`,
  };
}
