/* Metric validation workbench. Five views over one synthetic data set: sign-off hub, store journey, detector, alerts, root cause.
   Plain JavaScript, no libraries. State lives in memory; the address bar holds the tab and selection, so links and the Back button work. */
(() => {
  const V = VD, Z = FDViz, esc = Z.esc, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const TABS = [["hub", "Validation hub"], ["journey", "Store journey"], ["detector", "Detector"], ["alerts", "Alerts"], ["rootcause", "Root cause"]];
  const ALL = V.allSeries(), AL = V.alerts(), fmt = (n) => Math.round(n).toLocaleString("en-GB");
  const MN = V.METRICS.map((m) => m.label.replace(" (%)", ""));
  const ST = ["Open", "In review", "Signed off"];
  const state = { sign: {}, notes: {}, sent: new Set(AL.filter((a) => a.sent).map((a) => `${a.m},${a.p}`)), sel: null, rule: "routed", filter: "new", alert: null, stack: [] };
    ALL.forEach((s) => { state.sign[`${s.m},${s.p},${s.k}`] = s.res.flagged ? 0 : 2; });
  const flagged = ALL.filter((s) => s.res.flagged);

  const parse = () => { const [tab, q = ""] = (location.hash.slice(2) || "hub").split("?"); return { tab: TABS.some((t) => t[0] === tab) ? tab : "hub", q: Object.fromEntries(new URLSearchParams(q)) }; };
  const href = (tab, q) => `#/${tab}?${new URLSearchParams(q || {})}`;
  const label = (tab) => TABS.find((t) => t[0] === tab)[1];
  const xl = (tab, q, text, from, fl) => `<a class="go" href="${href(tab, Object.assign({}, q, { from, fl }))}">${text}</a>`;
  const opts = (arr, sel) => arr.map((t, i) => `<option value="${i}"${i === sel ? " selected" : ""}>${esc(t)}</option>`).join("");
  const ser = (m, p, k) => ALL.find((s) => s.m === m && s.p === p && s.k === k);

  // ---------- shared pieces
  function chart(vals, res, zOnly, mini) {
    const W = mini ? 420 : 640, H = mini ? 190 : 240, L = 46, R = 12, Tp = 14, B = 28, hist = vals.slice(0, -1), n = vals.length;
    const lo0 = Math.min(...vals), hi0 = Math.max(...vals), pad = (hi0 - lo0) * 0.12 || 1, lo = lo0 - pad, hi = hi0 + pad;
    const X = (i) => L + (i * (W - L - R)) / (n - 1), Y = (v) => H - B - ((v - lo) / (hi - lo)) * (H - B - Tp);
    const m = V.mean(hist), s = V.sd(hist), bad = zOnly ? res.hit.z : res.flagged, steady = res.type === "steady";
    let g = "";
    for (let t = 0; t <= 4; t++) { const v = lo + ((hi - lo) * t) / 4; g += `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#22324d"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" fill="#8fa3bf" font-size="11">${fmt(v)}</text>`; }
    [0, 6, 12].forEach((i) => { g += `<text x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="${i === 12 ? "end" : i ? "middle" : "start"}" fill="#8fa3bf" font-size="11">${V.LABELS[i]}</text>`; });
    const band = steady ? `<rect x="${L}" y="${Y(m + 2 * s).toFixed(1)}" width="${W - L - R}" height="${(Y(m - 2 * s) - Y(m + 2 * s)).toFixed(1)}" fill="rgba(45,212,191,.1)"/>` : "";
    const line = hist.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");
    const col = bad ? "#f87171" : "#2dd4bf";
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Thirteen monthly values; the latest is ${bad ? "flagged" : "in line"}">${g}${band}<path d="${line}" fill="none" stroke="#60a5fa" stroke-width="2.2" stroke-linejoin="round"/>` +
      `<path d="M${X(n - 2).toFixed(1)},${Y(hist[n - 2]).toFixed(1)}L${X(n - 1).toFixed(1)},${Y(vals[n - 1]).toFixed(1)}" stroke="${col}" stroke-width="2.2" stroke-dasharray="5 4" fill="none"/><circle cx="${X(n - 1).toFixed(1)}" cy="${Y(vals[n - 1]).toFixed(1)}" r="5.5" fill="${col}"/></svg>`;
  }
  const kpis = (a) => `<div class="kpis">${a.map(([v, l, c]) => `<div class="kpi ${c || ""}"><b>${v}</b><span>${l}</span></div>`).join("")}</div>`;

  // ---------- views
  const views = {
    hub(q) {
      const wrong = ALL.filter((s) => s.res.zOnlyWrong).length, done = Object.values(state.sign).filter((x) => x === 2).length, total = ALL.length;
      if (q.m != null) state.sel = { m: +q.m, p: q.p != null ? +q.p : (flagged.find((s) => s.m === +q.m && s.k === q.k) || { p: 0 }).p, k: q.k };
      if (!state.sel) { const f = flagged[0]; state.sel = { m: f.m, p: f.p, k: f.k }; }
      const { m: sm, p: sp, k: sk } = state.sel, key = `${sm},${sp},${sk}`, kn = V.METRICS.find((x) => x.k === sk).label.replace(" (%)", ""), cur = ser(sm, sp, sk), r = cur.res;
      const open = ALL.filter((s) => state.sign[`${s.m},${s.p},${s.k}`] !== 2), flagOpen = open.filter((s) => s.res.flagged);
      const call = flagOpen.map((s) => `${V.MARKETS[s.m]} · ${V.PLATFORMS[s.p]} ${MN[V.METRICS.findIndex((x) => x.k === s.k)].toLowerCase()} (${s.res.reason})`).join("; ");
      const ruleRow = (k, name) => `<li class="${r.routed.includes(k) ? "routed" : ""}${r.hit[k] ? " hit" : ""}"><b>${name}</b><span>${esc(r.why[k])}${r.routed.includes(k) ? (r.hit[k] ? ". Flags." : ". Passes.") : ". Not used for this series."}</span></li>`;
      return `<h1>Validation hub</h1><p class="lede">Every market, competitor and metric, checked against its own history and waiting for an analyst. Each row is one competitor in one market, so a market with four competitors has four rows. Red outline means the detector flagged it. Pick a cell, read the evidence, add a comment and sign off.</p>` +
        kpis([[total, "series checked (6 markets × 4 competitors × 3 metrics)"], [flagged.length, "flagged by the routed rules", "warn"], [`${wrong} of ${total}`, "a z-score alone would get wrong", "bad"], [`${done} of ${total}`, "market-competitor checks signed off", "good"]]) +
        `<div class="grid2"><div class="card"><h3>Sign-off grid</h3><p>One row per market and competitor. Click a cell to open it.</p><table class="hub"><thead><tr><th>Market</th><th>Competitor</th>${MN.map((n) => `<th>${n}</th>`).join("")}</tr></thead><tbody>` +
        V.MARKETS.map((mk, m) => V.PLATFORMS.map((pl, p) => `<tr class="${p === 0 ? "mstart" : ""}">${p === 0 ? `<th rowspan="${V.PLATFORMS.length}" class="mk">${mk}</th>` : ""}<th class="pl">${pl}</th>${V.METRICS.map(({ k }) => { const f = ser(m, p, k).res.flagged, s = state.sign[`${m},${p},${k}`]; return `<td><button type="button" class="cell s${s}${f ? " flag" : ""}${m === sm && p === sp && k === sk ? " on" : ""}" data-act="cell" data-m="${m}" data-p="${p}" data-k="${k}" aria-label="${mk} ${pl} ${k}: ${ST[s]}${f ? ", flagged" : ""}">${ST[s]}<small>${f ? "flagged" : "clear"}</small></button></td>`; }).join("")}</tr>`).join("")).join("") +
        `</tbody></table><div class="legend"><span><i style="background:rgba(251,191,36,.5)"></i>Open</span><span><i style="background:rgba(96,165,250,.5)"></i>In review</span><span><i style="background:rgba(45,212,191,.5)"></i>Signed off</span><span><i style="box-shadow:inset 0 0 0 1px #f87171"></i>Flagged by the detector</span></div></div>` +
        `<div class="card sticky"><h3>${V.MARKETS[sm]} · ${V.PLATFORMS[sp]} · ${kn}</h3><p>${r.flagged ? "Flagged." : "Clear."} Classified as <b>${r.type}</b>, so ${r.type === "steady" ? "the z-score" : "% change and MAD"} decide it.</p>${chart(cur.vals, r, false)}` +
        `<ul class="rules">${ruleRow("z", "Z-score")}${ruleRow("pc", "% change")}${ruleRow("mad", "MAD on changes")}</ul><p class="small" style="margin-top:8px">${xl("detector", { m: sm, p: sp, k: sk }, "Open in detector", "hub", `${V.MARKETS[sm]} ${V.PLATFORMS[sp]}`)}</p>` +
        `<p style="margin-top:12px">Status <span class="seg" role="group" aria-label="Status">${ST.map((t, i) => `<button type="button" data-act="status" data-v="${i}" aria-pressed="${state.sign[key] === i}">${t}</button>`).join("")}</span></p>` +
        `<label>Comment<textarea data-act="note" placeholder="Why is this an artefact, or a real move? Comments stay on the row.">${esc(state.notes[key] || "")}</textarea></label></div></div>` +
        `<div class="card wide"><h3>Draft callout</h3><p>Written from the grid, ready to paste into the monthly note.</p><div class="end" style="margin-top:0"><small>Month summary</small>${done} of ${total} market-competitor checks are signed off.${flagOpen.length ? ` Still open: ${esc(call)}.` : " Every flag has been cleared, so the month is ready to publish."}</div></div>`;
    },

    journey(q) {
      const m = q.m != null ? +q.m : 2, j = V.journey(m), bad = j.hops.find((h) => h.bad), BY = ["all", "competitor", "segment", "vertical"], by = BY.includes(q.by) ? q.by : "competitor";
      const BYN = ["All stores together", "Competitor", "Segment", "Vertical"], CC = ["#38bdf8", "#a78bfa", "#f472b6", "#4ade80"], coh = by === "all" ? null : V.journeyCohorts(m, by).cohorts;
      const meta = { inc: ["Collected listings", j.inc], ing: ["Ingested", j.ing], rej: ["Rejected", j.rejected], ded: ["Deduplicated", j.ded], dup: ["Duplicates", j.dupes], mat: ["Matched to ours", j.mat], unm: ["Competitor-only", j.unmatched] };
      const nm = (id) => ({ ing: 0, ded: 1, mat: 2 }[id]), pct = (v) => `${((100 * v) / j.inc).toFixed(1)}%`;
      const isBad = (id) => nm(id) != null && j.hops[nm(id)].bad, unmBad = j.hops[2].bad;
      const cid = (l) => (l.c == null ? null : +String(l.c).slice(1)), cbad = (l) => { const c = coh[cid(l)], h = nm(l.t.id); return h != null && c.hops[h].bad || (l.t.id === "unm" && c.hops[2].bad); };
      let cols, links;
      if (!coh) {
        cols = [[{ id: "inc", value: j.inc }], [{ id: "ing", value: j.ing }, { id: "rej", value: j.rejected }], [{ id: "ded", value: j.ded }, { id: "dup", value: j.dupes }], [{ id: "mat", value: j.mat }, { id: "unm", value: j.unmatched }]];
        links = [{ s: "inc", t: "ing", value: j.ing }, { s: "inc", t: "rej", value: j.rejected }, { s: "ing", t: "ded", value: j.ded }, { s: "ing", t: "dup", value: j.dupes }, { s: "ded", t: "mat", value: j.mat }, { s: "ded", t: "unm", value: j.unmatched }];
      } else {
        cols = [coh.map((c) => ({ id: `c${c.id}`, value: c.inc })), cols1(), [{ id: "ded", value: j.ded }, { id: "dup", value: j.dupes }], [{ id: "mat", value: j.mat }, { id: "unm", value: j.unmatched }]];
        links = [];
        const add = (s, t, key, c) => links.push({ s, t, value: c[key], c: `c${c.id}` });
        coh.forEach((c) => { add(`c${c.id}`, "ing", "ing", c); add(`c${c.id}`, "rej", "rej", c); });
        coh.forEach((c) => add("ing", "ded", "ded", c));
        coh.forEach((c) => add("ing", "dup", "dup", c));
        coh.forEach((c) => add("ded", "mat", "mat", c));
        coh.forEach((c) => add("ded", "unm", "unm", c));
      }
      function cols1() { return [{ id: "ing", value: j.ing }, { id: "rej", value: j.rejected }]; }
      const L = Z.sankeyLayout(cols, links, 860, 320, { pad: 14, left: 140, right: 150 });
      const stage = (n) => (isBad(n.id) || (n.id === "unm" && unmBad) ? "#f87171" : ["rej", "dup", "unm"].includes(n.id) ? "#fbbf24" : "#2dd4bf");
      const sk = Z.sankey(L, 860, 320, {
        label: "Store journey",
        nodeColor: (n) => (coh && n.col === 0 ? CC[+n.id.slice(1)] : coh && ["ing", "ded", "mat"].includes(n.id) && !isBad(n.id) ? "#94a3b8" : stage(n)),
        linkColor: (l) => (coh ? (cbad(l) ? "#f87171" : ["rej", "dup", "unm"].includes(l.t.id) ? "#fbbf24" : CC[cid(l)]) : isBad(l.t.id) || (l.t.id === "unm" && unmBad) ? "#f87171" : "#60a5fa"),
        linkFrom: coh ? (l) => CC[cid(l)] : null,
        nodeAttrs: (n) => (coh && n.col === 0 ? `data-c="${n.id}"` : ""),
        nodeLabel: (n) => (coh && n.col === 0 ? coh[+n.id.slice(1)].name : `${meta[n.id][0]} · ${fmt(meta[n.id][1])}`),
        nodeLines: (n) => { if (coh && n.col === 0) { const c = coh[+n.id.slice(1)]; return [c.name, `${fmt(c.inc)} · ${pct(c.inc)}`]; } return [meta[n.id][0], `${fmt(meta[n.id][1])} · ${n.id === "inc" ? "all stores" : pct(meta[n.id][1])}`]; },
        linkLabel: (l) => {
          if (coh) { if (!cbad(l) || nm(l.t.id) == null) return null; const c = coh[cid(l)], h = c.hops[nm(l.t.id)]; return { t: `${c.name} · ${(h.got * 100).toFixed(1)}% kept`, bad: true }; }
          const h = nm(l.t.id) != null && j.hops[nm(l.t.id)]; return h ? { t: `${(h.got * 100).toFixed(1)}% kept${h.bad ? ` · usual ${Math.round(h.usual * 100)}%` : ""}`, bad: h.bad } : null;
        },
        linkTip: (l) => (coh ? `${coh[cid(l)].name}: ${meta[l.s.id] ? meta[l.s.id][0] : "Collected"} to ${meta[l.t.id][0]}: ${fmt(l.value)}` : `${meta[l.s.id][0]} to ${meta[l.t.id][0]}: ${fmt(l.value)}`),
        nodeTip: (n) => (coh && n.col === 0 ? `${coh[+n.id.slice(1)].name}: follow this cohort` : meta[n.id][0]),
      });
      const legend = coh ? coh.map((c) => `<span><i style="background:${CC[c.id]}"></i>${esc(c.name)}</span>`).join("") + `<span><i style="background:#fbbf24"></i>Dropped at this hop</span><span><i style="background:#f87171"></i>Outside the usual range</span>`
        : `<span><i style="background:#2dd4bf"></i>Stage</span><span><i style="background:#60a5fa"></i>Kept</span><span><i style="background:#fbbf24"></i>Dropped at this hop</span><span><i style="background:#f87171"></i>Outside the usual range</span>`;
      let cohort = "";
      if (coh) {
        const badC = coh.filter((c) => c.hops.some((h) => h.bad)), HN = ["Ingested", "Deduplicated", "Matched"], dn = BYN[BY.indexOf(by)].toLowerCase();
        const first = badC.length ? badC[0].hops.findIndex((h) => h.bad) : -1;
        const verdict = !badC.length ? `Every ${dn} is inside its usual range at every hop.`
          : badC.length === coh.length ? `Every ${dn} is outside the usual range at <b>${HN[first]}</b>, so the break is not specific to one ${dn}. Split by another view to find where it sits.`
          : `Break localised to <b>${badC.map((c) => esc(c.name)).join(", ")}</b>: ${(badC[0].hops[first].got * 100).toFixed(1)}% kept at ${HN[first]} against a usual ${Math.round(badC[0].hops[first].usual * 100)}%. The other ${dn}s are inside their range.`;
        cohort = `<div class="card wide"><h3>Each ${dn} through the same hops</h3><p>Share kept at every hop, against the usual share. Hover a ${dn} in the chart to follow its stores all the way through.</p><div class="tablewrap"><table><thead><tr><th class="l">${BYN[BY.indexOf(by)]}</th><th>Collected</th>` + HN.map((h, i) => `<th>${h} <small>(usual ${Math.round(V.journeyCohorts(m, by).cohorts[0].hops[i].usual * 100)}%)</small></th>`).join("") + `<th class="l">Check</th></tr></thead><tbody>` +
          coh.map((c) => { const b = c.hops.some((h) => h.bad); return `<tr class="${b ? "error" : "pass"}"><td class="l"><i class="dot" style="background:${CC[c.id]}"></i>${esc(c.name)}</td><td>${fmt(c.inc)}</td>${c.hops.map((h) => `<td class="${h.bad ? "hot" : ""}">${(h.got * 100).toFixed(1)}%</td>`).join("")}<td class="l">${b ? `<span class="pill bad">Outside the usual range</span>` : `<span class="pill good">As usual</span>`}</td></tr>`; }).join("") +
          `</tbody></table></div><div class="verdict${badC.length ? "" : " ok"}">${verdict}</div></div>`;
      }
      return `<h1>Store journey</h1><p class="lede">Every competitor store is followed from collection, through matching against our own stores, to the reporting table. Distinct counts should fall only by the usual amount at each hop. Where one hop is off, the break is there and nowhere upstream. Split the flow into cohorts to see who it comes from.</p>` +
        `<div class="controls"><label>Market<select data-act="m">${opts(V.MARKETS, m)}</select></label><label>Split by<select data-act="by">${opts(BYN, BY.indexOf(by))}</select></label></div>` +
        `<div class="card wide"><h3>Competitor stores by stage · ${V.MARKETS[m]}${coh ? ` · by ${BYN[BY.indexOf(by)].toLowerCase()}` : ""}</h3><p>Red marks a hop outside its usual range. Hover a stage or a flow to trace it end to end.</p>${sk}<div class="legend">${legend}</div></div>` + cohort +
        `<div class="card wide"><h3>Hop checks${coh ? " · whole market" : ""}</h3><div class="tablewrap"><table><thead><tr><th>Hop</th><th>Usual share kept</th><th>This month</th><th class="l">Check</th></tr></thead><tbody>` +
        j.hops.map((h) => `<tr class="${h.bad ? "error" : "pass"}"><td class="l">${h.from} to ${h.to}</td><td>${Math.round(h.usual * 100)}%</td><td>${(h.got * 100).toFixed(1)}%</td><td class="l">${h.bad ? `<span class="pill bad">Outside the usual range</span>` : `<span class="pill good">As usual</span>`}</td></tr>`).join("") + `</tbody></table></div>` +
        `<div class="verdict${bad ? "" : " ok"}">${bad ? `Break localised to <b>${bad.from} to ${bad.to}</b>: ${(bad.got * 100).toFixed(1)}% kept against a usual ${Math.round(bad.usual * 100)}%. Nothing upstream needs checking, and the matched-store orders downstream will move with it.` : "Every hop is inside its usual range. Counts fall only where they should."}</div></div>` +
        `<p class="small" style="margin-top:12px">${bad ? xl("rootcause", { m: 3, p: 2 }, "See how a coverage drop is diagnosed", "journey", V.MARKETS[m] + " journey") + " " : ""}${xl("hub", {}, "Back to the hub", "journey", V.MARKETS[m] + " journey")}</p>`;
    },

    detector(q) {
      const f0 = flagged[0], m = q.m != null ? +q.m : f0.m, k = q.k || f0.k, all = q.p == null || q.p === "all", p = all ? null : +q.p, zOnly = state.rule === "z";
      const wrong = ALL.filter((x) => x.res.zOnlyWrong).length, kn = V.METRICS.find((x) => x.k === k).label;
      const isBad = (x) => (zOnly ? x.res.hit.z : x.res.flagged), why = (x) => (zOnly ? x.res.why.z : x.res.reason);
      const head = `<h1>Detector</h1><p class="lede">The latest month of every competitor series in a market, tested against its own history. Each series is classified as steady or growing, then routed to the rule that suits it: a steady series to the z-score, a growing one to percent change and MAD on its monthly changes.</p>` +
        `<div class="controls"><label>Market<select data-act="dm">${opts(V.MARKETS, m)}</select></label><label>Competitor<select data-act="dp"><option value="all"${all ? " selected" : ""}>All competitors</option>${opts(V.PLATFORMS, p)}</select></label><label>Metric<select data-act="dk">${V.METRICS.map((x) => `<option value="${x.k}"${x.k === k ? " selected" : ""}>${esc(x.label)}</option>`).join("")}</select></label>` +
        `<label>Rule set<span class="seg" role="group" aria-label="Rule set"><button type="button" data-act="rule" data-v="routed" aria-pressed="${!zOnly}">Routed by type</button><button type="button" data-act="rule" data-v="z" aria-pressed="${zOnly}">Z-score only</button></span></label></div>`;
      const table = `<div class="card wide"><h3>Everything flagged this month</h3><p>Routed rules only. Click a row to open it.</p><div class="tablewrap"><table><thead><tr><th class="l">Series</th><th class="l">Type</th><th class="l">Reason</th><th></th></tr></thead><tbody>` +
        flagged.map((x) => `<tr class="go${x.m === m && x.k === k && (all || x.p === p) ? " sel" : ""}" data-act="row" data-m="${x.m}" data-p="${x.p}" data-k="${x.k}"><td class="l">${V.MARKETS[x.m]} · ${V.PLATFORMS[x.p]} · ${V.METRICS.find((y) => y.k === x.k).label.replace(" (%)", "")}</td><td class="l">${x.res.type}</td><td class="l">${esc(x.res.reason)}</td><td>${xl("hub", { m: x.m, p: x.p, k: x.k }, "Sign-off", "detector", V.MARKETS[x.m] + " " + V.PLATFORMS[x.p])}</td></tr>`).join("") + `</tbody></table></div></div>`;
      if (all) {
        const cs = V.PLATFORMS.map((_, i) => ser(m, i, k)), nBad = cs.filter(isBad).length;
        return head +
          `<div class="grid2"><div class="card"><h3>${V.MARKETS[m]} · All competitors · ${esc(kn)}</h3><p>${nBad} of ${cs.length} competitors ${nBad === 1 ? "has" : "have"} a flagged latest month. Click a panel to open that competitor.</p><div class="minis">` +
          cs.map((x, i) => { const bad = isBad(x); return `<button type="button" class="mini${bad ? " bad" : ""}" data-act="row" data-m="${m}" data-p="${i}" data-k="${k}"><span class="mini__head"><b>${esc(V.PLATFORMS[i])}</b><span class="pill ${bad ? "bad" : "good"}">${bad ? "Flagged" : "In line"}</span></span>${chart(x.vals, x.res, zOnly, true)}</button>`; }).join("") + `</div></div>` +
          `<div class="card"><h3>Which competitor has an issue</h3><p>${V.MARKETS[m]}, ${esc(kn)}. Pick one competitor above for the rule-by-rule view.</p><div class="tablewrap"><table><thead><tr><th class="l">Competitor</th><th class="l">Type</th><th class="l">Latest month</th></tr></thead><tbody>` +
          cs.map((x, i) => `<tr class="go${isBad(x) ? " error" : ""}" data-act="row" data-m="${m}" data-p="${i}" data-k="${k}"><td class="l">${esc(V.PLATFORMS[i])}</td><td class="l">${x.res.type}</td><td class="l">${isBad(x) ? `Flagged: ${esc(why(x))}` : "In line"}</td></tr>`).join("") + `</tbody></table></div>` +
          `<p class="small" style="margin-top:10px">A z-score alone is wrong on <b>${wrong} of ${ALL.length}</b> series here, almost all of them growing ones.</p></div></div>` + table;
      }
      const s = ser(m, p, k), r = s.res, bad = isBad(s);
      const rules = [["z", "Z-score", r.why.z, r.hit.z], ["pc", "% change", r.why.pc, r.hit.pc], ["mad", "MAD on changes", r.why.mad, r.hit.mad]];
      return head +
        `<div class="grid2"><div class="card"><h3>${V.MARKETS[m]} · ${V.PLATFORMS[p]} · ${esc(kn)}</h3><p>${r.type === "steady" ? "Steady series. The shaded band is the mean plus or minus two standard deviations." : "Growing series. The z-score is not meaningful here because the mean keeps moving."}</p>${chart(s.vals, r, zOnly)}</div>` +
        `<div class="card"><h3>Which rule applies</h3><p>Classified as <b>${r.type}</b> by a trend test.</p><ul class="rules">${rules.map(([id, name, w, hit]) => `<li class="${(zOnly ? id === "z" : r.routed.includes(id)) ? "routed" : ""}${hit ? " hit" : ""}"><b>${name}</b><span>${hit ? "Flags" : "Passes"}: ${esc(w)}</span></li>`).join("")}</ul>` +
        `<div class="verdict${bad ? "" : " ok"}">${bad ? `Flagged: ${esc(why(s))}.` : "No flag: the latest month is in line with the series."}</div>` +
        (zOnly && r.hit.z !== r.flagged ? `<p class="small" style="color:var(--amber);margin-top:8px">The routed rules say ${r.flagged ? "flag" : "clear"}. The z-score alone gets this one wrong.</p>` : "") +
        `<p class="small" style="margin-top:10px">A z-score alone is wrong on <b>${wrong} of ${ALL.length}</b> series here, almost all of them growing ones.</p></div></div>` + table;
    },

    alerts(q) {
      const rows = AL.filter((a) => a.alert), isSent = (a) => state.sent.has(`${a.m},${a.p}`);
      const shown = rows.filter((a) => state.filter === "all" || (state.filter === "sent") === isSent(a));
      if (q.m != null) state.alert = `${q.m},${q.p}`;
      let sel = shown.find((a) => `${a.m},${a.p}` === state.alert) || shown[0] || null;
      state.alert = sel ? `${sel.m},${sel.p}` : null;
      const pctAbove = (a) => Math.round((100 * (a.cur - a.thr)) / a.thr);
      const msg = sel ? `<div class="msg${isSent(sel) ? " sent" : ""}"><p class="t"><i></i>Review count discrepancy detected${isSent(sel) ? " · already sent" : ""}</p><p>${V.MARKETS[sel.m]} · ${V.PLATFORMS[sel.p]} · ${esc(sel.bucket)}</p><p>Current: <b>${sel.cur} stores</b> · Threshold: <b>${sel.thr} stores</b> · Above threshold by <b>${pctAbove(sel)}%</b></p>` +
        `<table><tbody>${sel.base.map((x, i) => `<tr><td>Month −${6 - i}</td><td style="text-align:right">${x}</td></tr>`).join("")}<tr><td class="hot"><b>This month</b></td><td class="hot" style="text-align:right"><b>${sel.cur}</b></td></tr></tbody></table><p class="small" style="margin-top:8px">${xl("rootcause", { m: sel.m, p: sel.p }, "Root-cause view", "alerts", V.MARKETS[sel.m] + " " + V.PLATFORMS[sel.p] + " alert")}</p></div>` +
        `<p style="margin-top:10px">${isSent(sel) ? `<span class="pill good">Sent. Suppressed from here on</span>` : `<button type="button" class="primary" data-act="send">Send to the channel (simulated)</button>`}</p>` : `<p class="small">Nothing in this view.</p>`;
      return `<h1>Alerts</h1><p class="lede">After each ingestion, the count of stores with a review drop is compared with a rolling six-month baseline plus one standard deviation. Only the latest batch is checked, and an alert that was already sent is never sent again.</p>` +
        kpis([[rows.length, "alerts in the latest batch", "warn"], [rows.filter((a) => !isSent(a)).length, "new, not yet sent", "bad"], [rows.filter(isSent).length, "already sent (suppressed)", "good"], [AL.length - rows.length, "pairs inside their normal range", "good"]]) +
        `<div class="controls"><label>Show<span class="seg" role="group" aria-label="Show">${[["new", "New"], ["sent", "Sent"], ["all", "All"]].map(([v, t]) => `<button type="button" data-act="filter" data-v="${v}" aria-pressed="${state.filter === v}">${t}</button>`).join("")}</span></label></div>` +
        `<div class="grid2"><div class="card"><h3>Alerts</h3><div class="tablewrap"><table><thead><tr><th class="l">Market · competitor</th><th class="l">Type</th><th>Now</th><th>Threshold</th><th class="l">Status</th></tr></thead><tbody>` +
        (shown.map((a) => `<tr class="go${sel && a === sel ? " sel" : ""}" data-act="alert" data-m="${a.m}" data-p="${a.p}"><td class="l">${V.MARKETS[a.m]} · ${V.PLATFORMS[a.p]}</td><td class="l">${esc(a.bucket)}</td><td>${a.cur}</td><td>${a.thr}</td><td class="l">${isSent(a) ? `<span class="pill good">Sent</span>` : `<span class="pill bad">New</span>`}</td></tr>`).join("") || `<tr><td class="l" colspan="5">Nothing in this view.</td></tr>`) + `</tbody></table></div></div><div class="card"><h3>Message preview</h3><p>What the channel would receive.</p>${msg}</div></div>`;
    },

    rootcause(q) {
      const m = q.m != null ? +q.m : 3, p = q.p != null ? +q.p : 2, r = V.rootCause(m, p), gate = Math.abs(r.shift) >= 0.1, top = r.comps.slice(0, 2).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
      const lost = r.stores0 - r.stores1, mx = Math.max(...r.comps.map((c) => Math.abs(c[1])), 1);
      const bars = r.comps.map(([n, d]) => `<div class="brow"><span>${n}</span><span class="tr"><i class="mid"></i><i class="f" style="${d >= 0 ? `left:50%;width:${(50 * d) / mx}%;background:#fbbf24` : `right:50%;width:${(50 * -d) / mx}%;background:#f87171`}"></i></span><span class="v ${d < 0 ? "hot" : ""}">${d >= 0 ? "+" : ""}${d.toFixed(1)} pp</span></div>`).join("");
      let end;
      if (!gate) end = "Stop. A move under 0.1 percentage points is noise, so no deep dive is needed.";
      else if (top[0] === "Shared-store orders" && lost > 0) end = `Shared store count fell from ${fmt(r.stores0)} to ${fmt(r.stores1)} (${fmt(lost)} stores lost). The list below ranks the lost stores by segment and vertical, ready to hand to the matching team.`;
      else if (top[0] === "Shared-store orders") end = "The shared store count is unchanged, so the move is in orders per shared store. Next: rank the same stores by their change in orders.";
      else end = `${top[0]} moved most. Next: list the stores that joined or left and the orders they carried.`;
      const csv = () => "segment,vertical,stores,orders\n" + r.rows.map((x) => `${x.segment},${x.vertical},${x.stores},${x.orders}`).join("\n");
      views._csv = csv;
      return `<h1>Root cause</h1><p class="lede">From "this moved" to a store list, in a fixed order. Is the move at least 0.1 percentage points? Which component caused it? What changed inside it? The path ends in a list of stores with their orders, or a handoff.</p>` +
        `<div class="controls"><label>Market<select data-act="rm">${opts(V.MARKETS, m)}</select></label><label>Competitor<select data-act="rp">${opts(V.PLATFORMS, p)}</select></label></div>` +
        kpis([[`${r.cov0.toFixed(1)}% → ${r.cov1.toFixed(1)}%`, "order coverage, last month to this month"], [`${r.shift >= 0 ? "+" : ""}${r.shift.toFixed(1)} pp`, gate ? "above the 0.1 pp gate" : "below the 0.1 pp gate", gate ? (r.shift < 0 ? "bad" : "good") : ""]]) +
        `<div class="card wide"><h3>1. Which component moved</h3><p>Each component's share of all orders, this month against last. Order coverage is the shared-store share plus our own share; competitor-only orders are the part we cannot see.</p><div class="bars">${bars}</div></div>` +
        `<div class="end"><small>${gate ? "2. What changed inside it" : "Result"}</small>${esc(end)}</div>` +
        (gate && top[0] === "Shared-store orders" && r.rows.length ? `<div class="card wide" style="margin-top:14px"><h3>Lost shared stores, ranked by orders</h3><p>${fmt(lost)} stores in total. Synthetic list.</p><div class="tablewrap"><table><thead><tr><th class="l">Segment</th><th class="l">Vertical</th><th>Stores</th><th>Orders</th></tr></thead><tbody>${r.rows.map((x) => `<tr><td class="l">${x.segment}</td><td class="l">${x.vertical}</td><td>${fmt(x.stores)}</td><td>${fmt(x.orders)}</td></tr>`).join("")}</tbody></table></div><p style="margin-top:10px"><button type="button" class="primary" data-act="csv">Download the list (CSV)</button></p></div>` : "") +
        `<p class="small" style="margin-top:12px">${xl("detector", { m, p, k: "coverage" }, "See the coverage series in the detector", "rootcause", V.MARKETS[m] + " " + V.PLATFORMS[p])}</p>`;
    },
  };

  // Sankey: hovering a stage or flow lights up its whole path and dims the rest
  function skFocus(e) {
    const t = e.target.closest && e.target.closest(".sk-node, .sk-link"), svg = t && t.closest("svg.sk");
    document.querySelectorAll("svg.sk.has-focus").forEach((x) => { x.classList.remove("has-focus"); x.querySelectorAll(".on").forEach((y) => y.classList.remove("on")); });
    if (!svg) return;
    const links = [...svg.querySelectorAll(".sk-link")], on = new Set(), ids = new Set();
    const walk = (id, fwd) => links.forEach((l) => { const from = fwd ? l.dataset.s : l.dataset.t, to = fwd ? l.dataset.t : l.dataset.s; if (from === id && !on.has(l)) { on.add(l); ids.add(to); walk(to, fwd); } });
    const c = t.dataset.c;
    if (c != null) links.forEach((l) => { if (l.dataset.c === c) { on.add(l); ids.add(l.dataset.s); ids.add(l.dataset.t); } });
    else if (t.classList.contains("sk-node")) { ids.add(t.dataset.n); walk(t.dataset.n, true); walk(t.dataset.n, false); }
    else { on.add(t); ids.add(t.dataset.s); ids.add(t.dataset.t); walk(t.dataset.t, true); walk(t.dataset.s, false); }
    svg.classList.add("has-focus");
    on.forEach((l) => l.classList.add("on"));
    svg.querySelectorAll(".sk-node").forEach((n) => n.classList.toggle("on", ids.has(n.dataset.n)));
  }
  document.addEventListener("mouseover", skFocus);
  document.addEventListener("mouseout", (e) => { const r = e.relatedTarget; if (!r || !r.closest || !r.closest(".sk-node, .sk-link")) skFocus({ target: document.body }); });

  // ---------- router
  function render() {
    const { tab, q } = parse(), h = location.hash;
    const st = state.stack; if (st[st.length - 2] === h) st.pop(); else if (st[st.length - 1] !== h) st.push(h);
    $("#tabs").innerHTML = TABS.map(([k, t]) => `<a href="${href(k)}"${k === tab ? ' aria-current="page"' : ""}>${t}</a>`).join("");
    $("#view").innerHTML = views[tab](q);
    const ctx = $("#ctx");
    if (q.from && TABS.some((t) => t[0] === q.from)) { ctx.hidden = false; ctx.innerHTML = `From <b>${esc(label(q.from))}</b>${q.fl ? ` · ${esc(q.fl)}` : ""}<button type="button" data-act="back">&larr; Back to ${esc(label(q.from))}</button>`; } else ctx.hidden = true;
    $("#back").hidden = st.length < 2;
    document.title = `${label(tab)} · Metric validation workbench`;
  }
  const replace = (tab, q) => { history.replaceState(null, "", href(tab, q)); const st = state.stack; st[st.length - 1] = location.hash; render(); };
  addEventListener("hashchange", () => { render(); scrollTo(0, 0); });
  $("#back").addEventListener("click", () => history.back());
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act, { tab, q } = parse();
    if (a === "back") history.back();
    else if (a === "cell") { state.sel = { m: +b.dataset.m, p: +b.dataset.p, k: b.dataset.k }; render(); }
    else if (a === "status") { state.sign[`${state.sel.m},${state.sel.p},${state.sel.k}`] = +b.dataset.v; render(); }
    else if (a === "rule") { state.rule = b.dataset.v; render(); }
    else if (a === "row") replace("detector", { m: b.dataset.m, p: b.dataset.p, k: b.dataset.k });
    else if (a === "filter") { state.filter = b.dataset.v; state.alert = null; render(); }
    else if (a === "alert") { state.alert = `${b.dataset.m},${b.dataset.p}`; render(); }
    else if (a === "send") { state.sent.add(state.alert); render(); }
    else if (a === "csv") { const url = URL.createObjectURL(new Blob([views._csv()], { type: "text/csv" })), l = document.createElement("a"); l.href = url; l.download = "lost-shared-stores-synthetic.csv"; l.click(); URL.revokeObjectURL(url); }
  });
  document.addEventListener("input", (e) => { if (e.target.dataset.act === "note" && state.sel) state.notes[`${state.sel.m},${state.sel.p},${state.sel.k}`] = e.target.value; });
  document.addEventListener("change", (e) => {
    const a = e.target.dataset.act, { tab, q } = parse(); if (!a) return;
    const v = e.target.value, f0 = flagged[0];
    if (a === "m") replace("journey", q.by ? { m: v, by: q.by } : { m: v });
    else if (a === "by") replace("journey", { m: q.m != null ? q.m : 2, by: ["all", "competitor", "segment", "vertical"][+v] });
    else if (a === "dm") replace("detector", { m: v, p: q.p != null ? q.p : "all", k: q.k || f0.k });
    else if (a === "dp") replace("detector", { m: q.m != null ? q.m : f0.m, p: v, k: q.k || f0.k });
    else if (a === "dk") replace("detector", { m: q.m != null ? q.m : f0.m, p: q.p != null ? q.p : "all", k: v });
    else if (a === "rm") replace("rootcause", { m: v, p: q.p != null ? q.p : 2 });
    else if (a === "rp") replace("rootcause", { m: q.m != null ? q.m : 3, p: v });
  });
  render();
})();
