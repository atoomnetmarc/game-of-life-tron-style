"use strict";

/**
 * Worker adapter around the pure life core.
 *
 * All of the simulation rules live in `src/lifeCore.js`; this file only
 * translates messages into calls on that module. Keeping the adapter this thin
 * is what makes the rules testable outside of a browser.
 */

import { stepGrid } from './lifeCore.js';

// Respond to message from parent thread
self.onmessage = function (e) {
  const { grid, width, height } = e.data;
  self.postMessage(stepGrid(grid, width, height));
};
