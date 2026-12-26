"use strict";

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createSimulationController } from '../src/simulationController.js';

/**
 * A fake grid that records what the controller did to it.
 * @returns {object} A grid port plus a `calls` log.
 */
function createFakeGrid() {
  const calls = [];
  let generation = 0;
  let current = [['cell']];
  return {
    calls,
    startStep: () => {},
    getGrid: () => current,
    getWidth: () => 3,
    getHeight: () => 3,
    getGenerationCount: () => generation,
    getAliveStats: () => ({ aliveCount: 1, totalCells: 9, percentage: '11.1' }),
    updateGrid: (nextGrid) => {
      generation++;
      current = nextGrid;
      calls.push(`updateGrid:${nextGrid[0][0]}`);
    },
    // Clearing keeps the generation count, resetting starts a new run.
    clearGrid: () => {
      current = [['cleared']];
      calls.push('clearGrid');
    },
    resetGrid: () => {
      generation = 0;
      current = [['reset']];
      calls.push('resetGrid');
    },
  };
}

/**
 * A fake stepper whose results are resolved by the test, one generation at a
 * time. This is what makes the timing of a step controllable.
 * @returns {object} A stepper port plus helpers to settle pending requests.
 */
function createFakeStepper() {
  const requests = [];
  const step = (grid, width, height) =>
    new Promise((resolve, reject) => {
      requests.push({ grid, width, height, resolve, reject });
    });
  return {
    step,
    requests,
    get pending() {
      return requests.length;
    },
    /**
     * Resolves the oldest pending step, generating the next grid.
     * @param {{born: number, died: number, oldest: number}} [stats] - Stats to report.
     * @returns {void}
     */
    settle(stats = { born: 1, died: 0, oldest: 1 }) {
      requests.shift().resolve({ nextGrid: [['settled']], stats });
    },
    /**
     * Rejects the oldest pending step.
     * @param {Error} [error] - The failure to report.
     * @returns {void}
     */
    fail(error = new Error('boom')) {
      requests.shift().reject(error);
    },
  };
}

/**
 * A fake timer that records what was scheduled and lets the test fire it.
 * @returns {object} A timer port plus helpers.
 */
function createFakeTimer() {
  const scheduled = [];
  const cancelled = [];
  let nextId = 1;
  return {
    scheduled,
    cancelled,
    schedule: (fn, ms) => {
      const id = nextId++;
      scheduled.push({ id, fn, ms });
      return id;
    },
    cancel: (id) => cancelled.push(id),
  };
}

/**
 * Builds a controller wired to the fakes above.
 * @returns {{controller: object, grid: object, stepper: object, timer: object, views: object[]}}
 */
function setup({ initialSpeed = 100 } = {}) {
  const grid = createFakeGrid();
  const stepper = createFakeStepper();
  const timer = createFakeTimer();
  const views = [];
  const controller = createSimulationController({ grid, stepper, timer, initialSpeed });
  controller.onChange((view) => views.push(view));
  return { controller, grid, stepper, timer, views };
}

/** Lets queued promise callbacks run. */
const settleMicrotasks = () => new Promise((resolve) => setImmediate(resolve));

// --- starting and pausing -------------------------------------------------

test('start requests a step and reports that it is running', () => {
  const { controller, stepper, views } = setup();

  controller.start();

  assert.equal(controller.isRunning(), true);
  assert.equal(stepper.pending, 1);
  assert.equal(views.at(-1).isRunning, true);
});

test('start twice does not request a second step', () => {
  const { controller, stepper } = setup();

  controller.start();
  controller.start();

  assert.equal(stepper.pending, 1);
});

test('pause reports that it stopped and cancels the pending schedule', async () => {
  const { controller, stepper, timer, views } = setup();
  controller.start();
  stepper.settle();
  await settleMicrotasks();
  assert.equal(timer.scheduled.length, 1);

  controller.pause();

  assert.equal(controller.isRunning(), false);
  assert.deepEqual(timer.cancelled, [timer.scheduled[0].id]);
  assert.equal(views.at(-1).isRunning, false);
});

test('toggle flips the running state both ways', () => {
  const { controller } = setup();

  assert.equal(controller.toggle(), true);
  assert.equal(controller.toggle(), false);
});

test('pause when already paused is a no-op', () => {
  const { controller, stepper, views } = setup();
  const viewsBefore = views.length;

  assert.equal(controller.pause(), false);
  assert.equal(views.length, viewsBefore, 'nothing changed, so nothing is announced');
  assert.equal(stepper.pending, 0);
});

