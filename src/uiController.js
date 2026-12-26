"use strict";

/**
 * The UI Controller turns browser events into simulation commands, and renders
 * the statistics the Simulation Controller announces.
 *
 * The controller, the grid and the renderer are injected by the composition
 * root in `main.js`, so this module never reaches for them itself and can be
 * pointed at fakes in a test.
 */

// DOM Elements
const gridWidthInput = document.getElementById("gridWidthInput");
const gridHeightInput = document.getElementById("gridHeightInput");
const speedInput = document.getElementById("speedInput");
const startPauseButton = document.getElementById("startPauseButton");
const stepButton = document.getElementById("stepButton");
const resetButton = document.getElementById("resetButton");
const clearButton = document.getElementById("clearButton");
const generationCountDisplay = document.getElementById("generationCount");
const alivePercentageDisplay = document.getElementById("alivePercentage");
const bornDisplay = document.getElementById("stats-born");
const diedDisplay = document.getElementById("stats-died");
const oldestCurrentDisplay = document.getElementById("stats-oldest-current");
const oldestHistoricDisplay = document.getElementById("stats-oldest-historic");

/**
 * Creates a UI Controller.
 * @param {object} deps - The injected ports.
 * @param {object} deps.controller - The Simulation Controller.
 * @param {object} deps.grid - The grid state module.
 * @param {Function} deps.render - Renders the whole grid.
 * @param {Function} deps.updateAppearance - Recomputes the cell size for the current viewport.
 * @returns {{initialize: Function, setupEventListeners: Function, handleViewChange: Function}} The UI Controller interface.
 */
