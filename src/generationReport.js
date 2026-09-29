"use strict";

/**
 * The Generation Report owns everything the simulation remembers *across*
 * generations: how many cells have ever been born, how many have ever died,
 * and the oldest age ever seen.
 *
 * It is a factory rather than a module-level singleton so that a test can hold
 * several independent reports at once, and so that the counters cannot be
 * mutated from outside — every operation returns a new snapshot.
 *
 * Domain vocabulary:
 * - **Step stats**: `{born, died, oldest}` as returned by `stepGrid()`.
 * - **Report snapshot**: the immutable `{born, died, totalBorn, totalDied,
 *   oldestCurrent, oldestHistoric}` view that the UI renders.
 */

/**
 * Builds a snapshot with all counters at zero.
 * @returns {{born: number, died: number, totalBorn: number, totalDied: number, oldestCurrent: number, oldestHistoric: number}}
 */
function zeroSnapshot() {
  return {
    born: 0,
    died: 0,
    totalBorn: 0,
    totalDied: 0,
    oldestCurrent: 0,
    oldestHistoric: 0,
  };
}

/**
 * Creates a Generation Report.
 * @returns {{
 *   record: (stepStats: {born: number, died: number, oldest: number}) => object,
 *   reset: () => object,
 *   getSnapshot: () => object
 * }} The report interface. `record` and `reset` both return the new snapshot.
 */
export function createGenerationReport() {
  const zero = zeroSnapshot();
  let totalBorn = zero.totalBorn;
  let totalDied = zero.totalDied;
  let oldestHistoric = zero.oldestHistoric;
  let lastStep = { born: zero.born, died: zero.died, oldest: zero.oldestCurrent };

  return {
    /**
     * Folds one step's stats into the running history.
     * @param {{born: number, died: number, oldest: number}} stepStats - Stats returned by `stepGrid()`.
     * @returns {object} The new report snapshot.
     */
    record(stepStats) {
      lastStep = {
        born: stepStats.born,
        died: stepStats.died,
        oldest: stepStats.oldest,
      };
      totalBorn += lastStep.born;
      totalDied += lastStep.died;
      if (lastStep.oldest > oldestHistoric) {
        oldestHistoric = lastStep.oldest;
      }
      return this.getSnapshot();
    },

    /**
     * Forgets the entire history. Used when the grid is cleared or reset,
     * so the totals always describe the run the user can still see.
     * @returns {object} A zeroed report snapshot.
     */
    reset() {
      const zero = zeroSnapshot();
      totalBorn = zero.totalBorn;
      totalDied = zero.totalDied;
      oldestHistoric = zero.oldestHistoric;
      lastStep = { born: zero.born, died: zero.died, oldest: zero.oldestCurrent };
      return this.getSnapshot();
    },

    /**
     * Reads the current report without changing it.
     * @returns {object} The current report snapshot.
     */
    getSnapshot() {
      return {
        born: lastStep.born,
        died: lastStep.died,
        totalBorn,
        totalDied,
        oldestCurrent: lastStep.oldest,
        oldestHistoric,
      };
    },
  };
}
