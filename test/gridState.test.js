import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyGrid } from '../src/lifeCore.js';
import * as gridState from '../src/gridState.js';

test('a cell painted during a step survives the result of that step', () => {
  gridState.initializeGrid(3, 3);
  gridState.clearGrid();
  gridState.setCellState(0, 0, 1);
  gridState.startStep();
  gridState.setCellState(1, 2, 1);
  gridState.updateGrid(createEmptyGrid(3, 3));

  assert.equal(gridState.getCellState(1, 2).age, 1);
  assert.equal(gridState.getCellState(0, 0).age, 0, 'a cell painted before the step follows the rules');
});
