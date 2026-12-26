"use strict";

import { createGenerationReport } from './generationReport.js';
import { DEFAULT_SPEED } from './config.js';

/**
 * The Simulation Controller is a state machine. It owns exactly four things:
 * whether the simulation is running, how fast it runs, whether a step is
 * already in flight, and the cumulative history.
 *
 * It deliberately knows nothing about the DOM, the renderer or the UI. It
 * receives a grid, a stepper and a timer, and it announces every change through
 * `onChange`. The composition root in `main.js` decides who listens.
 *
 * Domain vocabulary:
 * - **Step**: one application of the Life rules, delegated to the stepper.
 * - **In flight**: a step has been requested but its result has not arrived.
 * - **View**: the `{stats, isRunning, speed, gridChanged}` value handed to listeners.
 */

/**
 * The default timer, backed by the browser's `setTimeout`.
 * @returns {{schedule: (fn: Function, ms: number) => *, cancel: (id: *) => void}}
 */
function createDefaultTimer() {
  return {
    schedule: (fn, ms) => setTimeout(fn, ms),
    cancel: (id) => clearTimeout(id),
  };
}

/**
 * Creates a Simulation Controller.
 * @param {object} deps - The injected ports.
 * @param {object} deps.grid - The grid state module (getGrid, getWidth, getHeight, updateGrid, getGenerationCount, getAliveStats, clearGrid, resetGrid).
 * @param {{step: (grid: Array, width: number, height: number) => Promise<{nextGrid: Array, stats: object}>}} deps.stepper - Runs one step and resolves with the result.
 * @param {{schedule: Function, cancel: Function}} [deps.timer] - Timer port, defaults to setTimeout.
 * @param {number} [deps.initialSpeed] - Starting delay between steps in milliseconds.
 * @returns {object} The controller interface.
 */
export function createSimulationController({ grid, stepper, timer = createDefaultTimer(), initialSpeed = DEFAULT_SPEED }) {
  // The single owner of the cumulative history.
  const report = createGenerationReport();

  let isRunning = false;
  let speed = initialSpeed;
  let timerId = null;
  let inFlight = false;
  const listeners = new Set();

  /**
   * Reads the current stats without advancing anything.
   * @returns {object} Report snapshot plus generation and alivePercent.
   */
  function getStatsView() {
    return {
      ...report.getSnapshot(),
      generation: grid.getGenerationCount(),
      alivePercent: grid.getAliveStats().percentage,
    };
  }

  /**
   * Announces the current state to every listener.
   * @param {boolean} [gridChanged] - True when the grid itself is different
   *        from the last announcement, so the renderer knows it has work to do.
   * @returns {void}
   */
  function emit(gridChanged = false) {
    const view = { stats: getStatsView(), isRunning, speed, gridChanged };
    for (const listener of listeners) {
      listener(view);
    }
  }

  /**
   * Cancels a pending scheduled step, if there is one.
   * @returns {void}
   */
  function cancelScheduledStep() {
    if (timerId !== null) {
      timer.cancel(timerId);
      timerId = null;
    }
  }

  /**
   * Requests one step from the stepper, unless one is already in flight.
   * @returns {void}
   */
  function requestStep() {
    if (inFlight) {
      // Never overlap: the grid the worker would receive may be mid-flight.
      return;
    }
    inFlight = true;
    grid.startStep();
    const source = grid.getGrid();
    Promise.resolve(stepper.step(source, grid.getWidth(), grid.getHeight()))
      .then((result) => handleResult(result, source), handleError);
  }

  /**
   * Applies a step result: store the grid, fold the stats into the history,
   * announce it, and schedule the next step if we are still running.
   * @param {{nextGrid: Array, stats: object}} result - The step result.
   * @param {Array} source - The grid the step was computed from.
   * @returns {void}
   */
  function handleResult(result, source) {
    inFlight = false;
    if (grid.getGrid() !== source) {
      // Cleared, randomized or resized meanwhile: the result is outdated.
      if (isRunning) {
        requestStep();
      }
      return;
    }
    grid.updateGrid(result.nextGrid);
    report.record(result.stats);
    emit(true);

    if (isRunning) {
      cancelScheduledStep();
      timerId = timer.schedule(requestStep, speed);
    } else {
      // Paused: the result still lands, but nothing is scheduled after it.
      timerId = null;
    }
  }

  /**
   * Handles a stepper failure by pausing and announcing the running state.
   * @param {Error} error - The failure.
   * @returns {void}
   */
  function handleError(error) {
    inFlight = false;
    console.error("Simulation step failed:", error);
    isRunning = false;
    cancelScheduledStep();
    emit();
  }

  return {
    /**
     * Subscribes to state changes. A new step, a speed change and a
     * start/pause all announce themselves through this one channel.
     * @param {Function} listener - Called with `{stats, isRunning, speed, gridChanged}`.
     * @returns {Function} An unsubscribe function.
     */
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /**
     * Starts the loop by requesting the first step.
     * @returns {boolean} The new running state.
     */
    start() {
      if (isRunning) {
        return isRunning;
      }
      isRunning = true;
      console.log(`Simulation started with speed ${speed}ms.`);
      requestStep();
      emit();
      return isRunning;
    },

    /**
     * Stops the loop. A step already in flight still lands (unless the grid is
     * replaced meanwhile), but nothing is scheduled after it.
     * @returns {boolean} The new running state.
     */
    pause() {
      if (!isRunning) {
        return isRunning;
      }
      isRunning = false;
      cancelScheduledStep();
      console.log("Simulation paused.");
      emit();
      return isRunning;
    },

    /**
     * Flips between running and paused.
     * @returns {boolean} The new running state.
     */
    toggle() {
      return isRunning ? this.pause() : this.start();
    },

    /**
     * Advances exactly one generation while paused.
     * @returns {boolean} True if a step was actually requested.
     */
    stepOnce() {
      if (isRunning) {
        console.warn("Manual step called while simulation is running. Ignoring.");
        return false;
      }
      if (inFlight) {
        console.warn("Calculation already in progress. Manual step ignored.");
        return false;
      }
      console.log("Requesting manual step...");
      requestStep();
      return true;
    },

    /**
     * Clears the grid, pausing first and forgetting the history.
     * The generation count is deliberately kept.
     * @returns {void}
     */
    clear() {
      this.pause();
      grid.clearGrid();
      report.reset();
      emit(true);
      console.log("Grid cleared and historic stats reset.");
    },

    /**
     * Starts a brand new random run: grid, generation and history all reset.
     * @returns {void}
     */
    reset() {
      this.pause();
      grid.resetGrid();
      report.reset();
      emit(true);
      console.log("Grid reset and historic stats reset.");
    },

    /**
     * Sets the delay used for the next scheduled step.
     * @param {number} newSpeed - The new delay in milliseconds.
     * @returns {void}
     */
    setSpeed(newSpeed) {
      speed = Math.max(0, newSpeed);
      console.log(`Simulation speed set to ${speed}ms.`);
      emit();
    },

    /**
     * Reads the current speed.
     * @returns {number} The delay in milliseconds.
     */
    getSpeed() {
      return speed;
    },

    /**
     * Reads the current running state.
     * @returns {boolean} True while the loop is running.
     */
    isRunning() {
      return isRunning;
    },

    /**
     * Reads the current stats without advancing anything.
     * @returns {object} Report snapshot plus generation and alivePercent.
     */
    getStatsView,
  };
}
