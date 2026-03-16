# Buffon Needle Lab

Empirically estimate pi by dropping random needles onto equally spaced parallel lines.

## What this app compares

1. Standard Buffon estimator (mathematically grounded):
   - For needle length L and line spacing D with L <= D,
   - P(touch) = touches / total,
   - pi estimate = (2L) / (D * P(touch)).

2. Inside/touching ratio estimator (your requested ratio):
   - ratio = inside / touching.
   - If L = D, then ratio converges to pi/2 - 1.
   - Rearranged transform: pi = 2 * (ratio + 1).

The app shows both side-by-side so you can compare convergence behavior.

## Features

- Fast batch simulation mode
- Live animation mode
- Seeded randomness for reproducible runs
- Running convergence table
- Convergence plot and PNG export
- Support up to 100,000 needles in the UI

## Run locally

1. Install Node.js 18+.
2. From the project root:

   npm start

3. Open http://localhost:5173

## Suggested starting experiment

- L = 1
- D = 1
- Needles = 50,000
- Mode = Fast Batch

Then repeat with fixed Seed values to compare deterministic runs.