// --- the loop -------------------------------------------------------------

test('each result schedules exactly one more step at the configured speed', async () => {
  const { controller, stepper, timer } = setup({ initialSpeed: 250 });
  controller.start();
  stepper.settle();
  await settleMicrotasks();

  assert.equal(timer.scheduled.length, 1);
  assert.equal(timer.scheduled[0].ms, 250);
});

test('running the scheduled function advances another generation', async () => {
  const { controller, stepper, timer, grid } = setup();
  controller.start();
  stepper.settle();
  await settleMicrotasks();

  timer.scheduled[0].fn();
  stepper.settle();
  await settleMicrotasks();

  assert.deepEqual(grid.calls, ['updateGrid:settled', 'updateGrid:settled']);
  assert.equal(timer.scheduled.length, 2);
});

test('a new step is not scheduled while one is still in flight', () => {
  const { controller, stepper, timer } = setup();
  controller.start();

  // The timer fired but the previous result has not come back yet.
  assert.equal(stepper.pending, 1);
  assert.equal(timer.scheduled.length, 0, 'nothing may be scheduled before the result lands');
});

// --- pausing mid-flight ---------------------------------------------------

test('pausing while a step is in flight still applies the result', async () => {
  const { controller, stepper, grid, views } = setup();
  controller.start();
  controller.pause();

  stepper.settle();
  await settleMicrotasks();

  assert.equal(grid.calls.length, 1, 'the pending result is not thrown away');
  assert.equal(grid.calls[0], 'updateGrid:settled');
  assert.equal(views.at(-1).stats.generation, 1);
});

test('pausing while a step is in flight does not schedule another step', async () => {
  const { controller, stepper, timer } = setup();
  controller.start();
  controller.pause();

  stepper.settle();
  await settleMicrotasks();

  assert.equal(timer.scheduled.length, 0, 'the loop must actually stop');
});

test('a manual step still works after pausing mid-flight', async () => {
  const { controller, stepper, grid } = setup();
  controller.start();
  controller.pause();
  stepper.settle();
  await settleMicrotasks();

  assert.equal(controller.stepOnce(), true);
  stepper.settle();
  await settleMicrotasks();

  assert.equal(grid.calls.length, 2);
});

// --- manual steps ---------------------------------------------------------

test('a manual step is ignored while running', () => {
  const { controller, stepper } = setup();
  controller.start();

  assert.equal(controller.stepOnce(), false);
  assert.equal(stepper.pending, 1, 'no overlapping request');
});

test('a manual step is ignored while another step is in flight', () => {
  const { controller, stepper } = setup();

  assert.equal(controller.stepOnce(), true);
  assert.equal(controller.stepOnce(), false, 'the second click must not overlap');
  assert.equal(stepper.pending, 1);
});

test('a manual step announces the result and does not schedule a next step', async () => {
  const { controller, stepper, timer, views } = setup();

  controller.stepOnce();
  stepper.settle({ born: 4, died: 2, oldest: 7 });
  await settleMicrotasks();

  assert.equal(timer.scheduled.length, 0);
  assert.equal(views.at(-1).stats.born, 4);
  assert.equal(views.at(-1).stats.totalBorn, 4);
  assert.equal(views.at(-1).gridChanged, true);
});

// --- clear and reset ------------------------------------------------------

test('clear pauses, empties the grid, forgets the history and keeps the generation', async () => {
  const { controller, stepper, grid, views } = setup();
  controller.start();
  stepper.settle({ born: 5, died: 5, oldest: 9 });
  await settleMicrotasks();
  const generationBefore = controller.getStatsView().generation;

  controller.clear();

  assert.equal(controller.isRunning(), false);
  assert.ok(grid.calls.includes('clearGrid'));
  const stats = controller.getStatsView();
  assert.equal(stats.totalBorn, 0);
  assert.equal(stats.oldestHistoric, 0);
  assert.equal(stats.generation, generationBefore, 'clearing keeps the generation count');
  assert.equal(views.at(-1).gridChanged, true);
});

