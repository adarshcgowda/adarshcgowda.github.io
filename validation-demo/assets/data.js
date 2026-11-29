/* Synthetic data and the validation rules for the workbench. Everything here is invented: a seeded generator, Markets 1 to 6, Competitors A to D (competitive-intelligence metrics).
   The rules are real (z-score, % change, MAD on first differences); a few anomalies are planted so every tab has something to find.
   Pure functions, so they can be checked in Node. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VD = factory();
})(this, function () {
  const MARKETS = ["Market 1", "Market 2", "Market 3", "Market 4", "Market 5", "Market 6"];
  const PLATFORMS = ["Competitor A", "Competitor B", "Competitor C", "Competitor D"];
  const METRICS = [{ k: "stores", label: "Competitor stores" }, { k: "orders", label: "Competitor orders" }, { k: "coverage", label: "Order coverage (%)" }];
  const T = { z: 2, pc: 10, mad: 3.5 };
  const LABELS = ["M-12", "M-11", "M-10", "M-9", "M-8", "M-7", "M-6", "M-5", "M-4", "M-3", "M-2", "M-1", "This month"];

  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const median = (a) => { const s = [...a].sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

  // Planted anomalies in the latest month: [market, competitor, metric] -> multiplier (or points for coverage)
  const PLANTED = { "1,1,orders": 0.78, "4,0,stores": 0.82, "3,2,coverage": -9.5, "0,3,orders": 0.87, "5,2,stores": 1.0 };

  /** One series of 13 monthly values. Stores and orders grow; coverage is steady. */
  function series(m, p, k) {
    const ki = METRICS.findIndex((x) => x.k === k), r = rng(1000 + m * 100 + p * 10 + ki), grow = k !== "coverage";
    const base = k === "stores" ? 900 + r() * 2600 : k === "orders" ? 9000 + r() * 30000 : 52 + r() * 26, g = 0.018 + r() * 0.03, v = [];
    for (let i = 0; i < 13; i++) v.push(grow ? base * Math.pow(1 + g, i) * (1 + (r() - 0.5) * 0.035) : base + (r() - 0.5) * 3);
    const hit = PLANTED[`${m},${p},${k}`];
    if (hit != null && hit !== 1) v[12] = k === "coverage" ? v[11] + hit : v[11] * hit;
    return v.map((x) => (k === "coverage" ? Math.round(x * 10) / 10 : Math.round(x)));
  }

  /** Trend test: a series is "growing" if its straight-line slope is clearly above zero (a stand-in for the ADF test in the real pipeline). */
  function classify(hist) {
    const n = hist.length, xm = (n - 1) / 2, ym = mean(hist);
    let sxy = 0, sxx = 0;
    hist.forEach((y, i) => { sxy += (i - xm) * (y - ym); sxx += (i - xm) ** 2; });
    const slope = sxy / sxx, res = hist.map((y, i) => y - (ym + slope * (i - xm))), se = Math.sqrt(res.reduce((s, e) => s + e * e, 0) / (n - 2) / sxx);
    return Math.abs(slope / (se || 1e-9)) > 4 ? "growing" : "steady";
  }

  /** Run every rule on the latest month, then keep the verdicts of the rules that suit the series type. */
  function check(vals) {
    const hist = vals.slice(0, -1), v = vals[vals.length - 1], last = hist[hist.length - 1], type = classify(hist);
    const z = (v - mean(hist)) / sd(hist), pc = (100 * (v - last)) / last;
    const d = hist.slice(1).map((x, i) => x - hist[i]), md = median(d), mad = median(d.map((x) => Math.abs(x - md))) || 1e-9;
    const rz = (0.6745 * (v - last - md)) / mad;
    const hit = { z: Math.abs(z) > T.z, pc: Math.abs(pc) > T.pc, mad: Math.abs(rz) > T.mad };
    const routed = type === "steady" ? ["z"] : ["pc", "mad"], flagged = routed.some((k) => hit[k]);
    const why = { z: `${z.toFixed(1)} standard deviations from the mean`, pc: `${pc >= 0 ? "+" : ""}${pc.toFixed(1)}% on last month`, mad: `${rz.toFixed(1)} robust scores from the typical monthly change` };
    const first = routed.find((k) => hit[k]);
    return { type, z, pc, rz, hit, routed, flagged, why, reason: flagged ? why[first] : "In line with its own history", zOnlyWrong: hit.z !== flagged };
  }

  /** All 72 series with their verdicts. */
  function allSeries() {
    const out = [];
    MARKETS.forEach((_, m) => PLATFORMS.forEach((_, p) => METRICS.forEach(({ k }) => { const vals = series(m, p, k); out.push({ m, p, k, vals, res: check(vals) }); })));
    return out;
  }

  /** Store journey for one market: counts at each stage. Market 3 has a break at the matching step. */
  function journey(m) {
    const r = rng(500 + m), inc = Math.round(6000 + m * 1700 + r() * 900), usual = { ing: 0.94, ded: 0.904, mat: 0.82 };
    const f = (u, brk) => Math.max(0.3, u + (r() - 0.5) * 0.03 - (brk || 0));
    const ing = Math.round(inc * f(usual.ing)), ded = Math.round(ing * f(usual.ded)), mat = Math.round(ded * f(usual.mat, m === 2 ? 0.2 : 0));
    const stages = [["Collected", inc], ["Ingested", ing], ["Deduplicated", ded], ["Matched", mat]];
    const hops = stages.slice(1).map(([name, v], i) => { const u = [usual.ing, usual.ded, usual.mat][i], got = v / stages[i][1]; return { from: stages[i][0], to: name, usual: u, got, bad: Math.abs(got - u) > 0.04 }; });
    return { inc, ing, ded, mat, rejected: inc - ing, dupes: ing - ded, unmatched: ded - mat, hops };
  }

  const SEGMENTS = ["Independent", "Small chain", "Large chain", "Enterprise"], VERTICALS = ["Restaurants", "Grocery", "Convenience"];
  const USUAL = [0.94, 0.904, 0.82];

  /** Largest-remainder rounding: integers that sum exactly to `total`, in proportion to `raw`. */
  function apportion(raw, total) {
    const sum = raw.reduce((a, x) => a + x, 0) || 1, exact = raw.map((x) => (x * total) / sum), out = exact.map(Math.floor);
    let left = total - out.reduce((a, x) => a + x, 0);
    exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) out[i]++; });
    return out;
  }

  /** The same store journey, split into cohorts (dim: "competitor" | "segment" | "vertical"). Built from 48 competitor x segment x vertical cells,
      so every split adds up to the market totals in journey(m). In Market 3 the matching break sits in Competitor C, in every segment and vertical. */
  function journeyCohorts(m, dim) {
    const j = journey(m), r = rng(800 + m), cells = [];
    PLATFORMS.forEach((_, p) => SEGMENTS.forEach((_, s) => VERTICALS.forEach((_, v) => cells.push({ p, s, v, w: 0.4 + r(), n: [(r() - 0.5) * 0.04, (r() - 0.5) * 0.04, (r() - 0.5) * 0.04] }))));
    const inc = apportion(cells.map((c) => c.w), j.inc);
    const ing = apportion(cells.map((c, i) => inc[i] * (USUAL[0] + c.n[0])), j.ing);
    const ded = apportion(cells.map((c, i) => ing[i] * (USUAL[1] + c.n[1])), j.ded);
    const mat = apportion(cells.map((c, i) => ded[i] * (m === 2 && c.p === 2 ? 0.1 : USUAL[2] + c.n[2])), j.mat);
    const names = dim === "segment" ? SEGMENTS : dim === "vertical" ? VERTICALS : PLATFORMS, key = dim === "segment" ? "s" : dim === "vertical" ? "v" : "p";
    const cohorts = names.map((name, id) => {
      const idx = cells.map((c, i) => (c[key] === id ? i : -1)).filter((i) => i >= 0), sum = (a) => idx.reduce((t, i) => t + a[i], 0);
      const c = { id, name, inc: sum(inc), ing: sum(ing), ded: sum(ded), mat: sum(mat) };
      c.rej = c.inc - c.ing; c.dup = c.ing - c.ded; c.unm = c.ded - c.mat;
      c.hops = [[c.inc, c.ing], [c.ing, c.ded], [c.ded, c.mat]].map(([a, b], i) => { const got = b / a; return { got, usual: USUAL[i], bad: Math.abs(got - USUAL[i]) > 0.04 }; });
      return c;
    });
    return { journey: j, cohorts };
  }

  /** Review-drop alerts: stores with a review drop this month against a rolling baseline plus one standard deviation. */
  function alerts() {
    const rows = [];
    MARKETS.forEach((_, m) => PLATFORMS.forEach((_, p) => {
      const r = rng(7000 + m * 10 + p), base = Array.from({ length: 6 }, () => Math.round(28 + r() * 26)), thr = Math.round(mean(base) + sd(base));
      let cur = Math.round(mean(base) + (r() - 0.5) * 2 * sd(base) * 0.9);
      const plant = { "2,1": 96, "4,3": 71, "0,0": 63 }[`${m},${p}`];
      if (plant) cur = plant;
      const bucket = plant ? ["Stores became zero", ">70% review drop", "Moderate review drop"][(m + p) % 3] : "";
      rows.push({ m, p, base, thr, cur, alert: cur > thr, bucket, sent: m === 0 && p === 0 });
    }));
    return rows;
  }

  /** Root cause for a coverage move: all market orders split into shared-store (stores we also list), our own and competitor-only. Order coverage = (shared + own) / all, so a fall in coverage is a fall in the shared or own share (and a rise in competitor-only). Each row is that component's share of all orders. */
  function rootCause(m, p) {
    const r = rng(9000 + m * 10 + p), all0 = Math.round(90000 + r() * 40000);
    const s0 = Math.round(all0 * (0.34 + r() * 0.06)), u0 = Math.round(all0 * (0.2 + r() * 0.04)), e0 = all0 - s0 - u0;
    const hit = m === 3 && p === 2, s1 = Math.round(s0 * (hit ? 0.76 : 1 + (r() - 0.5) * 0.002)), u1 = Math.round(u0 * (1 + (r() - 0.5) * 0.004)), e1 = Math.round(e0 * (hit ? 1.12 : 1 + (r() - 0.5) * 0.002));
    const all1 = s1 + u1 + e1, cov0 = (100 * (s0 + u0)) / all0, cov1 = (100 * (s1 + u1)) / all1;
    const share = (x, a) => (100 * x) / a;
    const comps = [["Shared-store orders", share(s1, all1) - share(s0, all0), s0, s1], ["Our own orders", share(u1, all1) - share(u0, all0), u0, u1], ["Competitor-only orders", share(e1, all1) - share(e0, all0), e0, e1]];
    const stores0 = Math.round(s0 / 11), stores1 = hit ? Math.round(stores0 * 0.77) : Math.round(stores0 * (1 + (r() - 0.5) * 0.01));
    const segs = ["Independent", "Small chain", "Large chain", "Enterprise"], verts = ["Restaurants", "Grocery", "Convenience"], rows = [];
    const lost = Math.max(0, stores0 - stores1), w = segs.flatMap((s) => verts.map((v) => [s, v, r() + 0.15])), wt = w.reduce((a, x) => a + x[2], 0);
    w.forEach(([s, v, x]) => { const n = Math.round((lost * x) / wt); if (n) rows.push({ segment: s, vertical: v, stores: n, orders: Math.round(n * (8 + r() * 6)) }); });
    rows.sort((a, b) => b.orders - a.orders);
    return { all0, all1, cov0, cov1, shift: cov1 - cov0, comps, stores0, stores1, rows };
  }

  return { MARKETS, PLATFORMS, METRICS, LABELS, T, rng, mean, sd, median, series, classify, check, allSeries, journey, journeyCohorts, SEGMENTS, VERTICALS, alerts, rootCause };
});
