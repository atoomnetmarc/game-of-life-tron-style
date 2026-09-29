// gridLayout.test.js
import { test } from "node:test";
import assert from "node:assert/strict";

import { MIN_CELL_SIZE, computeCellSize, computeGridTemplate } from "../src/gridLayout.js";

test("computeCellSize: takes the binding axis", () => {
  // Wide but short -> height binds.
  assert.equal(
    computeCellSize({ availableWidth: 1000, availableHeight: 300, columns: 10, rows: 10 }),
    30
  );
  // Narrow but tall -> width binds.
  assert.equal(
    computeCellSize({ availableWidth: 300, availableHeight: 1000, columns: 10, rows: 10 }),
    30
  );
});

test("computeCellSize: floors so the grid never overflows by a fraction", () => {
  const size = computeCellSize({
    availableWidth: 105,
    availableHeight: 1000,
    columns: 10,
    rows: 10,
  });
  assert.equal(size, 10);
  assert.ok(size * 10 <= 105);
});

test("computeCellSize: never returns less than one pixel", () => {
  assert.equal(
    computeCellSize({ availableWidth: 0, availableHeight: 0, columns: 50, rows: 50 }),
    MIN_CELL_SIZE
  );
  assert.equal(
    computeCellSize({ availableWidth: -100, availableHeight: 500, columns: 10, rows: 10 }),
    MIN_CELL_SIZE
  );
});

test("computeCellSize: degenerate dimensions fall back to the minimum", () => {
  for (const bad of [{ columns: 0, rows: 10 }, { columns: 10, rows: 0 }, { columns: -3, rows: 4 }]) {
    assert.equal(
      computeCellSize({ availableWidth: 500, availableHeight: 500, ...bad }),
      MIN_CELL_SIZE
    );
  }
});

test("computeCellSize: non-numeric measurements fall back to the minimum", () => {
  assert.equal(
    computeCellSize({ availableWidth: NaN, availableHeight: 500, columns: 10, rows: 10 }),
    MIN_CELL_SIZE
  );
  assert.equal(
    computeCellSize({
      availableWidth: 500,
      availableHeight: 500,
      columns: Number.NaN,
      rows: 10,
    }),
    MIN_CELL_SIZE
  );
});

test("computeCellSize: a wider grid of the same area yields smaller cells", () => {
  const square = computeCellSize({ availableWidth: 400, availableHeight: 400, columns: 10, rows: 10 });
  const wide = computeCellSize({ availableWidth: 400, availableHeight: 400, columns: 40, rows: 10 });
  assert.equal(square, 40);
  assert.equal(wide, 10);
});

test("computeGridTemplate: renders a css grid template", () => {
  const template = computeGridTemplate({ columns: 12, rows: 8, cellSize: 17 });
  assert.equal(template.columns, "repeat(12, 17px)");
  assert.equal(template.rows, "repeat(8, 17px)");
});

test("computeGridTemplate: rows and columns do not get swapped", () => {
  const template = computeGridTemplate({ columns: 3, rows: 20, cellSize: 5 });
  assert.equal(template.columns, "repeat(3, 5px)");
  assert.equal(template.rows, "repeat(20, 5px)");
});