test('reset pauses, randomises the grid and starts a new run at generation zero', async () => {
  const { controller, stepper, grid, views } = setup();
  controller.start();
  stepper.settle({ born: 5, died: 5, oldest: 9 });
  await settleMicrotasks();

  controller.reset();

  assert.equal(controller.isRunning(), false);
  assert.ok(grid.calls.includes('resetGrid'));
  const stats = controller.getStatsView();
  assert.equal(stats.totalBorn, 0);
  assert.equal(stats.generation, 0);
  assert.equal(views.at(-1).gridChanged, true);
});

test('clear and reset leave no scheduled step behind', async () => {
  const { controller, stepper, timer } = setup();
  controller.start();
  stepper.settle();
  await settleMicrotasks();
  assert.equal(timer.scheduled.length, 1);

  controller.clear();
  assert.equal(timer.cancelled.length, 1);
});

for (const action of ['clear', 'reset']) {
  test(`${action} discards the result of a step in flight`, async () => {
    const { controller, stepper, grid } = setup();
    controller.start();
    controller[action]();
    stepper.settle();
    await settleMicrotasks();

    assert.ok(!grid.calls.includes('updateGrid:settled'));
    assert.equal(controller.getStatsView().totalBorn, 0);
    assert.equal(stepper.pending, 0);
  });
}

test('replacing the grid mid-flight while running steps the new grid', async () => {
  const { controller, stepper, grid } = setup();
  controller.start();
  controller.pause();
  grid.clearGrid();
  controller.start();
  stepper.settle();
  await settleMicrotasks();

  assert.ok(!grid.calls.includes('updateGrid:settled'));
  assert.equal(stepper.pending, 1);
  assert.deepEqual(stepper.requests[0].grid, [['cleared']]);
});

// --- speed ----------------------------------------------------------------

test('a new speed applies to the next scheduled step', async () => {
  const { controller, stepper, timer } = setup({ initialSpeed: 500 });
  controller.start();

  controller.setSpeed(120);
  stepper.settle();
  await settleMicrotasks();

  assert.equal(timer.scheduled[0].ms, 120);
});

test('a negative speed is clamped to zero', () => {
  const { controller } = setup();
  controller.setSpeed(-50);
  assert.equal(controller.getSpeed(), 0);
});

test('a speed change is announced but does not claim the grid changed', () => {
  const { controller, views } = setup();
  controller.setSpeed(250);
  assert.equal(views.at(-1).gridChanged, false);
  assert.equal(views.at(-1).speed, 250);
});

// --- failures -------------------------------------------------------------

test('a failing step pauses the simulation and announces the stopped state', async () => {
  const { controller, stepper, timer, views } = setup();
  controller.start();

  stepper.fail();
  await settleMicrotasks();

  assert.equal(controller.isRunning(), false);
  assert.equal(views.at(-1).isRunning, false);
  assert.equal(timer.scheduled.length, 0, 'a broken loop must not keep scheduling');
});

test('the simulation can be restarted after a failure', async () => {
  const { controller, stepper } = setup();
  controller.start();
  stepper.fail();
  await settleMicrotasks();

  controller.start();
  assert.equal(controller.isRunning(), true);
  assert.equal(stepper.pending, 1);
});

// --- announcements --------------------------------------------------------

test('the view carries the grid dimensions the stepper needs', () => {
  const { controller, stepper } = setup();
  controller.start();

  assert.deepEqual(
    { grid: stepper.requests[0].grid, width: stepper.requests[0].width, height: stepper.requests[0].height },
    { grid: [['cell']], width: 3, height: 3 }
  );
});

test('a listener can unsubscribe', () => {
  const { controller, views } = setup();
  const seen = [];
  const unsubscribe = controller.onChange((view) => seen.push(view.isRunning));

  controller.start();
  unsubscribe();
  controller.pause();

  assert.equal(seen.length, 1);
  assert.ok(views.length > 1, 'the other listener is unaffected');
});

test('every result carries the running totals, not just the last step', async () => {
  const { controller, stepper, timer, views } = setup();
  controller.start();

  stepper.settle({ born: 3, died: 1, oldest: 2 });
  await settleMicrotasks();
  // Drive the next generation the way the loop would.
  timer.scheduled.at(-1).fn();
  stepper.settle({ born: 2, died: 0, oldest: 1 });
  await settleMicrotasks();

  const last = views.at(-1).stats;
  assert.equal(last.born, 2, 'last step');
  assert.equal(last.totalBorn, 5, 'accumulated');
  assert.equal(last.totalDied, 1);
  assert.equal(last.oldestCurrent, 1);
  assert.equal(last.oldestHistoric, 2, 'the peak is remembered');
});
