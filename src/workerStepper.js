"use strict";

/**
 * Worker adapter: turns a `Worker` into the stepper port the Simulation
 * Controller expects. It owns the request/response correlation so the
 * controller never has to know that messages are involved.
 *
 * This is the seam between the simulation and the browser's Web Worker.
 */

/**
 * Wraps a Worker as a stepper port.
 * @param {Worker} worker - The worker running the life core.
 * @param {(error: Error) => void} [onError] - Called when the worker itself fails.
 * @returns {{step: (grid: Array, width: number, height: number) => Promise<{nextGrid: Array, stats: object}>}}
 */
export function createWorkerStepper(worker, onError) {
  // Requests are answered in order, so a FIFO is enough to correlate them.
  const pending = [];

  worker.onmessage = (e) => {
    const request = pending.shift();
    if (request) {
      request.resolve(e.data);
    }
  };

  worker.onerror = (error) => {
    const failure = new Error(error.message || "Worker error");
    // Reject everything still waiting; the controller will pause and announce it.
    while (pending.length > 0) {
      pending.shift().reject(failure);
    }
    if (onError) {
      onError(failure);
    }
  };

  return {
    /**
     * Requests one generation from the worker.
     * @param {Array} grid - The current grid.
     * @param {number} width - Grid width.
     * @param {number} height - Grid height.
     * @returns {Promise<{nextGrid: Array, stats: object}>} Resolves with the step result.
     */
    step(grid, width, height) {
      return new Promise((resolve, reject) => {
        pending.push({ resolve, reject });
        worker.postMessage({ grid, width, height });
      });
    },
  };
}