export function createUIController({ controller, grid, render, updateAppearance }) {

  /**
   * Writes the statistics into the info displays.
   * @param {{born: number, died: number, totalBorn: number, totalDied: number, oldestCurrent: number, oldestHistoric: number, generation: number, alivePercent: string}} stats - The statistics view from the controller.
   * @returns {void}
   */
  function updateInfoDisplays(stats) {
    if (generationCountDisplay) {
      generationCountDisplay.textContent = stats.generation ?? 'N/A';
    }
    if (alivePercentageDisplay) {
      alivePercentageDisplay.textContent = stats.alivePercent ?? 'N/A';
    }
    if (bornDisplay) {
      // Display both last step and total
      bornDisplay.textContent = `${stats.born ?? 'N/A'} (Total: ${stats.totalBorn ?? 'N/A'})`;
    }
    if (diedDisplay) {
      // Display both last step and total
      diedDisplay.textContent = `${stats.died ?? 'N/A'} (Total: ${stats.totalDied ?? 'N/A'})`;
    }
    if (oldestCurrentDisplay) {
      oldestCurrentDisplay.textContent = stats.oldestCurrent ?? 'N/A';
    }
    if (oldestHistoricDisplay) {
      oldestHistoricDisplay.textContent = stats.oldestHistoric ?? 'N/A';
    }
  }

  /**
   * Mirrors the running state onto the start/pause button. Driven purely by
   * what the controller announces, so the text can never drift out of sync.
   * @param {boolean} isRunning - Whether the simulation is running.
   * @returns {void}
   */
  function updateStartPauseButton(isRunning) {
    if (startPauseButton) {
      startPauseButton.textContent = isRunning ? "Pause" : "Start";
    }
  }

  /**
   * The single listener for everything the controller announces: redraw when
   * the grid changed, refresh the statistics, and keep the button in sync.
   * @param {{stats: object, isRunning: boolean, gridChanged: boolean}} view - The announced view.
   * @returns {void}
   */
  function handleViewChange(view) {
    if (view.gridChanged) {
      render();
    }
    updateInfoDisplays(view.stats);
    updateStartPauseButton(view.isRunning);
  }

  /**
   * Handles changes to the grid size inputs: pause, validate, resize, redraw,
   * and resume if the simulation was running.
   * @returns {void}
   */
  function handleSizeChange() {
    const wasRunning = controller.isRunning();
    if (wasRunning) {
      controller.pause();
    }

    let newWidth = parseInt(gridWidthInput.value, 10);
    let newHeight = parseInt(gridHeightInput.value, 10);

    // Validation
    const minWidth = parseInt(gridWidthInput.min, 10) || 4;
    const maxWidth = parseInt(gridWidthInput.max, 10) || 100;
    const minHeight = parseInt(gridHeightInput.min, 10) || 4;
    const maxHeight = parseInt(gridHeightInput.max, 10) || 100;

    let widthChanged = false;
    let heightChanged = false;

    if (isNaN(newWidth) || newWidth < minWidth || newWidth > maxWidth) {
      console.warn(`Invalid width input: ${gridWidthInput.value}. Resetting.`);
      newWidth = grid.getWidth(); // Use current valid width
      gridWidthInput.value = newWidth;
    } else if (newWidth !== grid.getWidth()) {
      widthChanged = true;
    }

    if (isNaN(newHeight) || newHeight < minHeight || newHeight > maxHeight) {
      console.warn(`Invalid height input: ${gridHeightInput.value}. Resetting.`);
      newHeight = grid.getHeight(); // Use current valid height
      gridHeightInput.value = newHeight;
    } else if (newHeight !== grid.getHeight()) {
      heightChanged = true;
    }

    // Only resize if dimensions actually changed
    if (widthChanged || heightChanged) {
      console.log(`UI Handling size change to ${newWidth}x${newHeight}`);
      grid.resizeGrid(newWidth, newHeight);
      render(); // Render the newly resized grid
      // The history is untouched by a resize, so ask the controller what to show.
      updateInfoDisplays(controller.getStatsView());
    } else {
      // The event can fire without a size change (e.g., user typed same value).
      // Still update the appearance (e.g., if window resized).
      updateAppearance();
    }

    // Resume simulation if it was running
    if (wasRunning) {
      controller.start();
    }
  }

  /**
   * Handles changes to the simulation speed input.
   * @returns {void}
   */
  function handleSpeedChange() {
    let newSpeed = parseInt(speedInput.value, 10);

    // Validation
    const minSpeed = parseInt(speedInput.min, 10) || 50;
    if (isNaN(newSpeed) || newSpeed < minSpeed) {
      console.warn(`Invalid speed input: ${speedInput.value}. Resetting.`);
      newSpeed = controller.getSpeed(); // Use current valid speed
      speedInput.value = newSpeed;
    }

    controller.setSpeed(newSpeed);
  }

  /**
   * Handles a mouse wheel event on a number input to increment/decrement its value.
   * @param {WheelEvent} event - The wheel event object.
   * @param {HTMLInputElement} inputElement - The input element being scrolled upon.
   * @returns {void}
   */
  function handleInputWheel(event, inputElement) {
    event.preventDefault(); // Prevent page scrolling

    const currentValue = parseFloat(inputElement.value);
    const step = parseFloat(inputElement.step) || 1;
    const min = parseFloat(inputElement.min);
    const max = parseFloat(inputElement.max);

    let newValue;
    if (event.deltaY < 0) { // Scrolling up
      newValue = currentValue + step;
    } else { // Scrolling down
      newValue = currentValue - step;
    }

    // Clamp the value within min/max bounds
    if (!isNaN(min) && newValue < min) newValue = min;
    if (!isNaN(max) && newValue > max) newValue = max;

    // Update the input value and trigger change event if value changed
    if (newValue !== currentValue) {
      inputElement.value = newValue;
      // Manually trigger the 'change' event
      const changeEvent = new Event("change", { bubbles: true });
      inputElement.dispatchEvent(changeEvent);
    }
  }

  /**
   * Attaches all event listeners for the UI controls.
   * @returns {void}
   */
  function setupEventListeners() {
    if (!gridWidthInput || !gridHeightInput || !speedInput || !startPauseButton || !stepButton || !resetButton || !clearButton) {
      console.error("One or more UI control elements not found. Cannot attach listeners.");
      return;
    }
    console.log("Setting up UI event listeners...");

    startPauseButton.addEventListener("click", () => controller.toggle());
    stepButton.addEventListener("click", () => controller.stepOnce());
    resetButton.addEventListener("click", () => controller.reset());
    clearButton.addEventListener("click", () => controller.clear());

    gridWidthInput.addEventListener("change", handleSizeChange);
    gridHeightInput.addEventListener("change", handleSizeChange);
    speedInput.addEventListener("change", handleSpeedChange);

    // Add wheel event listeners for number inputs
    gridWidthInput.addEventListener("wheel", (e) => handleInputWheel(e, gridWidthInput));
    gridHeightInput.addEventListener("wheel", (e) => handleInputWheel(e, gridHeightInput));
    speedInput.addEventListener("wheel", (e) => handleInputWheel(e, speedInput));

    console.log("UI Event listeners attached.");
  }

  /**
   * Initialises the UI state (input values, button text, info displays).
   * @returns {void}
   */
  function initialize() {
    console.log("Initializing UI state...");
    gridWidthInput.value = grid.getWidth();
    gridHeightInput.value = grid.getHeight();
    speedInput.value = controller.getSpeed();
    updateStartPauseButton(controller.isRunning());
    updateInfoDisplays(controller.getStatsView());
    console.log("UI state initialized.");
  }

  return { initialize, setupEventListeners, handleViewChange };
}
