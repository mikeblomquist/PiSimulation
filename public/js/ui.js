import { createRng } from "./rng.js";
import {
  createVisualTrial,
  samplePhysicalTrial,
  suggestedConvergenceStep,
} from "./simulation.js";
import { computeEstimates } from "./estimators.js";
import { drawConvergenceChart, exportChartPNG } from "./chart.js";

const MAX_NEEDLES = 100000;
const MAX_VISIBLE_NEEDLES = 1200;

const elements = {
  needleLength: document.getElementById("needle-length"),
  lineSpacing: document.getElementById("line-spacing"),
  sampleCount: document.getElementById("sample-count"),
  convergenceStep: document.getElementById("convergence-step"),
  seed: document.getElementById("seed"),
  mode: document.getElementById("mode"),
  animationSpeed: document.getElementById("animation-speed"),
  animationSpeedValue: document.getElementById("animation-speed-value"),
  runBtn: document.getElementById("run-btn"),
  resetBtn: document.getElementById("reset-btn"),
  exportBtn: document.getElementById("export-btn"),
  status: document.getElementById("status"),
  boardCanvas: document.getElementById("board-canvas"),
  chartCanvas: document.getElementById("chart-canvas"),
  convergenceBody: document.getElementById("convergence-body"),
  standardPi: document.getElementById("standard-pi"),
  standardAbsError: document.getElementById("standard-abs-error"),
  standardRelError: document.getElementById("standard-rel-error"),
  touchProbability: document.getElementById("touch-probability"),
  standardNote: document.getElementById("standard-note"),
  rawRatio: document.getElementById("raw-ratio"),
  ratioPi: document.getElementById("ratio-pi"),
  ratioAbsError: document.getElementById("ratio-abs-error"),
  ratioRelError: document.getElementById("ratio-rel-error"),
};

const state = {
  running: false,
  rafId: null,
  params: null,
  counts: { total: 0, touching: 0, inside: 0 },
  series: { standard: [], ratio: [] },
  visibleNeedles: [],
  rng: Math.random,
};

function setStatus(text, isError = false) {
  elements.status.textContent = text;
  elements.status.style.color = isError ? "#a12d3f" : "#38514d";
}

function setButtons(isRunning) {
  elements.runBtn.disabled = isRunning;
  elements.exportBtn.disabled = isRunning;
}

function formatValue(value, digits = 6) {
  if (!Number.isFinite(value)) {
    return "-";
  }
  return value.toFixed(digits);
}

function formatPercent(value) {
  if (!Number.isFinite(value)) {
    return "-";
  }
  return `${(value * 100).toFixed(3)}%`;
}

function parsePositive(input, label) {
  const value = Number(input.value);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return value;
}

function collectParams() {
  const needleLength = parsePositive(elements.needleLength, "Needle length");
  const lineSpacing = parsePositive(elements.lineSpacing, "Line spacing");

  const sampleCount = Math.floor(parsePositive(elements.sampleCount, "Needle count"));
  if (sampleCount > MAX_NEEDLES) {
    throw new Error(`Needle count must be <= ${MAX_NEEDLES}.`);
  }

  let convergenceStep = Math.floor(parsePositive(elements.convergenceStep, "Convergence step"));
  convergenceStep = Math.max(1, Math.min(convergenceStep, sampleCount));

  const mode = elements.mode.value;
  const animationSpeed = Math.floor(parsePositive(elements.animationSpeed, "Animation speed"));

  return {
    needleLength,
    lineSpacing,
    sampleCount,
    convergenceStep,
    seed: elements.seed.value,
    mode,
    animationSpeed,
  };
}

function getBoardContext() {
  const canvas = elements.boardCanvas;
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.floor(canvas.clientWidth));
  const height = Math.max(1, Math.floor(canvas.clientHeight));

  if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  }

  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

function renderGeometry(needleLength, lineSpacing, boardWidth, boardHeight) {
  let spacingPx = Math.max(26, Math.min(72, boardHeight / 5));
  let needlePx = spacingPx * (needleLength / lineSpacing);

  const maxNeedle = boardWidth * 0.44;
  if (needlePx > maxNeedle) {
    const scale = maxNeedle / needlePx;
    needlePx *= scale;
    spacingPx *= scale;
  }

  return {
    spacingPx,
    needlePx,
  };
}

