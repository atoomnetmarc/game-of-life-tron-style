"use strict";

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createWorkerStepper } from '../src/workerStepper.js';

/**
 * A fake Worker that records what was posted and lets the test reply.
 * @returns {object} A Worker-shaped object.
 */
function createFakeWorker() {
  return {
    posted: [],
    postMessage(payload) {
      this.posted.push(payload);
    },
    /** Simulates the worker answering. */
    reply(data) {
      this.onmessage({ data });
    },
    /** Simulates the worker failing. */
    fail(message) {
      this.onerror({ message });
    },
  };
}

// --- the happy path -------------------------------------------------------

test('a step posts the grid and its dimensions', () => {
  const worker = createFakeWorker();
  const stepper = createWorkerStepper(worker);
  const grid = [[{ age: 1 }]];

  stepper.step(grid, 1, 1);

  assert.deepEqual(worker.posted, [{ grid, width: 1, height: 1 }]);
});

test('a step resolves with the worker result', async () => {
  const worker = createFakeWorker();
  const stepper = createWorkerStepper(worker);
  const result = { nextGrid: [[{ age: 2 }]], stats: { born: 1, died: 0, oldest: 2 } };

  const pending = stepper.step([[{ age: 1 }]], 1, 1);
  worker.reply(result);

  assert.deepEqual(await pending, result);
});

// --- correlating requests and responses -----------------------------------

test('concurrent steps are answered in order', async () => {
  const worker = createFakeWorker();
  const stepper = createWorkerStepper(worker);

  const first = stepper.step([['a']], 1, 1);
  const second = stepper.step([['b']], 1, 1);

  worker.reply('first');
  worker.reply('second');

  assert.equal(await first, 'first', 'the oldest request gets the oldest reply');
  assert.equal(await second, 'second');
});

test('a step after a reply still works', async () => {
  const worker = createFakeWorker();
  const stepper = createWorkerStepper(worker);

  const first = stepper.step([['a']], 1, 1);
  worker.reply('one');
  await first;

  const second = stepper.step([['b']], 1, 1);
  worker.reply('two');

  assert.equal(await second, 'two');
});

test('an unexpected reply does not throw', () => {
  const worker = createFakeWorker();
  createWorkerStepper(worker);

  // Nobody is waiting; this must be harmless.
  assert.doesNotThrow(() => worker.reply('nobody asked'));
});

// --- failures -------------------------------------------------------------

test('a worker error rejects every waiting step', async () => {
  const worker = createFakeWorker();
  const stepper = createWorkerStepper(worker);
  const first = stepper.step([['a']], 1, 1);
  const second = stepper.step([['b']], 1, 1);

  worker.fail('it broke');

  await assert.rejects(first, /it broke/);
  await assert.rejects(second, /it broke/);
});

test('a worker error is reported to the optional error handler', async () => {
  const worker = createFakeWorker();
  const errors = [];
  const stepper = createWorkerStepper(worker, (error) => errors.push(error.message));
  const pending = stepper.step([['a']], 1, 1);

  worker.fail('kaput');
  await assert.rejects(pending, /kaput/);

  assert.deepEqual(errors, ['kaput']);
});

test('the stepper recovers after a worker error', async () => {
  const worker = createFakeWorker();
  const stepper = createWorkerStepper(worker);
  const failing = stepper.step([['a']], 1, 1);
  worker.fail('transient');
  await assert.rejects(failing);

  const recovered = stepper.step([['b']], 1, 1);
  worker.reply('back');

  assert.equal(await recovered, 'back');
});
