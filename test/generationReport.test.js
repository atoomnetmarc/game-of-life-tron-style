"use strict";

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGenerationReport } from '../src/generationReport.js';

// --- initial state --------------------------------------------------------

test('a fresh report starts at zero', () => {
  const report = createGenerationReport();

  assert.deepEqual(report.getSnapshot(), {
    born: 0,
    died: 0,
    totalBorn: 0,
    totalDied: 0,
    oldestCurrent: 0,
    oldestHistoric: 0,
  });
});

// --- accumulating ---------------------------------------------------------

test('recording one step sets both the last-step and the total counts', () => {
  const report = createGenerationReport();

  const snapshot = report.record({ born: 3, died: 1, oldest: 2 });

  assert.deepEqual(snapshot, {
    born: 3,
    died: 1,
    totalBorn: 3,
    totalDied: 1,
    oldestCurrent: 2,
    oldestHistoric: 2,
  });
});

test('totals accumulate across steps while the last-step counts only show the newest step', () => {
  const report = createGenerationReport();

  report.record({ born: 3, died: 1, oldest: 2 });
  const snapshot = report.record({ born: 5, died: 0, oldest: 1 });

  assert.equal(snapshot.born, 5, 'last step born');
  assert.equal(snapshot.died, 0, 'last step died');
  assert.equal(snapshot.totalBorn, 8, '3 + 5');
  assert.equal(snapshot.totalDied, 1, '1 + 0');
  assert.equal(snapshot.oldestCurrent, 1, 'last step oldest');
});

test('the historic oldest only ever ratchets upwards', () => {
  const report = createGenerationReport();

  report.record({ born: 0, died: 0, oldest: 12 });
  const snapshot = report.record({ born: 0, died: 0, oldest: 2 });

  assert.equal(snapshot.oldestCurrent, 2, 'the current oldest can drop');
  assert.equal(snapshot.oldestHistoric, 12, 'the historic oldest must not');
});

test('a step that ends the oldest cell still keeps the historic peak', () => {
  const report = createGenerationReport();

  report.record({ born: 0, died: 0, oldest: 40 });
  const snapshot = report.record({ born: 0, died: 9, oldest: 0 });

  assert.equal(snapshot.oldestHistoric, 40);
  assert.equal(snapshot.oldestCurrent, 0);
  assert.equal(snapshot.totalDied, 9);
});

// --- resetting ------------------------------------------------------------

test('reset clears the history and the last step', () => {
  const report = createGenerationReport();
  report.record({ born: 4, died: 4, oldest: 7 });

  const snapshot = report.reset();

  assert.deepEqual(snapshot, {
    born: 0,
    died: 0,
    totalBorn: 0,
    totalDied: 0,
    oldestCurrent: 0,
    oldestHistoric: 0,
  });
});

test('recording continues correctly after a reset', () => {
  const report = createGenerationReport();
  report.record({ born: 10, died: 10, oldest: 9 });
  report.reset();

  const snapshot = report.record({ born: 2, died: 1, oldest: 1 });

  assert.equal(snapshot.totalBorn, 2, 'the old run must not leak into the new one');
  assert.equal(snapshot.totalDied, 1);
  assert.equal(snapshot.oldestHistoric, 1);
});

// --- isolation and immutability -------------------------------------------

test('two reports do not share state', () => {
  const first = createGenerationReport();
  const second = createGenerationReport();

  first.record({ born: 100, died: 50, oldest: 20 });

  assert.deepEqual(second.getSnapshot(), {
    born: 0,
    died: 0,
    totalBorn: 0,
    totalDied: 0,
    oldestCurrent: 0,
    oldestHistoric: 0,
  });
});

test('an earlier snapshot is not mutated by later records', () => {
  const report = createGenerationReport();

  const first = report.record({ born: 1, died: 1, oldest: 1 });
  report.record({ born: 1, died: 1, oldest: 1 });

  assert.equal(first.totalBorn, 1, 'the old snapshot is a value, not a window');
  assert.equal(report.getSnapshot().totalBorn, 2);
});

test('getSnapshot does not advance the report', () => {
  const report = createGenerationReport();
  report.record({ born: 2, died: 1, oldest: 3 });

  report.getSnapshot();
  report.getSnapshot();

  assert.equal(report.getSnapshot().totalBorn, 2);
});