function drawBoard() {
  const { ctx, width, height } = getBoardContext();
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = "#fffefb";
  ctx.fillRect(0, 0, width, height);

  if (!state.params) {
    return;
  }

  const { spacingPx } = renderGeometry(
    state.params.needleLength,
    state.params.lineSpacing,
    width,
    height,
  );

  ctx.strokeStyle = "rgba(31, 47, 46, 0.2)";
  ctx.lineWidth = 1;
  for (let y = 0; y <= height + spacingPx; y += spacingPx) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  for (const needle of state.visibleNeedles) {
    ctx.strokeStyle = needle.touching ? "#d1495b" : "#2e7d6e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(needle.x1, needle.y1);
    ctx.lineTo(needle.x2, needle.y2);
    ctx.stroke();
  }
}

function resetOutputs() {
  state.counts = { total: 0, touching: 0, inside: 0 };
  state.series = { standard: [], ratio: [] };
  state.visibleNeedles = [];

  elements.convergenceBody.innerHTML = "";

  elements.standardPi.textContent = "-";
  elements.standardAbsError.textContent = "-";
  elements.standardRelError.textContent = "-";
  elements.touchProbability.textContent = "-";
  elements.standardNote.textContent = "Valid for L <= D.";

  elements.rawRatio.textContent = "-";
  elements.ratioPi.textContent = "-";
  elements.ratioAbsError.textContent = "-";
  elements.ratioRelError.textContent = "-";

  drawBoard();
  drawConvergenceChart(elements.chartCanvas, state.series, 1);
}

function stopRun() {
  if (state.rafId !== null) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
  state.running = false;
  setButtons(false);
}

function updateEstimatorCards() {
  const estimates = computeEstimates(state.counts, state.params);

  elements.standardPi.textContent = formatValue(estimates.standardPi);
  elements.standardAbsError.textContent = formatValue(estimates.standardErrors.absError);
  elements.standardRelError.textContent = formatPercent(estimates.standardErrors.relError);
  elements.touchProbability.textContent = formatValue(estimates.touchProbability);
  elements.standardNote.textContent = estimates.standardNote;

  elements.rawRatio.textContent = formatValue(estimates.rawRatio);
  elements.ratioPi.textContent = formatValue(estimates.ratioPi);
  elements.ratioAbsError.textContent = formatValue(estimates.ratioErrors.absError);
  elements.ratioRelError.textContent = formatPercent(estimates.ratioErrors.relError);

  return estimates;
}

function appendConvergenceRow(trialNumber, estimates) {
  const row = document.createElement("tr");
  const cells = [
    `${trialNumber}`,
    `${state.counts.touching}`,
    `${state.counts.inside}`,
    formatValue(estimates.standardPi),
    formatValue(estimates.ratioPi),
  ];

  for (const text of cells) {
    const td = document.createElement("td");
    td.textContent = text;
    row.appendChild(td);
  }

  elements.convergenceBody.appendChild(row);
}

function snapshot(trialNumber) {
  const estimates = updateEstimatorCards();

  state.series.standard.push({ n: trialNumber, value: estimates.standardPi });
  state.series.ratio.push({ n: trialNumber, value: estimates.ratioPi });

  appendConvergenceRow(trialNumber, estimates);
  drawConvergenceChart(elements.chartCanvas, state.series, state.params.sampleCount);
}

function addVisualNeedle(needle) {
  state.visibleNeedles.push(needle);
  if (state.visibleNeedles.length > MAX_VISIBLE_NEEDLES) {
    state.visibleNeedles.shift();
  }
}

