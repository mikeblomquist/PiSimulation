function configureCanvas(canvas) {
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

function niceBounds(values) {
  if (!values.length) {
    return { min: 2.8, max: 3.5 };
  }

  const minValue = Math.min(...values, Math.PI);
  const maxValue = Math.max(...values, Math.PI);
  const spread = Math.max(0.2, maxValue - minValue);

  return {
    min: minValue - spread * 0.15,
    max: maxValue + spread * 0.15,
  };
}

function drawSeries(ctx, points, mapX, mapY, color) {
  if (!points.length) {
    return;
  }

  ctx.beginPath();
  let started = false;

  for (const point of points) {
    if (!Number.isFinite(point.value)) {
      continue;
    }

    const x = mapX(point.n);
    const y = mapY(point.value);

    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  }

  if (!started) {
    return;
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLegend(ctx, width) {
  const legendItems = [
    { color: "#1f8a7f", label: "Standard Buffon" },
    { color: "#d1495b", label: "Ratio Transform" },
    { color: "#5b5f63", label: "True pi" },
  ];

  let x = width - 320;
  const y = 18;

  legendItems.forEach((item) => {
    ctx.beginPath();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 18, y);
    ctx.stroke();

    ctx.fillStyle = "#243230";
    ctx.font = "12px 'Avenir Next', 'Gill Sans', sans-serif";
    ctx.fillText(item.label, x + 24, y + 4);
    x += 106;
  });
}

export function drawConvergenceChart(canvas, series, maxTrials) {
  const { ctx, width, height } = configureCanvas(canvas);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#fffefb";
  ctx.fillRect(0, 0, width, height);

  const points = [];
  for (const p of series.standard) {
    if (Number.isFinite(p.value)) {
      points.push(p.value);
    }
  }
  for (const p of series.ratio) {
    if (Number.isFinite(p.value)) {
      points.push(p.value);
    }
  }

  const bounds = niceBounds(points);

  const pad = { top: 30, right: 20, bottom: 35, left: 48 };
  const chartWidth = Math.max(1, width - pad.left - pad.right);
  const chartHeight = Math.max(1, height - pad.top - pad.bottom);

  const mapX = (n) => pad.left + (Math.max(0, n) / Math.max(1, maxTrials)) * chartWidth;
  const mapY = (v) => pad.top + ((bounds.max - v) / (bounds.max - bounds.min || 1)) * chartHeight;

  ctx.strokeStyle = "rgba(31, 47, 46, 0.14)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = pad.top + (chartHeight / 4) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    const v = bounds.max - ((bounds.max - bounds.min) / 4) * i;
    ctx.fillStyle = "#3c5551";
    ctx.font = "11px 'Avenir Next', 'Gill Sans', sans-serif";
    ctx.fillText(v.toFixed(3), 6, y + 4);
  }

  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, height - pad.bottom);
  ctx.lineTo(width - pad.right, height - pad.bottom);
  ctx.strokeStyle = "#2e3b39";
  ctx.stroke();

  const piY = mapY(Math.PI);
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(pad.left, piY);
  ctx.lineTo(width - pad.right, piY);
  ctx.strokeStyle = "#5b5f63";
  ctx.stroke();
  ctx.setLineDash([]);

  drawSeries(ctx, series.standard, mapX, mapY, "#1f8a7f");
  drawSeries(ctx, series.ratio, mapX, mapY, "#d1495b");

  ctx.fillStyle = "#243230";
  ctx.font = "12px 'Avenir Next', 'Gill Sans', sans-serif";
  ctx.fillText("Trials", width / 2 - 18, height - 8);
  ctx.save();
  ctx.translate(12, height / 2 + 18);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Estimated pi", 0, 0);
  ctx.restore();

  drawLegend(ctx, width);
}

export function exportChartPNG(canvas, fileName) {
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = fileName;
  link.click();
}
