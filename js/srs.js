// Spaced repetition: FSRS-6 with its published default weights (open-spaced-repetition).
// A memory is { s: stability in days, d: difficulty 1-10 }. At 90% target retention,
// the next interval equals the stability. Grades: 1 missed, 2 hard, 3 good, 4 easy.
const FSRS = (() => {
  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const DECAY = -W[20], FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
  const recall = (days, s) => Math.pow(1 + FACTOR * days / s, DECAY);
  const d0 = g => W[4] - Math.exp(W[5] * (g - 1)) + 1;
  function nextD(d, g) {
    const damped = d + -W[6] * (g - 3) * (10 - d) / 9;
    return clamp(W[7] * d0(4) + (1 - W[7]) * damped, 1, 10);
  }
  // mem: previous memory or null; days: whole days since the last review
  function next(mem, g, days) {
    if (!mem) return { s: W[g - 1], d: clamp(d0(g), 1, 10) };
    const { s, d } = mem, r = recall(days, s);
    let ns;
    if (days < 1) {
      let inc = Math.exp(W[17] * (g - 3 + W[18])) * Math.pow(s, -W[19]);
      if (g >= 2) inc = Math.max(1, inc);
      ns = s * inc;
    } else if (g === 1) {
      ns = Math.min(W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)), s / Math.exp(W[17] * W[18]));
    } else {
      ns = s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
    }
    return { s: clamp(ns, 0.001, 36500), d: nextD(d, g) };
  }
  const interval = s => clamp(Math.round(s), 1, 365);
  return { next, recall, interval };
})();
if (typeof module !== "undefined") module.exports = FSRS;