function runBatch() {
  const CHUNK = 6000;
  let processed = 0;

  const tick = () => {
    if (!state.running) {
      return;
    }

    const limit = Math.min(state.params.sampleCount, processed + CHUNK);
    for (let i = processed + 1; i <= limit; i += 1) {
      const trial = samplePhysicalTrial(state.rng, state.params.needleLength, state.params.lineSpacing);
      state.counts.total += 1;
      if (trial.touching) {
        state.counts.touching += 1;
      } else {
        state.counts.inside += 1;
      }

      if (i % state.params.convergenceStep === 0 || i === state.params.sampleCount) {
        snapshot(i);
      }
    }

    processed = limit;
    const progress = ((processed / state.params.sampleCount) * 100).toFixed(1);
    setStatus(`Running batch simulation... ${processed}/${state.params.sampleCount} (${progress}%)`);

    if (processed >= state.params.sampleCount) {
      const { width, height } = getBoardContext();
      const { spacingPx, needlePx } = renderGeometry(
        state.params.needleLength,
        state.params.lineSpacing,
        width,
        height,
      );

      const previewCount = Math.min(700, Math.max(220, Math.floor(state.params.sampleCount / 50)));
      for (let i = 0; i < previewCount; i += 1) {
        addVisualNeedle(createVisualTrial(state.rng, width, height, needlePx, spacingPx));
      }
      drawBoard();

      stopRun();
      setStatus(`Batch complete. Processed ${state.params.sampleCount} needles.`);
      return;
    }

    state.rafId = requestAnimationFrame(tick);
  };

  state.rafId = requestAnimationFrame(tick);
}

function runAnimation() {
  const { width, height } = getBoardContext();
  const { spacingPx, needlePx } = renderGeometry(
    state.params.needleLength,
    state.params.lineSpacing,
    width,
    height,
  );

  const tick = () => {
    if (!state.running) {
      return;
    }

    const remaining = state.params.sampleCount - state.counts.total;
    const frameCount = Math.min(state.params.animationSpeed, remaining);

    for (let i = 0; i < frameCount; i += 1) {
      const trial = createVisualTrial(state.rng, width, height, needlePx, spacingPx);
      addVisualNeedle(trial);

      state.counts.total += 1;
      if (trial.touching) {
        state.counts.touching += 1;
      } else {
        state.counts.inside += 1;
      }

      if (
        state.counts.total % state.params.convergenceStep === 0 ||
        state.counts.total === state.params.sampleCount
      ) {
        snapshot(state.counts.total);
      }
    }

    drawBoard();

    const progress = ((state.counts.total / state.params.sampleCount) * 100).toFixed(1);
    setStatus(`Animating... ${state.counts.total}/${state.params.sampleCount} (${progress}%)`);

    if (state.counts.total >= state.params.sampleCount) {
      stopRun();
      setStatus(`Animation complete. Processed ${state.params.sampleCount} needles.`);
      return;
    }

    state.rafId = requestAnimationFrame(tick);
  };

  state.rafId = requestAnimationFrame(tick);
}

function startSimulation() {
  if (state.running) {
    return;
  }

  try {
    const params = collectParams();
    state.params = params;
    state.rng = createRng(params.seed);

    resetOutputs();
    state.running = true;
    setButtons(true);

    if (params.mode === "batch") {
      runBatch();
      return;
    }

    runAnimation();
  } catch (error) {
    setStatus(error.message, true);
  }
}

function resetSimulation() {
  stopRun();
  resetOutputs();
  setStatus("Ready.");
}

function wireEvents() {
  elements.animationSpeed.addEventListener("input", () => {
    elements.animationSpeedValue.textContent = `${elements.animationSpeed.value} trials/frame`;
  });

  elements.sampleCount.addEventListener("change", () => {
    const sampleCount = Number(elements.sampleCount.value);
    if (!Number.isFinite(sampleCount) || sampleCount <= 0) {
      return;
    }
    elements.convergenceStep.value = `${suggestedConvergenceStep(sampleCount)}`;
  });

  elements.runBtn.addEventListener("click", startSimulation);
  elements.resetBtn.addEventListener("click", resetSimulation);

  elements.exportBtn.addEventListener("click", () => {
    exportChartPNG(elements.chartCanvas, "buffon-convergence.png");
    setStatus("Convergence plot exported as PNG.");
  });

  window.addEventListener("resize", () => {
    drawBoard();
    drawConvergenceChart(elements.chartCanvas, state.series, Math.max(1, state.counts.total));
  });
}

export function initUI() {
  wireEvents();
  resetOutputs();
  setStatus("Ready.");
}
