function isFiniteNumber(value) {
  return Number.isFinite(value);
}

function errorMetrics(estimate) {
  if (!isFiniteNumber(estimate)) {
    return {
      absError: null,
      relError: null,
    };
  }

  const absError = Math.abs(estimate - Math.PI);
  const relError = absError / Math.PI;
  return { absError, relError };
}

function almostEqual(a, b, tolerance = 1e-9) {
  return Math.abs(a - b) <= tolerance;
}

export function computeEstimates(counts, params) {
  const { total, touching, inside } = counts;
  const { needleLength, lineSpacing } = params;

  if (!total) {
    return {
      touchProbability: null,
      standardPi: null,
      standardNote: "Need at least one trial.",
      rawRatio: null,
      ratioPi: null,
      ratioNote: "Need at least one trial.",
      standardErrors: errorMetrics(null),
      ratioErrors: errorMetrics(null),
    };
  }

  const touchProbability = touching / total;

  let standardPi = null;
  let standardNote = "Valid for L <= D.";
  if (touching === 0) {
    standardNote = "No line touches yet. Increase trial count.";
  } else if (needleLength <= lineSpacing) {
    standardPi = (2 * needleLength * total) / (lineSpacing * touching);
  } else {
    standardNote = "L > D: this app omits the extended Buffon correction formula.";
  }

  let rawRatio = null;
  let ratioPi = null;
  let ratioNote = "Pi transform valid when L = D.";

  if (touching === 0) {
    ratioNote = "No line touches yet. Ratio undefined.";
  } else {
    rawRatio = inside / touching;
    if (almostEqual(needleLength, lineSpacing, 1e-6)) {
      ratioPi = 2 * (rawRatio + 1);
    } else {
      ratioNote = "L != D: raw ratio shown, but transform is not exact.";
    }
  }

  return {
    touchProbability,
    standardPi,
    standardNote,
    rawRatio,
    ratioPi,
    ratioNote,
    standardErrors: errorMetrics(standardPi),
    ratioErrors: errorMetrics(ratioPi),
  };
}
