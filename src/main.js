"use strict";

import * as gridState from './gridState.js';
import * as renderer from './renderer.js';
import * as painter from './painter.js';
import * as backgroundAnimation from './backgroundAnimation.js';
import { createSimulationController } from './simulationController.js';
import { createWorkerStepper } from './workerStepper.js';
import { createUIController } from './uiController.js';

/**
 * Initializes the entire application.
 *
 * This is the composition root: it is the one place that knows how the grid,
 * the worker, the controller, the UI and the renderer are wired together.
 * Every other module receives what it needs from here.
 */
function initialize() {
  console.log("Initializing Game of Life (Modular)...");

  // 1. The grid the application is currently showing.
  gridState.initializeGrid();

  // 2. The simulation itself, built from injected ports so it can be tested
  //    without a browser.
  const worker = new Worker('src/gameLogic.worker.js', { type: 'module' });
  const stepper = createWorkerStepper(worker, (error) => {
    console.error("The simulation worker failed:", error);
  });
  const controller = createSimulationController({ grid: gridState, stepper });

  // 3. The UI, pointed at the controller.
  const ui = createUIController({
    controller,
    grid: gridState,
    render: renderer.renderGrid,
    updateAppearance: renderer.updateGridAppearance,
  });

  // 4. The controller announces; this is where we decide who reacts.
  controller.onChange(ui.handleViewChange);

  // 5. Initial render and wiring of the DOM.
  ui.initialize();
  // Nothing has changed yet, so the controller has not announced anything:
  // the initial random grid is painted here.
  renderer.renderGrid();
  ui.setupEventListeners();
  painter.setupPaintingListeners();
  window.addEventListener('resize', renderer.updateGridAppearance);

  // 6. Background animation.
  backgroundAnimation.initializeBackground();

  console.log("Game of Life initialization complete.");
}

// --- Main Execution ---
// Wait for the DOM to be fully loaded before initializing
document.addEventListener("DOMContentLoaded", initialize);
