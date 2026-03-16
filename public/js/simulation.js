const EPSILON = 1e-12;

export function nearestDistanceToLine(y, spacing) {
  const m = ((y % spacing) + spacing) % spacing;
  return Math.min(m, spacing - m);
}

export function touchesLine(centerY, angle, needleLength, lineSpacing) {
  const halfProjection = (needleLength / 2) * Math.abs(Math.sin(angle));
  return nearestDistanceToLine(centerY, lineSpacing) <= halfProjection + EPSILON;
}

export function samplePhysicalTrial(rng, needleLength, lineSpacing) {
  const angle = rng() * Math.PI;
  const centerY = rng() * lineSpacing;
  const touching = touchesLine(centerY, angle, needleLength, lineSpacing);

  return {
    angle,
    centerY,
    touching,
    inside: !touching,
  };
}

export function createVisualTrial(rng, boardWidth, boardHeight, needleLengthPx, lineSpacingPx) {
  const angle = rng() * Math.PI;
  const centerX = rng() * boardWidth;
  const centerY = rng() * boardHeight;

  const halfX = (needleLengthPx / 2) * Math.cos(angle);
  const halfY = (needleLengthPx / 2) * Math.sin(angle);

  const touching = touchesLine(centerY, angle, needleLengthPx, lineSpacingPx);

  return {
    touching,
    centerX,
    centerY,
    x1: centerX - halfX,
    y1: centerY - halfY,
    x2: centerX + halfX,
    y2: centerY + halfY,
  };
}

export function suggestedConvergenceStep(sampleCount) {
  if (sampleCount <= 10000) {
    return 100;
  }
  if (sampleCount <= 50000) {
    return 500;
  }
  return 1000;
}
