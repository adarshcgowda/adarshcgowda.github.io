/* Portfolio interactions. Plain JavaScript, no libraries.
   Every section is readable without this file; it only adds the interactive layer.
   Motion is skipped for people who ask for reduced motion. */

(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Header: reading progress and the current section in the nav

  function initProgress() {
    const bar = $(".progress__bar");
    if (!bar) return;
    let queued = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`;
      queued = false;
    };
    addEventListener("scroll", () => {
      if (!queued) requestAnimationFrame(update);
      queued = true;
    }, { passive: true });
    update();
  }

  function initNav() {
    const links = $$(".nav a");
    // A link can cover several sections: "Who" runs from the very top through to the Who section.
    const owner = new Map();
    links.forEach((a) => {
      const ids = (a.dataset.covers || a.getAttribute("href").slice(1)).split(" ");
      ids.forEach((id) => { const el = document.getElementById(id); if (el) owner.set(el, a); });
    });
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const active = owner.get(entry.target);
        links.forEach((a) => {
          if (a === active) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    owner.forEach((_, el) => observer.observe(el));
  }

  // Prologue: magnetic words + traveler on the lead chart (replaces the mini trend)

  function initHeroStage() {
    const hero = $("[data-hero]");
    if (!hero) return;
    const chart = $("[data-game]", hero);
    const line = $("[data-trend-line]", hero);
    const dot = $("[data-trend-dot]", hero);

    const stage = () => hero.classList.add("is-staged");

    if (reduceMotion) {
      stage();
      hero.classList.add("is-flagged");
      if (chart) {
        chart.classList.add("is-revealed", "is-found");
      }
      return;
    }

    // Wait one frame so the scattered/hidden state paints first.
    // During the landing intro this waits for the headline step.
    const begin = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      stage();
      if (!line || !dot || typeof line.getTotalLength !== "function") {
        setTimeout(() => hero.classList.add("is-flagged"), 1600);
        return;
      }

      const total = line.getTotalLength();
      // Month 19 / the dip is near x=740 on the 1000-wide path
      const flagAt = 0.72;
      const duration = 2200;
      const delay = 450;
      const start = performance.now() + delay;
      let flagged = false;
      let started = false;

      const place = (t) => {
        const p = line.getPointAtLength(total * Math.max(0, Math.min(1, t)));
        dot.setAttribute("cx", p.x.toFixed(2));
        dot.setAttribute("cy", p.y.toFixed(2));
      };
      place(0);

      const tick = (now) => {
        if (now < start) {
          requestAnimationFrame(tick);
          return;
        }
        if (!started) {
          started = true;
          dot.style.opacity = "1";
        }
        const u = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - u, 3);
        place(eased);
        if (!flagged && eased >= flagAt) {
          flagged = true;
          hero.classList.add("is-flagged");
          dot.style.fill = "var(--signal)";
        }
        if (u < 1) requestAnimationFrame(tick);
        else {
          place(1);
          dot.style.opacity = "0";
        }
      };
      requestAnimationFrame(tick);
    }));

    if (document.documentElement.classList.contains("intro")) {
      window.addEventListener("intro:title", begin, { once: true });
      // failsafe: never leave the headline unstaged
      setTimeout(() => { if (!hero.classList.contains("is-staged")) begin(); }, 15000);
    } else begin();
  }

  // Prologue: the same line, by eye and against its own baseline

  function initGame() {
    const fig = $("[data-game]");
    if (!fig) return;
    const status = $("[data-game-status]", fig);
    const buttons = $$("[data-view]", fig);
    const svg = $("svg", fig);
    const line = $("[data-trend-line]", fig);
    const flag = $(".hero-chart__dot", fig);
    const more = ' <a class="game__more" href="#cases">See how I do it \u2192</a>';
    const reveal =
      "Month 19 dropped to 384 when 600\u2013912 was expected. Spotting it by eye works for one chart. I build systems that do it automatically across 24 countries and 20+ platforms, and attach a reason to every flag." +
      more;
    const copy = {
      eye: "Illustrative series. By eye, one dip is easy to explain away.",
      sys: "<strong>With a baseline.</strong> " + reveal,
    };

    const setView = (sys, html) => {
      fig.classList.toggle("is-revealed", sys);
      fig.classList.toggle("is-found", sys);
      buttons.forEach((b) => {
        const on = (b.dataset.view === "sys") === sys;
        b.classList.toggle("is-selected", on);
        b.setAttribute("aria-pressed", String(on));
      });
      status.innerHTML = html;
    };

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        const sys = button.dataset.view === "sys";
        setView(sys, copy[sys ? "sys" : "eye"]);
      });
    });
    status.innerHTML = copy.eye;

    // Click a month: one invisible column per point, using the chart's own coordinates
    if (!svg || !line || !flag) return;
    const xs = [...line.getAttribute("d").matchAll(/[ML](\d+),\d+/g)].map((m) => Number(m[1]));
    const bad = xs.indexOf(Number(flag.getAttribute("cx")));
    if (bad < 0) return;
    const half = (xs[1] - xs[0]) / 2;
    const picks = document.createElementNS(SVG_NS, "g");
    picks.setAttribute("aria-hidden", "true");
    xs.forEach((x, i) => {
      const col = document.createElementNS(SVG_NS, "rect");
      col.setAttribute("class", "hero-chart__pick");
      col.setAttribute("x", x - half);
      col.setAttribute("y", 60);
      col.setAttribute("width", half * 2);
      col.setAttribute("height", 190);
      const tip = document.createElementNS(SVG_NS, "title");
      tip.textContent = `Month ${i + 1}`;
      col.append(tip);
      col.addEventListener("click", () => {
        if (fig.classList.contains("is-found")) return;
        if (i === bad) {
          setView(true, "<strong>You caught it.</strong> " + reveal);
          return;
        }
        col.classList.add("is-miss");
        setTimeout(() => col.classList.remove("is-miss"), 900);
        status.innerHTML = `<strong>Month ${i + 1} sits inside its normal range.</strong> Look again, or switch on the baseline.`;
      });
      picks.append(col);
    });
    svg.append(picks);
  }

  // Numbers marked data-count count up once, when they first come into view

  function initCounters() {
    const els = $$("[data-count]");
    if (reduceMotion || !els.length) return;
    const run = (el) => {
      const [, prefix, num, suffix] = el.textContent.match(/^(\D*)(\d+)(.*)$/);
      const target = Number(num);
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min((now - start) / 900, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = `${prefix}${Math.round(target * eased)}${suffix}`;
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        run(entry.target);
      });
    }, { threshold: 0.6 });
    els.forEach((el) => observer.observe(el));
  }

  // Chapter 1: a walker follows the road as the chapters scroll past

  function initJourney() {
    const root = $("[data-journey]");
    if (!root) return;
    const track = $(".journey__track", root);
    const svg = $(".vroad", root);
    const chapters = $$(".chapter", root);
    const road = $("[data-road]", root);
    const edge = $("[data-road-edge]", root);
    const centre = $("[data-road-centre]", root);
    const walker = $("[data-walker]", root);
    const flip = $("[data-walker-flip]", root);
    const part = (name) => $(`[data-w=${name}]`, walker);
    const place = $("[data-journey-place]", root);
    const question = $("[data-journey-question]", root);
    if (!track || !svg || !road || !chapters.length) return;

    // What the walker carries on the way to each stop
    const CARRY = { 0: ["in"], 1: ["de"], 2: ["zf", "hannover"], 3: ["srh"], 4: ["tesla"], 5: ["in", "ubereats"] };
    const BADGE_W = { de: 34, in: 34, zf: 34, srh: 34, tesla: 34, ubereats: 34, hannover: 64 };
    const placard = $("[data-placard]", root);
    const placardItems = $("[data-placard-items]", placard);
    let placardFor = -1;
    let current = -1;

    const HALF = 34;          // half the svg width; the road swings at most +-SWING either side of the spine
    const SWING = 16;
    let stopY = [];           // y of each chapter's dot, in track coordinates
    let total = 0, yStart = 0, yEnd = 0;

    // The road: one S-curve between neighbouring chapter dots, so it crosses the spine at every stop.
    const build = () => {
      const tr = track.getBoundingClientRect();
      stopY = chapters.map((c) => c.getBoundingClientRect().top - tr.top + 11);
      yStart = Math.max(0, stopY[0] - 36);
      yEnd = stopY[stopY.length - 1] + 70;
      const ys = [yStart, ...stopY, yEnd];
      const d = `M0,${ys[0].toFixed(1)} L0,${ys[ys.length - 1].toFixed(1)}`; // straight down the spine
      [road, edge, centre].forEach((p) => p.setAttribute("d", d));
      svg.setAttribute("viewBox", `${-HALF} 0 ${HALF * 2} ${tr.height.toFixed(1)}`);
      svg.setAttribute("height", tr.height.toFixed(1));
      total = road.getTotalLength();
    };

    // Path length at the first point whose y reaches `y` (the road only ever runs downwards).
    const lengthAtY = (y) => {
      let lo = 0, hi = total;
      for (let n = 0; n < 24; n++) {
        const mid = (lo + hi) / 2;
        if (road.getPointAtLength(mid).y < y) lo = mid; else hi = mid;
      }
      return hi;
    };

    const setLine = (name, x1, y1, x2, y2) => {
      const e = part(name);
      e.setAttribute("x1", x1); e.setAttribute("y1", y1);
      e.setAttribute("x2", x2); e.setAttribute("y2", y2);
    };

    // Stick figure with its feet at (0,0); `ph` is the walk phase in radians.
    const pose = (ph) => {
      // A real miniature: the hero photo cut into torso, two arms, and two legs (thigh + shin). Walking towards the viewer,
      // the stepping leg lifts and its shin foreshortens, the planted leg takes the weight, hands stay in the pockets, and the body rises, sways and leans over the planted foot.
      const s = Math.sin(ph), c = Math.cos(ph);
      const liftA = Math.max(0, s), liftB = Math.max(0, -s);
      const bob = Math.abs(c) * 0.9, sway = s * 1.1;
      const mt = (cx, cy, r, sy, dx, dy) => `translate(${dx.toFixed(2)},${dy.toFixed(2)}) translate(${cx},${cy}) rotate(${r.toFixed(2)}) scale(1,${sy.toFixed(3)}) translate(${-cx},${-cy})`;
      part("mThL").setAttribute("transform", mt(-2.5, -26, -liftA * 2, 1 - 0.07 * liftA, sway * 0.5, -liftA * 1.4 + bob * 0.3));
      part("mShL").setAttribute("transform", mt(-3.5, -14.3, liftA * 5, 1 - 0.32 * liftA, 0, 0));
      part("mThR").setAttribute("transform", mt(2.5, -26, liftB * 2, 1 - 0.07 * liftB, sway * 0.5, -liftB * 1.4 + bob * 0.3));
      part("mShR").setAttribute("transform", mt(3.5, -14.3, -liftB * 5, 1 - 0.32 * liftB, 0, 0));
      part("mTorso").setAttribute("transform", `translate(${sway.toFixed(2)},${(-bob).toFixed(2)}) rotate(${(sway * 1.1).toFixed(2)} 0 0)`);
      // graduation cap on the head, briefcase in the hand
      part("cap").setAttribute("transform", `translate(${(sway - 0.4).toFixed(2)},${(-57.5 - bob).toFixed(2)}) rotate(${(sway * 1.1).toFixed(2)}) scale(.6)`);
      // briefcase swings from the left hand; the placard is held up in the right hand and sways with the stride
      const lx = sway - 8.5 - s * 2.1, rx = sway + 8.5 + s * 2.1, hy = -37 - bob;
      part("case").setAttribute("transform", `translate(${lx.toFixed(2)},${(hy + 2.4).toFixed(2)}) rotate(${(s * 9).toFixed(2)}) scale(.8)`);
      const pl = $("[data-placard]", root);
      if (pl) pl.setAttribute("transform", `translate(${rx.toFixed(2)},${hy.toFixed(2)}) rotate(${(-s * 5 + 2).toFixed(2)}) scale(.85) translate(0,-22)`);
    };

    const activate = (i) => {
      if (i === current) return;
      current = i;
      chapters.forEach((c, k) => {
        c.classList.toggle("is-active", k === i);
        c.classList.toggle("is-passed", k < i);
      });
      // outfit: graduation cap during the master's chapter, then a tie and briefcase from ZF onwards
      part("cap").setAttribute("opacity", i === 1 ? 1 : 0);
      part("case").setAttribute("opacity", i >= 2 ? 1 : 0);
      place.textContent = chapters[i].dataset.place;
      question.textContent = `\u201c${chapters[i].dataset.question}\u201d`;
    };

    const setPlacard = (dest) => {
      if (dest === placardFor) return;
      placardFor = dest;
      placardItems.replaceChildren();
      const names = CARRY[dest] || [];
      const gap = 4;
      let x = -(names.reduce((s, n) => s + BADGE_W[n], 0) + gap * (names.length - 1)) / 2;
      names.forEach((n) => {
        const use = document.createElementNS(SVG_NS, "use");
        use.setAttribute("href", `#badge-${n}`);
        use.setAttribute("x", x + BADGE_W[n] / 2);
        placardItems.append(use);
        x += BADGE_W[n] + gap;
      });
    };

    // Finish line: the walker takes off like Superman, loops round on the right, then streaks off to the left and vanishes.
    const flier = document.createElementNS(SVG_NS, "g");
    flier.setAttribute("opacity", "0");
    flier.innerHTML =
      // just a hint of speed: three soft lines behind him
      '<line class="th-bolt" x1="-44" y1="-9" x2="-78" y2="-9"/>' +
      '<line class="th-bolt" x1="-46" y1="1" x2="-96" y2="1"/>' +
      '<line class="th-bolt" x1="-44" y1="10" x2="-72" y2="10"/>' +
      '<path d="M16,-5 Q-8,-17 -42,-10 Q-18,-1 16,6 Z" fill="#e0243c" stroke="#9c1226" stroke-width=".8"/>' +
      '<g transform="translate(-24,0) rotate(90) scale(.86)"><image href="assets/portrait-cutout.webp" x="-15.46" y="-58" width="30.92" height="59.4" preserveAspectRatio="none"/></g>';
    walker.append(flier);
    const bolts = $$(".th-bolt", flier);
    const flicker = (now) => {
      bolts.forEach((b, i) => b.setAttribute("opacity", (0.45 + 0.25 * Math.sin(now / 140 + i * 2)).toFixed(2)));
    };
    const flightPath = document.createElementNS(SVG_NS, "path");
    // Drawn in screenshot pixels relative to the walker, then scaled to CSS pixels by K:
    // a small loop at the walker, a long diagonal down-right across the page, round the far right, and back left along the bottom, off screen.
    const K = 0.73;
    flightPath.setAttribute("d",
      "M0,0 C5,-30 55,-30 52,0 C50,25 -5,30 -20,10 C-30,-5 10,10 32,35 " +
      "C300,110 520,200 685,290 C790,347 875,385 865,445 C855,540 500,580 -15,575 " +
      "C-400,572 -800,555 -1115,550 L-1700,540");
    const flightLen = flightPath.getTotalLength();
    const FLIGHT_MS = 2600;     // quick: he takes off the moment the finish line is reached
    let flight = 0, flown = false, flightRaf = 0;

    const stopFlight = () => {
      cancelAnimationFrame(flightRaf);
      flightRaf = 0;
      flight = 0;
      flier.setAttribute("opacity", "0");
      svg.classList.remove("is-flying");
    };

    const startFlight = () => {
      flown = true;
      flight = performance.now();
      const fitY = 1;
      svg.classList.add("is-flying");
      flip.setAttribute("opacity", "0");
      placard.setAttribute("opacity", "0");
      const step = (now) => {
        const t = Math.min(1, (now - flight) / FLIGHT_MS);
        const e = (t < 0.12 ? (t * t) / 0.24 : t - 0.06) / 0.94; // gentle start, then steady speed
        const L = Math.min(flightLen - 0.01, e * flightLen);
        const p = flightPath.getPointAtLength(L);
        const q = flightPath.getPointAtLength(Math.min(flightLen, L + 2));
        const dx = q.x - p.x, dy = (q.y - p.y) * fitY;
        const left = dx < 0;
        const a = (left ? Math.atan2(-dy, -dx) : Math.atan2(dy, dx)) * 180 / Math.PI;
        const shrink = t > 0.8 ? 1 - 0.6 * ((t - 0.8) / 0.2) : 1;
        flier.setAttribute("transform",
          `translate(${(p.x * K).toFixed(1)},${(p.y * K * fitY - 18).toFixed(1)}) rotate(${a.toFixed(1)}) scale(${left ? -shrink : shrink},${shrink})`);
        flicker(now);
        flier.setAttribute("opacity", (t > 0.88 ? Math.max(0, 1 - (t - 0.88) / 0.12) : 1).toFixed(2));
        if (t < 1) flightRaf = requestAnimationFrame(step);
        else { flightRaf = 0; flier.setAttribute("opacity", "0"); svg.classList.remove("is-flying"); }
      };
      flightRaf = requestAnimationFrame(step);
    };

    // The walker stays about 40% down the screen; the road scrolls under it, so it walks as you scroll.
    const update = () => {
      if (!total) return;
      const tr = track.getBoundingClientRect();
      const want = innerHeight * 0.4 - tr.top;
      if (flightRaf && tr.top + yEnd < -innerHeight * 0.6) stopFlight();       // scrolled far past while he was flying: he has gone
      const y = Math.min(yEnd - 20, Math.max(yStart, want));
      const L = lengthAtY(y);
      const pos = road.getPointAtLength(L);

      if (!reduceMotion && want >= yEnd - 22) {
        if (!flown) {
          const endY = tr.top + yEnd;                                      // take off only if the finish line is actually on screen
          if (endY >= -40 && endY <= innerHeight + 40) startFlight();
          else { flown = true; flip.setAttribute("opacity", "0"); placard.setAttribute("opacity", "0"); }   // scrolled straight past: no flight
        }
      } else if (flown && want < yEnd - 140) { // scrolled back up: the walker is back on the road
        flown = false;
        stopFlight();
        flip.setAttribute("opacity", "1");
      }
      if (flown) return; // in the air, or gone: leave the road alone

      walker.setAttribute("transform", `translate(${pos.x.toFixed(2)},${pos.y.toFixed(2)})`);
      flip.setAttribute("transform", "scale(1.2)");
      pose(L / 7);

      let i = 0;
      while (i < stopY.length - 1 && stopY[i + 1] <= y + 24) i++;
      const next = Math.min(i + 1, stopY.length - 1);
      const span = stopY[next] - stopY[i];
      const frac = span > 0 ? Math.min(1, Math.max(0, (y - stopY[i]) / span)) : 0;

      // Carry the flag or logo of the stop just passed (the chapter beside the walker); fade it at the stops
      const travelling = next > i && y > stopY[0];
      setPlacard(travelling ? i : -1);
      const fade = travelling && CARRY[i] ? Math.min(1, frac / 0.12, (1 - frac) / 0.12) : 0;
      placard.setAttribute("opacity", Math.max(0, fade).toFixed(2));

      activate(Math.min(chapters.length - 1, Math.max(0, i)));
    };

    // A small bridge so the hero portrait can shrink into this walker and land at the start of the road
    window.__journeyGuide = {
      startDocY: () => track.getBoundingClientRect().top + scrollY + yStart,
      startScreen: () => {
        const tr = track.getBoundingClientRect(), sr = svg.getBoundingClientRect();
        return { x: sr.left + sr.width / 2, y: tr.top + yStart };
      },
      usable: () => svg.getBoundingClientRect().width > 1,
      hideWalker: (h) => { walker.style.opacity = h ? "0" : ""; },
    };

    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; update(); });
    };
    const rebuild = () => { build(); update(); };

    build();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", rebuild);
    addEventListener("load", rebuild);
    if ("ResizeObserver" in window) new ResizeObserver(rebuild).observe(track);
    update();
  }

  // Journey panel: live tool count in the Toolkit header, and the areas rise in as the panel scrolls into view
  function initToolkit() {
    const wrap = $(".tk-wrap");
    if (!wrap) return;
    const title = $(".tk-title", wrap);
    const areas = $$(".tk__row", wrap).length, tools = $$(".tk__tool", wrap).length;
    if (title && !$(".tk-count", title)) title.insertAdjacentHTML("beforeend", `<span class="tk-count"><b>${areas}</b> areas · <b>${tools}</b> tools</span>`);
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    wrap.classList.add("will-reveal");
    new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { wrap.classList.add("is-in"); o.disconnect(); } }), { threshold: 0.15 }).observe(wrap);
  }

  // Chapter 2: case tabs, each stepping from signal to impact

  function initCases() {
    const root = $("[data-cases]");
    if (!root) return;
    const tabs = $$("[role=tab]", root);
    const panels = $$("[role=tabpanel]", root);

    const setStage = (panel, k) => {
      const steps = $$(".track__step", panel);
      const stages = $$(".stage", panel);
      const last = stages.length - 1;
      panel.style.setProperty("--stage", k);
      panel.style.setProperty("--stages", last);
      stages.forEach((s, j) => { s.hidden = j !== k; });
      steps.forEach((b, j) => {
        b.classList.toggle("is-done", j < k);
        if (j === k) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
      });
      $("[data-prev]", panel).disabled = k === 0;
      const next = $("[data-next]", panel);
      const lastPanel = panels.indexOf(panel) === panels.length - 1;
      next.textContent = k < last ? `Next: ${steps[k + 1].textContent}` : (lastPanel ? "Back to the first case" : "Next case");
      panel.dataset.stage = k;
    };

    const select = (i, focus = false) => {
      tabs.forEach((t, k) => {
        t.setAttribute("aria-selected", String(k === i));
        t.tabIndex = k === i ? 0 : -1;
      });
      panels.forEach((p, k) => { p.hidden = k !== i; });
      setStage(panels[i], 0);
      if (focus) tabs[i].focus();
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i));
      tab.addEventListener("keydown", (e) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        select((i + step + tabs.length) % tabs.length, true);
      });
    });

    panels.forEach((panel, i) => {
      $$(".track__step", panel).forEach((b, k) => b.addEventListener("click", () => setStage(panel, k)));
      $("[data-prev]", panel).addEventListener("click", () => setStage(panel, Number(panel.dataset.stage) - 1));
      $("[data-next]", panel).addEventListener("click", () => {
        const k = Number(panel.dataset.stage);
        if (k < $$(".stage", panel).length - 1) setStage(panel, k + 1);
        else select((i + 1) % panels.length, true);
      });
    });

    select(0);
  }

  // Chapter 3: the five steps, applied to the question the visitor picks

  const METHOD_ANSWERS = [
    null, // "In general" keeps the text already on the page
    [
      "Keep, change or roll back the threshold? The growth lead decides, so the answer has to fit that call.",
      "Success is orders per customer and margin per order. Guardrails are basket size and cancellations.",
      "Treatment-versus-control SQL and a power check, drafted with an AI agent from the written spec.",
      "Reconcile order counts to finance totals and confirm the split really was random.",
      "A weekly guardrail alert, in case margins drift after the rollout.",
    ],
    [
      "Is this a real drop or a data problem? And who has to act if it’s real?",
      "Orders means completed orders, not placed ones, with the same definition as last week’s report.",
      "Break the drop down by day, platform, area and pipeline stage.",
      "Check ingestion counts first. Often the number moved, not the city.",
      "A same-day alert, so the next drop shows up before the weekly review.",
    ],
    [
      "Which decision rides on this number, and how wrong can it afford to be?",
      "Trace the metric back to its written definition, or write one if there isn’t one.",
      "Rebuild it independently in SQL from the source tables.",
      "Compare stage by stage until the two numbers agree, and log why they didn’t.",
      "A data-quality check that runs before every refresh.",
    ],
  ];

  // Who does what at each step, the gate before moving on, and (per question) what the step leaves behind
  const METHOD_ROLES = [
    { own: "Who decides, what they would do with each answer, and by when.", ai: "Nothing. Framing the question is my job.", gate: "One sentence, with a named decision-maker." },
    { own: "What counts, what doesn’t, the grain and the owner.", ai: "Pressure-tests my draft for edge cases I missed.", gate: "Definition written down before any SQL." },
    { own: "The written spec, and a line-by-line review of what comes back.", ai: "First drafts of the SQL and pandas, from the spec.", gate: "Reads clean, runs on a sample, matches the spec." },
    { own: "Reconciling to the source, the edge-case calls, the decision log.", ai: "Faster digging when two numbers disagree.", gate: "Ties out to the source, tests pass, decisions logged." },
    { own: "Which thresholds should wake a human, and who that human is.", ai: "Drafts the check code from my thresholds.", gate: "Checks run on every refresh and alert a named owner." },
  ];

  const METHOD_ARTIFACTS = [
    [
      "decision:  <what changes>\nowner:     <who acts>\nneeded by: <when>",
      "metric:   <name>\ncounts:   <what is in>\nexcludes: <what is out, and why>\ngrain:    <one row per ...>",
      "spec.md  →  draft.sql  →  reviewed.sql",
      "source_total == model_total   ✓\nif not: find the stage, log why",
      "checks: freshness · volume · nulls\non failure → alert the owner",
    ],
    [
      "decision: keep | change | roll back\nowner:    growth lead",
      "success:    orders per customer, margin per order\nguardrails: basket size, cancellations",
      "-- treatment vs control, from spec v2\nSELECT arm, COUNT(DISTINCT customer_id)\nFROM orders GROUP BY arm;",
      "orders by arm  =  finance orders   ✓\nrandom split check                 ✓",
      "weekly guardrail: margin per order\non drift → alert",
    ],
    [
      "question: real drop, or a data problem?\nif real: who has to act?",
      "orders = completed orders (not placed)\nsame definition as last week’s report",
      "breakdown:\n  day × platform × area × pipeline stage",
      "ingested rows vs usual   ← check first\nthe number often moved, not the city",
      "same-day alert on orders\nagainst the series’ own history",
    ],
    [
      "decision rides on: <which number>\ntolerable error:  <how wrong is too wrong>",
      "dashboard metric  →  written definition\n(no definition? write one)",
      "independent rebuild in SQL\nfrom the source tables",
      "stage 1  ✓\nstage 2  ✓\nstage 3  ✗   →  logged why",
      "data-quality gate\nruns before every refresh",
    ],
  ];

  function initMethod() {
    const root = $("[data-method]");
    const panel = root && $("[data-bench-panel]", root);
    if (!root || !panel) return;
    const buttons = $$("[data-q]", root);
    const texts = $$(".step p", root);
    const steps = $$(".step", root);
    const names = steps.map((s) => $(".step__title", s).textContent);
    METHOD_ANSWERS[0] = texts.map((p) => p.textContent);
    const N = steps.length;
    const SWING_MS = 10000;   // one swing, left to right or back, takes ten seconds: right opens the step, left closes it
    const ACCENT = ["#19e3c1", "#5aa2ff", "#b69cff", "#ffb547", "#ff7d95"];

    let q = 0, k = 0;
    let dir = 1;              // +1 swings left to right (opens), -1 right to left (closes)
    let elapsed = 0;          // ms into the current swing
    let fNow = 0;             // 0 = swing far left, 1 = far right (also how much of the slide is open)
    let playing = !reduceMotion, railAt = 0, introDone = false;
    let glideState = null, raf = 0, last = 0, angPrev = 0, angVel = 0, lag = 0;

    steps.forEach((s, i) => {
      const h = $(".step__title", s);
      h.innerHTML = `<button type="button" class="step__btn" aria-pressed="false">${h.textContent}</button>`;
      $(".step__btn", h).addEventListener("click", () => jump(i));
    });
    panel.hidden = false;
    panel.removeAttribute("aria-live");
    root.classList.add("is-bench");

    // stage = the rope rig on top (its own thing, not touching the slide) + the slide below it
    const stage = document.createElement("div");
    stage.className = "bench__swing";
    panel.parentNode.insertBefore(stage, panel);
    const bench = stage.parentNode;
    stage.appendChild(panel);
    const rig = document.createElement("div");   // toolbar: prev / pause / next
    rig.className = "bench__rig";
    bench.insertBefore(rig, stage);
    panel.innerHTML =
      '<div class="bench__layers"><div class="bench__layer" data-over aria-live="polite"></div>' +
      '<div class="bench__layer" data-under aria-hidden="true"></div><i class="bench__edge" aria-hidden="true"></i></div>';
    const over = $("[data-over]", panel), under = $("[data-under]", panel);
    const layers = $(".bench__layers", panel), edge = $(".bench__edge", panel);

    // the data screen: covers the part of the slide he has not opened yet, and slides with his hand
    const curtain = document.createElement("div");
    curtain.className = "bench__curtain";
    curtain.setAttribute("aria-hidden", "true");
    layers.appendChild(curtain);
    const STACK = 0;                        // the screen slides fully out of the way when the slide is open
    const NS = "http://www.w3.org/2000/svg";
    const ropeHost = document.createElement('div');
    ropeHost.innerHTML =
      '<svg class="bench__rope" aria-hidden="true">' +
        '<path data-track class="rig__track"/><rect data-beam class="rig__beam" height="9" rx="4.5"/>' +
        '<line data-rope class="rig__rope"/><circle data-pivot class="rig__pivot" r="4.5"/>' +
        '<g data-bob><g data-man class="bobfig">' +
          '<path data-cape class="hero__cape" d="M-3,19 L3,19 L8,52 L2,50z"/>' +
          '<line class="bobfig__stick" x1="-7" y1="0" x2="7" y2="0"/>' +
          '<line x1="3" y1="21" x2="5" y2="1"/>' +                                     // arm holding the stick
          '<line x1="0" y1="19" x2="0" y2="42"/>' +
          '<line data-lega x1="0" y1="42" x2="-3" y2="60"/><line data-legb x1="0" y1="42" x2="3" y2="60"/>' +
          '<circle cx="0" cy="12" r="5" class="bobfig__head"/>' +
          '<rect class="hero__trunks" x="-3.6" y="38.5" width="7.2" height="5" rx="1.2"/>' +
          '<path class="hero__shield" d="M-4.6,21.5 L4.6,21.5 L4.6,27 L0,33 L-4.6,27z"/><text class="hero__s" x="0" y="28.6" text-anchor="middle">A</text>' +
          '<path data-armb d="M-2,22 L-9,29 L-15,22" class="bobfig__arm"/>' +        // the other arm, holding the screen
          '<g data-scr><rect class="pull__grip" x="-18.2" y="12" width="6.4" height="20" rx="3.2"/></g>' +
        '</g></g></svg>';
    layers.appendChild(ropeHost.firstChild);
    rig.innerHTML =
      '<div class="bench__ctl">' +
        '<div class="bench__btns"><button type="button" class="bctl" data-prev aria-label="Previous step">&larr; Prev</button>' +
        '<button type="button" class="bctl bctl--main" data-play></button>' +
        '<button type="button" class="bctl" data-next aria-label="Next step">Next &rarr;</button></div></div>';
    const svg = $(".bench__rope", layers);
    const trackP = $("[data-track]", svg), beam = $("[data-beam]", svg), rope = $("[data-rope]", svg), pivot = $("[data-pivot]", svg);
    const bob = $("[data-bob]", svg), man = $("[data-man]", svg), scr = $("[data-scr]", svg), armB = $("[data-armb]", svg);
    const legA = $("[data-lega]", svg), legB = $("[data-legb]", svg), cape = $("[data-cape]", svg);
    const playBtn = $("[data-play]", rig), prevBtn = $("[data-prev]", rig), nextBtn = $("[data-next]", rig);
    playBtn.style.display = "none";                       // the swing plays once; after that the visitor steps through with Next
    if (reduceMotion) { svg.style.display = "none"; edge.style.display = "none"; curtain.style.display = "none"; playBtn.hidden = true; rig.classList.add("is-still"); }

    const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const ICON_ME = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-4 3.2-6.4 7-6.4s7 2.4 7 6.4"/></svg>';
    const ICON_AI = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.4L19 10l-5.1 1.6L12 17l-1.9-5.4L5 10l5.1-1.6zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>';
    const html = (n) =>
      `<div class="slide" style="--acc:${ACCENT[n % ACCENT.length]}">` +
        `<span class="slide__ghost" aria-hidden="true">${n + 1}</span>` +
        `<header class="slide__head"><span class="slide__num">${String(n + 1).padStart(2, "0")}</span>` +
          `<div><p class="bench__kicker">Step ${n + 1} of ${N}</p><h3 class="slide__name">${esc(names[n])}</h3></div></header>` +
        `<p class="bench__lead">${esc(METHOD_ANSWERS[q][n])}</p>` +
        `<div class="bench__lanes">` +
          `<div class="bench__lane bench__lane--me"><span class="lane__tag">${ICON_ME}I do</span><p>${METHOD_ROLES[n].own}</p></div>` +
          `<div class="bench__lane bench__lane--ai"><span class="lane__tag">${ICON_AI}AI does</span><p>${METHOD_ROLES[n].ai}</p></div>` +
        `</div>` +
        `<p class="bench__gate"><span class="gate__tick" aria-hidden="true">&#10003;</span><span><b>Before I move on</b>${METHOD_ROLES[n].gate}</span></p>` +
        `<figure class="slide__code"><div class="slide__bar"><i></i><i></i><i></i><span>What this step leaves behind (illustrative)</span></div><pre>${esc(METHOD_ARTIFACTS[q][n])}</pre></figure>` +
      `</div>`;
    const setContent = () => { over.innerHTML = html(k); under.innerHTML = ""; };

    const setRail = (n) => {
      railAt = n;
      steps.forEach((s, i) => {
        s.classList.toggle("is-active", i === n);
        s.classList.toggle("is-done", i < n);
        $(".step__btn", s).setAttribute("aria-pressed", String(i === n));
      });
      const acc = ACCENT[n % ACCENT.length];
      rig.style.setProperty("--acc", acc);
    };
    const setPlayLabel = () => {
      playBtn.innerHTML = playing ? '<span class="bctl__ico" aria-hidden="true">&#10074;&#10074;</span>Pause' : '<span class="bctl__ico" aria-hidden="true">&#9654;</span>Play';
      playBtn.setAttribute("aria-label", playing ? "Pause the animation" : "Play the animation");
    };

    // geometry: the rope hangs from the top-middle of the slide. The man swings wide across the slide holding the screen
    // that opens and closes it, so the screen leads the wipe: it is on the right going right, on the left going left.
    const SCALE = 1.8;                       // size of the man
    const G = { W: 0, H: 0, ox: 0, oy: 8, len: 380, xr: 0, amp: 1.12, sMin: 0, sMax: 1 };
    let flipS = -1, fPrev = 0, ropeLen = 0, dropping = false, closedHold = true, leaving = null, openHold = false;
    const bobAt = (f, len) => {
      const a = (f - 0.5) * 2 * G.amp;
      const x = G.xr * Math.sin(a) / Math.sin(G.amp);
      const dy = len * Math.cos(a);
      return { x: G.ox + x, y: G.oy + dy, deg: -Math.atan2(x, dy) * 180 / Math.PI };
    };
    // world x of the middle of the screen for a body at f, rotated by deg, facing s (-1: screen on the right)
    const screenX = (bx, deg, s) => {
      const th = deg * Math.PI / 180;
      return bx + (-15 * SCALE * s) * Math.cos(th) - (22 * SCALE) * Math.sin(th);
    };
    function layout() {
      const lr = layers.getBoundingClientRect();
      G.W = lr.width; G.H = lr.height; G.ox = G.W / 2;
      G.len = Math.max(150, Math.min(G.H * 0.74, 430));
      G.xr = Math.max(60, G.W / 2 - 26);
      svg.setAttribute("viewBox", `0 0 ${G.W.toFixed(1)} ${G.H.toFixed(1)}`);
      svg.setAttribute("width", G.W.toFixed(1));
      svg.setAttribute("height", G.H.toFixed(1));
      beam.setAttribute("x", (G.ox - 34).toFixed(1)); beam.setAttribute("y", -6); beam.setAttribute("width", 68);
      pivot.setAttribute("cx", G.ox.toFixed(1)); pivot.setAttribute("cy", G.oy);
      trackP.setAttribute("d", "");
      const l = bobAt(0, G.len), r = bobAt(1, G.len);
      G.sMin = screenX(l.x, l.deg, 1); G.sMax = screenX(r.x, r.deg, -1);
      if (!ropeLen) ropeLen = G.len;
    }

    // f: 0 far left, 1 far right (where the body is). The slide is open to the left of the screen.
    function draw(f, dtMs, shown) {
      const len = shown == null ? G.len : shown;
      fNow = f;
      const dt = Math.max(1, dtMs || 16) / 1000;
      // turn to face the way he is going: the screen always leads
      const fd = f - fPrev; fPrev = f;
      if (Math.abs(fd) > 0.00025) flipS += (((fd > 0) ? -1 : 1) - flipS) * Math.min(1, dt / 0.22);
      const p = bobAt(f, len);
      rope.setAttribute("x1", G.ox.toFixed(1)); rope.setAttribute("y1", G.oy);
      rope.setAttribute("x2", p.x.toFixed(1)); rope.setAttribute("y2", p.y.toFixed(1));
      // body lags the rope (he hangs by one hand), the screen sways a little more, and the legs kick
      angVel += (((p.deg - angPrev) / dt) - angVel) * Math.min(1, dt / 0.12);
      angPrev = p.deg;
      const target = Math.max(-16, Math.min(16, angVel * 0.9));
      lag += (target - lag) * (1 - Math.exp(-dt / 0.28));
      const now = performance.now();
      const rot = p.deg + lag;
      bob.setAttribute("transform", `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${rot.toFixed(2)})`);
      man.setAttribute("transform", `scale(${(SCALE * flipS).toFixed(3)},${SCALE})`);
      const amount = Math.min(1, Math.abs(angVel) / 6);
      const kick = Math.sin(now / 420) * (1 + amount * 3.5);
      const tx = 7 + amount * 15 + Math.sin(now / 260) * (1.5 + amount * 2.5) + lag * 0.3 * flipS;
      const ty = 52 - amount * 8;
      cape.setAttribute("d", `M-3,19 C-2,29 ${(tx - 7).toFixed(1)},${(ty - 12).toFixed(1)} ${(tx - 3).toFixed(1)},${ty.toFixed(1)} L${(tx + 7).toFixed(1)},${(ty - 3).toFixed(1)} C${(tx + 4).toFixed(1)},${(ty - 16).toFixed(1)} 5,29 3,19z`);
      legA.setAttribute("x2", (-3 - lag * 0.35 * flipS + kick).toFixed(2));
      legB.setAttribute("x2", (3 - lag * 0.35 * flipS - kick * 0.8).toFixed(2));
      scr.setAttribute("transform", `rotate(${(-lag * 0.5 * flipS + Math.sin(now / 760) * 3).toFixed(2)} -15 22)`);
      // the wipe sits at the screen
      let fe = (screenX(p.x, rot, flipS) - G.sMin) / Math.max(1, G.sMax - G.sMin);
      fe = Math.max(0, Math.min(1, fe));
      if (closedHold) fe = 0;
      if (openHold) fe = 1;
      const edgePx = fe * Math.max(0, G.W - STACK);                // where the curtain's leading edge is
      edge.style.left = edgePx.toFixed(1) + "px";
      edge.style.opacity = reduceMotion ? 0 : 0.9;
      curtain.style.width = Math.max(STACK, G.W - edgePx).toFixed(1) + "px";
      over.style.clipPath = reduceMotion ? "none" : `inset(0 ${Math.max(0, G.W - edgePx).toFixed(1)}px 0 0)`;
    }

    // Timing: opening reads at the normal pace (a quick start from fully closed, when there is nothing to read);
    // closing keeps the same pace until the slide is half shut, then goes fast, since there is nothing left to read.
    const OPEN_FAST = 900, OPEN_FROM = 0.37, CLOSE_FAST = 1200;
    const swingLen = (d) => (d > 0 ? OPEN_FAST + (1 - OPEN_FROM) * SWING_MS : 0.5 * SWING_MS + CLOSE_FAST);
    const cosP = (raw) => (1 - Math.cos(Math.PI * raw)) / 2;
    function swingF(d, t) {
      if (d > 0) {
        if (t >= OPEN_FAST) return cosP(OPEN_FROM + (t - OPEN_FAST) / SWING_MS);
        const u = t / OPEN_FAST, f1 = cosP(OPEN_FROM);
        const m1 = (Math.PI / 2) * Math.sin(Math.PI * OPEN_FROM) / SWING_MS * OPEN_FAST;   // match the pace we hand over to
        return f1 * (-2 * u * u * u + 3 * u * u) + m1 * (u * u * u - u * u);
      }
      const slow = 0.5 * SWING_MS;
      if (t <= slow) return 1 - cosP(t / SWING_MS);
      const u = Math.min(1, (t - slow) / CLOSE_FAST);
      const m0 = -(Math.PI / 2) / SWING_MS * CLOSE_FAST;                                   // carry on at the same pace, then speed up
      return 0.5 * (2 * u * u * u - 3 * u * u + 1) + m0 * (u * u * u - 2 * u * u + u);
    }

    function swingDone() {
      if (dir < 0) { k = (k + 1) % N; setContent(); setRail(k); }   // closed: bring in the next point
      dir = -dir;
      elapsed = 0;
      layout();
    }

    // eased glide through a list of {to, dur, then} legs (used for manual changes and for pausing)
    function glide(segs) { glideState = { segs, i: 0, from: fNow, t: 0 }; run(); }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (!last) { last = now; return; }
      const dt = Math.max(0, Math.min(100, now - last));
      last = now;
      if (dropping) {   // the rope slides down from the top with the man on it, then he swings out to the left
        dropping.t += dt;
        const u = Math.min(1, dropping.t / 1500), c = 1.70158;
        const e = 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);   // ease-out with a small bounce
        draw(0.5, dt, Math.max(2, G.len * e));
        if (u >= 1) { dropping = null; glide([{ to: 0, dur: 1300, then: () => { closedHold = false; } }]); }
        return;
      }
      if (leaving) {    // the first point is open: he climbs the rope out of sight and leaves the rest to the visitor
        leaving.t += dt;
        const u = Math.min(1, leaving.t / 1300), e = u * u * (3 - 2 * u);
        draw(1, dt, Math.max(2, G.len * (1 - e)));
        if (u >= 1) { leaving = null; svg.style.opacity = "0"; nudge(true); }
        return;
      }
      if (glideState) {
        const g = glideState, seg = g.segs[g.i];
        g.t += dt;
        const u = Math.min(1, g.t / seg.dur), e = u * u * (3 - 2 * u);
        draw(g.from + (seg.to - g.from) * e, dt);
        if (u >= 1) {
          if (seg.then) seg.then();
          g.i++; g.from = seg.to; g.t = 0;
          if (g.i >= g.segs.length) glideState = null;
        }
        return;
      }
      if (!playing) { draw(fNow, dt); return; }
      elapsed += dt;
      if (elapsed >= swingLen(dir)) {
        if (dir > 0) { playing = false; setPlayLabel(); openHold = true; leaving = { t: 0 }; draw(1, dt); return; }   // one swing only
        swingDone();
      }
      draw(swingF(dir, elapsed), dt);
    }
    const run = () => { if (!raf && !reduceMotion) { last = 0; raf = requestAnimationFrame(frame); } };
    const halt = () => { cancelAnimationFrame(raf); raf = 0; };

    // choose a step by hand: close what is open, swap, then open the chosen step in full
    function nudge(on) {
      nextBtn.classList.toggle("is-nudge", !!on);
      if (on) { $(".bench__ctl", rig).classList.add("has-nudge"); } else { $(".bench__ctl", rig).classList.remove("has-nudge"); }
    }
    function jump(i) {
      nudge(false);
      openHold = false;
      setRail(i);
      if (reduceMotion) { k = i; setContent(); layout(); nudge(true); return; }
      const segs = [];
      if (fNow > 0.02) segs.push({ to: 0, dur: 650 });
      segs.push({ to: 0, dur: 1, then: () => { k = i; setContent(); layout(); } });
      if (playing) segs.push({ to: 0, dur: 1, then: () => { dir = 1; elapsed = 0; } });
      else segs.push({ to: 1, dur: 1100, then: () => { dir = -1; elapsed = 0; openHold = true; nudge(true); } });
      glide(segs);
    }

    playBtn.addEventListener("click", () => {
      playing = !playing;
      setPlayLabel();
      if (!playing) { // pausing leaves the current step fully open, so it can be read
        if (fNow < 0.98 || glideState) glide([{ to: 1, dur: 900, then: () => { dir = -1; elapsed = 0; } }]);
        else { dir = -1; elapsed = 0; }
      } else run();
    });
    prevBtn.addEventListener("click", () => jump((k - 1 + N) % N));
    nextBtn.addEventListener("click", () => jump((k + 1) % N));

    buttons.forEach((button) => button.addEventListener("click", () => {
      q = Number(button.dataset.q);
      buttons.forEach((b) => {
        const on = b === button;
        b.classList.toggle("is-selected", on);
        b.setAttribute("aria-pressed", String(on));
      });
      texts.forEach((p, n) => { p.textContent = METHOD_ANSWERS[q][n]; });
      jump(k);
    }));

    setContent();
    setRail(0);
    setPlayLabel();
    layout();
    closedHold = !reduceMotion;
    draw(0.5, 16, reduceMotion ? G.len : 2);
    addEventListener("resize", () => { layout(); if (!dropping) draw(fNow, 16); }, { passive: true });
    if ("ResizeObserver" in window) new ResizeObserver(() => { layout(); }).observe(stage);

    // The guide arrives first: he walks in from the left along the top of the slide, turns, then jumps onto the rope
    function walkIn(done) {
      const wm = makeMan({ suit: false }), el = wm.svg;
      el.setAttribute("width", "120"); el.setAttribute("height", "108");
      el.setAttribute("class", "bench__walker");
      stage.appendChild(el);
      bob.style.opacity = "0";
      const sr = stage.getBoundingClientRect(), lr = layers.getBoundingClientRect();
      const feetY = lr.top - sr.top, x0 = -70, x1 = G.ox;
      const WALK = 2300, TURN = 500, HOP = 480;
      let t0 = 0;
      const place = (x, y, flipped) => { el.style.left = (x - 60) + "px"; el.style.top = (feetY - 96 + y) + "px"; el.style.transform = flipped ? "scaleX(-1)" : "none"; };
      const step = (now) => {
        if (!t0) t0 = now;
        const t = now - t0;
        if (t < WALK) {
          const u = t / WALK, e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          wm.pose(t / 140, 0, 0, 0, 0, {});
          place(x0 + (x1 - x0) * Math.min(1, u * 1.04 > 1 ? 1 : (0.15 * u + 0.85 * e)), 0, true);
        } else if (t < WALK + TURN) {
          const u = (t - WALK) / TURN;
          wm.pose(0, u, u, 0, t / 90, {});
          place(x1, 0, u < 0.5);
        } else if (t < WALK + TURN + HOP) {
          const u = (t - WALK - TURN) / HOP;
          wm.pose(0, 1, 1, 10 * Math.sin(Math.PI * u), 0, {});
          place(x1, -Math.sin(Math.PI * u) * 34 - u * 12, false);
        } else {
          el.remove();
          bob.style.opacity = "";
          done();
          return;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    // swing only while the section is on screen
    if ("IntersectionObserver" in window && !reduceMotion) {
      new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) {
          layout();
          if (!introDone) { introDone = true; walkIn(() => { dropping = { t: 0 }; run(); }); }
          else run();
        } else halt();
      }), { threshold: 0.3 }).observe(stage);
    } else { introDone = true; dropping = { t: 0 }; run(); }

    // the AI split and the shipping chain light up as they scroll into view
    const note = $("[data-ai-note]", root);
    if (note && !reduceMotion && "IntersectionObserver" in window) {
      note.classList.add("will-reveal");
      new IntersectionObserver((es, o) => es.forEach((e) => {
        if (e.isIntersecting) { note.classList.add("is-in"); o.disconnect(); }
      }), { threshold: 0.25 }).observe(note);
    }

    // habits: one row of six, each card rises in turn
    const habits = $(".habits", root);
    if (habits) {
      $$("li", habits).forEach((li, i) => li.style.setProperty("--i", i));
      if (!reduceMotion && "IntersectionObserver" in window) {
        habits.classList.add("will-reveal");
        new IntersectionObserver((es, o) => es.forEach((e) => {
          if (e.isIntersecting) { habits.classList.add("is-in"); o.disconnect(); }
        }), { threshold: 0.3 }).observe(habits);
      }
    }
  }

  // Projects: assumption cards swap to the evidence on tap

  function initFlips() {
    $$("[data-flip]").forEach((card) => card.addEventListener("click", () => {
      card.setAttribute("aria-expanded", String(card.getAttribute("aria-expanded") !== "true"));
    }));
  }

  // Projects: the CaneIQ panel switches between its four views

  function initViews() {
    $$("[data-views]").forEach((root) => {
      const tabs = $$("[role=tab]", root);
      const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
      const select = (i, focus = false) => {
        tabs.forEach((t, k) => {
          t.setAttribute("aria-selected", String(k === i));
          t.tabIndex = k === i ? 0 : -1;
        });
        panels.forEach((p, k) => { p.hidden = k !== i; });
        if (focus) tabs[i].focus();
      };
      tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => select(i));
        tab.addEventListener("keydown", (e) => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!step) return;
          e.preventDefault();
          select((i + step + tabs.length) % tabs.length, true);
        });
      });
      select(0);
    });
  }

  // Hero: the portrait tilts toward the pointer. Mouse and pen follow on hover; touch follows a drag.

  function initTilt() {
    const card = $("[data-tilt]");
    if (!card || reduceMotion) return;
    const area = card.closest(".hero__intro") || card;
    const MAX_X = 14, MAX_Y = 20;
    let frame = 0;

    const tilt = (e) => {
      if (e.pointerType === "touch" && e.buttons === 0) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 1.5)));
        const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 0.9)));
        card.style.setProperty("--ry", `${(dx * MAX_Y).toFixed(2)}deg`);
        card.style.setProperty("--rx", `${(-dy * MAX_X).toFixed(2)}deg`);
        card.style.setProperty("--gx", `${50 + dx * 40}%`);
        card.style.setProperty("--gy", `${40 + dy * 40}%`);
        card.classList.add("is-tilting");
      });
    };

    const reset = () => {
      cancelAnimationFrame(frame);
      card.classList.remove("is-tilting");
      ["--rx", "--ry"].forEach((p) => card.style.setProperty(p, "0deg"));
    };

    area.addEventListener("pointermove", tilt);
    area.addEventListener("pointerleave", reset);
    area.addEventListener("pointerup", (e) => { if (e.pointerType === "touch") reset(); });
  }

  // KPI cards: a soft glow follows the pointer and the card leans slightly toward it (motion-primitives style).

  function initSpotlight() {
    const cards = $$(".hero__who .traits li");
    if (!cards.length || reduceMotion) return;
    cards.forEach((card) => {
      let frame = 0;
      card.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const x = e.clientX - r.left, y = e.clientY - r.top;
          card.style.setProperty("--sx", `${x}px`);
          card.style.setProperty("--sy", `${y}px`);
          card.style.setProperty("--tx", `${(((y / r.height) - 0.5) * -6).toFixed(2)}deg`);
          card.style.setProperty("--ty", `${(((x / r.width) - 0.5) * 6).toFixed(2)}deg`);
          card.classList.add("is-lit");
        });
      });
      card.addEventListener("pointerleave", () => {
        cancelAnimationFrame(frame);
        card.classList.remove("is-lit");
        card.style.setProperty("--tx", "0deg");
        card.style.setProperty("--ty", "0deg");
      });
    });
  }

  // Hero: click the photo to swap between the professional and graduation portraits

  function initPortraitSwap() {
    const card = $("[data-tilt]");
    const btn = card && $("[data-swap]", card);
    if (!btn) return;
    btn.addEventListener("click", () => {
      const toGrad = card.dataset.front === "pro";
      card.dataset.front = toGrad ? "grad" : "pro";
      btn.setAttribute("aria-pressed", String(toGrad));
      btn.setAttribute("aria-label", toGrad ? "Swap photo: show the professional portrait" : "Swap photo: show the graduation portrait");
      const hint = $(".portrait__hint", card);
      if (hint) hint.hidden = true;
    });
  }

  // What I do: pick a capability to read it, with arrow keys too

  function initPillars() {
    const root = $("[data-pillars]");
    if (!root) return;
    const tabs = $$("[role=tab]", root);
    const panels = $$("[role=tabpanel]", root);
    const select = (i, focus = false) => {
      tabs.forEach((t, k) => {
        t.setAttribute("aria-selected", String(k === i));
        t.tabIndex = k === i ? 0 : -1;
      });
      panels.forEach((p, k) => { p.hidden = k !== i; });
      if (focus) tabs[i].focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i));
      tab.addEventListener("keydown", (e) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        select((i + step + tabs.length) % tabs.length, true);
      });
    });
    select(0);
  }

  // What I do, "One metric, one month": five small demos on invented data (Markets 1 to 6, Competitors A to D)

  function initFlow() {
    const root = $("[data-flow]");
    if (!root) return;
    const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
    const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
    const median = (a) => { const s = [...a].sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
    const seg = (label, opts, on) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([k, t]) => `<button type="button" class="seg__btn" data-k="${k}" aria-pressed="${k === on}">${t}</button>`).join("")}</div>`;
    const demo = (name, build) => { const box = $(`[data-demo=${name}]`, root); if (box) build(box); };

    // 1. Track the stores: counts should fall only where they should, so a break points at one hop
    demo("track", (box) => {
      const stages = [["Collected", 1000], ["Ingested", 940], ["Deduplicated", 850], ["Matched", 700], ["In reporting", 700]];
      const usual = [1, 0.94, 0.904, 0.82, 1];
      let broken = false;
      const draw = () => {
        const n = stages.map(([, v], i) => (broken && i >= 3 ? Math.round(v * 0.74) : v));
        const bad = n.map((v, i) => i > 0 && Math.abs(v / n[i - 1] - usual[i]) > 0.04);
        const first = bad.indexOf(true);
        box.innerHTML = `<div class="fz-bar">${seg("Scenario", [["ok", "Normal month"], ["break", "Simulate a break"]], broken ? "break" : "ok")}</div>` +
          stages.map(([name], i) => `<div class="fz-row${bad[i] ? " is-bad" : ""}"><span class="fz-lab">${name}</span><span class="fz-track"><i style="width:${n[i] / 10}%"></i></span><span class="fz-num">${n[i]}</span>` +
            `<span class="fz-chk">${i === 0 ? "" : bad[i] ? `Expected about ${Math.round(usual[i] * 100)}% of the stage before, got ${Math.round(100 * n[i] / n[i - 1])}%` : `${Math.round(100 * n[i] / n[i - 1])}% of the stage before, as usual`}</span></div>`).join("") +
          `<p class="fz-verdict${first < 0 ? " is-ok" : ""}">${first < 0 ? "Every hop is inside its usual range. Counts fall only where they should." : `Break localised to <b>${stages[first - 1][0]} to ${stages[first][0]}</b>. Nothing upstream needs checking.`}</p>`;
      };
      box.addEventListener("click", (e) => { const b = e.target.closest(".seg__btn"); if (!b) return; broken = b.dataset.k === "break"; draw(); });
      draw();
    });

    // 2. Validate: the same rule is right for a steady series and wrong for a growing one
    demo("validate", (box) => {
      const S = {
        steady: { hist: [100, 103, 98, 101, 99, 102, 100, 97, 103, 101, 99], latest: { ok: 101, broken: 82 }, route: "Steady series: z-score" },
        growing: { hist: [100, 106, 111, 118, 122, 129, 135, 140, 148, 153, 161], latest: { ok: 170, broken: 139 }, route: "Growing series: % change and MAD" },
      };
      let kind = "growing", month = "broken";
      const draw = () => {
        const { hist, latest, route } = S[kind], last = hist[hist.length - 1], v = latest[month], all = [...hist, v];
        const z = (v - mean(hist)) / sd(hist), pc = (100 * (v - last)) / last;
        const d = hist.slice(1).map((x, i) => x - hist[i]), md = median(d), mad = median(d.map((x) => Math.abs(x - md))) || 1;
        const rz = (0.6745 * (v - last - md)) / mad;
        const rules = [["z", "Z-score", Math.abs(z) > 2, `${z.toFixed(1)} standard deviations from the mean`], ["pc", "% change", Math.abs(pc) > 10, `${pc >= 0 ? "+" : ""}${pc.toFixed(1)}% on last month`], ["mad", "MAD on changes", Math.abs(rz) > 3.5, `${rz.toFixed(1)} robust scores from the typical change`]];
        const routed = kind === "steady" ? ["z"] : ["pc", "mad"], flagged = rules.filter((r) => routed.includes(r[0]) && r[2]);
        const truth = month === "broken", zOnly = rules[0][2];
        const lo = Math.min(...all) - 6, hi = Math.max(...all) + 6, X = (i) => 14 + i * (332 / (all.length - 1)), Y = (x) => 138 - ((x - lo) / (hi - lo)) * 124;
        const line = all.slice(0, -1).map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(x).toFixed(1)}`).join("");
        const li = all.length - 1;
        box.innerHTML = `<div class="fz-bar">${seg("Series", [["steady", "Steady metric"], ["growing", "Growing metric"]], kind)}${seg("Latest month", [["ok", "Normal"], ["broken", "Broken"]], month)}</div>` +
          `<svg class="fz-chart" viewBox="0 0 360 150" role="img" aria-label="Twelve monthly values; the last one is ${truth ? "far from the pattern" : "in line with the pattern"}"><path d="${line}" class="fz-line"/>` +
          `<path d="M${X(li - 1).toFixed(1)},${Y(last).toFixed(1)}L${X(li).toFixed(1)},${Y(v).toFixed(1)}" class="fz-line fz-line--last${flagged.length ? " is-bad" : ""}"/><circle cx="${X(li).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="5" class="fz-dot${flagged.length ? " is-bad" : ""}"/></svg>` +
          `<p class="fz-route">Classified by the stationarity test, then routed: <b>${route}</b></p>` +
          `<ul class="fz-rules">${rules.map(([k, name, hit, why]) => `<li class="${routed.includes(k) ? "is-routed" : ""}${hit ? " is-hit" : ""}"><b>${name}</b><span>${hit ? "Flags" : "Passes"}: ${why}</span></li>`).join("")}</ul>` +
          `<p class="fz-verdict${flagged.length ? "" : " is-ok"}">${flagged.length ? `Flagged: ${flagged[0][3]}.` : "No flag: the latest month is in line with the pattern."}</p>` +
          `<p class="fz-aside${zOnly !== truth ? " is-wrong" : ""}">Z-score alone would have ${zOnly ? "flagged" : "passed"} this month${zOnly !== truth ? ", which is wrong" : ", which is right here"}.</p>`;
      };
      box.addEventListener("click", (e) => {
        const b = e.target.closest(".seg__btn"); if (!b) return;
        const g = b.parentElement.getAttribute("aria-label");
        if (g === "Series") kind = b.dataset.k; else month = b.dataset.k;
        draw();
      });
      draw();
    });

    // 3. Alert: compare this month with a rolling baseline, and never send the same alert twice
    demo("alert", (box) => {
      const base = [38, 44, 41, 52, 47, 43], thr = Math.round(mean(base) + sd(base));
      let n = 78, sent = false;
      const draw = () => {
        const fire = n > thr && !sent;
        const rows = base.map((x, i) => `<tr><td>Month −${6 - i}</td><td>${x}</td></tr>`).join("") + `<tr class="is-now"><td>This month</td><td>${n}</td></tr>`;
        box.innerHTML = `<label class="fz-slide">Stores with a review drop this month <output>${n}</output><input type="range" min="0" max="140" value="${n}" aria-label="Stores with a review drop this month"></label>` +
          `<label class="fz-check"><input type="checkbox"${sent ? " checked" : ""}> Already alerted for this market this month</label>` +
          `<div class="fz-msg${fire ? " is-live" : ""}">${fire ?
            `<p class="fz-msg__title"><i></i>Review count discrepancy detected</p><p>Market 3 · Competitor B</p><p>Current: <b>${n} stores</b> · Threshold: <b>${thr} stores</b> · Above threshold by <b>${Math.round((100 * (n - thr)) / thr)}%</b></p><table>${rows}</table><p class="fz-msg__link">Root-cause view ›</p>` :
            `<p class="fz-msg__title is-quiet">${sent && n > thr ? "Suppressed: this alert was already sent" : "No alert: inside the normal range"}</p><p>The threshold is the six-month average plus one standard deviation, here <b>${thr} stores</b>.</p>`}</div>`;
      };
      box.addEventListener("input", (e) => { if (e.target.type === "range") { n = +e.target.value; draw(); const r = $("input[type=range]", box); if (r) r.focus(); } });
      box.addEventListener("change", (e) => { if (e.target.type === "checkbox") { sent = e.target.checked; draw(); } });
      draw();
    });

    // 4. Diagnose: a fixed path from "this moved" to a store list or a handoff
    demo("diagnose", (box) => {
      const tree = [
        ["Shared-store orders", [["Shared store count changed", "Store list of the stores gained or lost, with their orders. Ranked by geography, segment, vertical and brand."], ["Orders per shared store changed", "The same stores with month-on-month orders each, so the movement can be ranked."], ["A shared store went inactive on our side", "Store list with orders, handed to our operations team."]]],
        ["Our own orders", [["Stores joined or left", "Store list with the orders they carried."], ["Orders per store changed", "Stores ranked by their change in orders."]]],
        ["Competitor-only orders", [["Stores joined or left", "Store list with the orders they carried, ranked by geography and segment."], ["Matching missed new stores", "Store list handed to the matching team."]]],
      ];
      let shift = -0.6, comp = -1, q = -1;
      const draw = () => {
        const go = Math.abs(shift) >= 0.1;
        let end = "";
        if (!go) end = "Stop. A move this small is noise, so no deep dive is needed.";
        else if (comp >= 0 && q >= 0) end = tree[comp][1][q][1];
        box.innerHTML = `<label class="fz-slide">Order coverage vs last month <output>${shift > 0 ? "+" : ""}${shift.toFixed(1)} pp</output><input type="range" min="-1" max="1" step="0.1" value="${shift}" aria-label="Metric change in percentage points"></label>` +
          `<p class="fz-step">${go ? "Moved by at least 0.1 pp. Which component caused it?" : "Under 0.1 pp: below the gate."}</p>` +
          (go ? `<div class="fz-opts">${tree.map(([t], i) => `<button type="button" class="fz-opt" data-c="${i}" aria-pressed="${i === comp}">${t}</button>`).join("")}</div>` : "") +
          (go && comp >= 0 ? `<p class="fz-step">What changed inside it?</p><div class="fz-opts">${tree[comp][1].map(([t], i) => `<button type="button" class="fz-opt" data-q="${i}" aria-pressed="${i === q}">${t}</button>`).join("")}</div>` : "") +
          (end ? `<p class="fz-end"><span>End result</span>${end}</p>` : "");
      };
      box.addEventListener("input", (e) => { if (e.target.type === "range") { shift = Math.round(+e.target.value * 10) / 10; comp = q = -1; draw(); const r = $("input[type=range]", box); if (r) r.focus(); } });
      box.addEventListener("click", (e) => {
        const b = e.target.closest(".fz-opt"); if (!b) return;
        if (b.dataset.c !== undefined) { comp = +b.dataset.c; q = -1; } else q = +b.dataset.q;
        draw();
      });
      draw();
    });

    // 5. Sign off: each market, competitor and metric moves from open to signed off, and the callout writes itself
    demo("signoff", (box) => {
      const states = ["Open", "In review", "Flagged", "Signed off"], metrics = ["Stores", "Orders", "Coverage"];
      const rows = [["Market 1", "Competitor A"], ["Market 1", "Competitor B"], ["Market 1", "Competitor C"], ["Market 2", "Competitor A"], ["Market 2", "Competitor B"], ["Market 2", "Competitor C"], ["Market 3", "Competitor A"], ["Market 3", "Competitor B"], ["Market 3", "Competitor C"]];
      const grid = [[3, 3, 3], [3, 2, 1], [3, 3, 3], [3, 3, 3], [3, 3, 3], [3, 3, 3], [1, 0, 0], [3, 3, 3], [3, 3, 2]];
      const note = { "1,1": "Orders fell in one ingestion batch. Checking whether it is an artefact.", "8,2": "Coverage dropped after a matching change. Confirmed, explained in the callout." };
      const name = (i) => `${rows[i][0]} · ${rows[i][1]}`;
      let last = "1,1";
      const draw = () => {
        const done = grid.flat().filter((s) => s === 3).length, total = grid.length * 3, flagged = grid.flatMap((r, i) => r.map((s, j) => (s === 2 ? `${name(i)} ${metrics[j].toLowerCase()}` : null))).filter(Boolean);
        box.innerHTML = `<table class="fz-grid"><thead><tr><th>Market</th><th>Competitor</th>${metrics.map((m) => `<th>${m}</th>`).join("")}</tr></thead><tbody>` +
          grid.map((r, i) => `<tr>${i % 3 === 0 ? `<th rowspan="3">${rows[i][0]}</th>` : ""}<th>${rows[i][1]}</th>${r.map((s, j) => `<td><button type="button" class="fz-st fz-st--${s}" data-r="${i}" data-c="${j}" aria-label="${name(i)} ${metrics[j]}: ${states[s]}. Click to change.">${states[s]}</button></td>`).join("")}</tr>`).join("") + `</tbody></table>` +
          `<p class="fz-prog"><span style="width:${(100 * done) / total}%"></span></p><p class="fz-step"><b>${done} of ${total}</b> signed off. Click a cell to move it along.</p>` +
          `<p class="fz-end"><span>Comment on ${last.split(",").map((x, k) => (k ? metrics[+x].toLowerCase() : name(+x))).join(" ")}</span>${note[last] || "No comment yet. Comments sit on the row they explain."}</p>` +
          `<p class="fz-end"><span>Draft callout</span>${flagged.length ? `${done} of ${total} checks are signed off. Still flagged: ${flagged.join(", ")}.` : "Every flagged item has been cleared. The month is ready to publish."}</p>`;
      };
      box.addEventListener("click", (e) => {
        const b = e.target.closest(".fz-st"); if (!b) return;
        const r = +b.dataset.r, c = +b.dataset.c; grid[r][c] = (grid[r][c] + 1) % 4; last = `${r},${c}`; draw();
        const nb = $(`.fz-st[data-r="${r}"][data-c="${c}"]`, box); if (nb) nb.focus();
      });
      draw();
    });

    // Steps: arrow keys move between them, like the capability tabs below
    const tabs = $$("[role=tab]", root), panels = $$("[role=tabpanel]", root);
    const select = (i, focus = false) => {
      tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach((p, k) => { p.hidden = k !== i; });
      if (focus) tabs[i].focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i));
      tab.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        select((i + step + tabs.length) % tabs.length, true);
      });
    });
    select(0);
  }

  // Off the clock: tiles link to the full photo; with script they open in a lightbox instead

  function initGallery() {
    const links = $$(".gallery__link");
    if (!links.length || typeof HTMLDialogElement === "undefined") return;

    const box = document.createElement("dialog");
    box.className = "lightbox";
    box.setAttribute("aria-label", "Photo viewer");
    box.innerHTML =
      '<div class="lightbox__stage">' +
      '<figure class="lightbox__figure"><img class="lightbox__img" alt=""><figcaption class="lightbox__cap"></figcaption></figure>' +
      '<button class="lightbox__btn lightbox__btn--close" type="button" aria-label="Close">\u00d7</button>' +
      '<button class="lightbox__btn lightbox__btn--prev" type="button" aria-label="Previous photo">\u2039</button>' +
      '<button class="lightbox__btn lightbox__btn--next" type="button" aria-label="Next photo">\u203a</button>' +
      "</div>";
    document.body.append(box);

    const img = $(".lightbox__img", box);
    const cap = $(".lightbox__cap", box);
    let current = 0;

    const show = (i) => {
      current = (i + links.length) % links.length;
      const link = links[current];
      const thumb = $("img", link);
      img.src = link.dataset.fullWebp || link.href;
      img.alt = thumb ? thumb.alt : "";
      cap.textContent = $(".gallery__cap", link).textContent;
    };

    links.forEach((link, i) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        show(i);
        box.showModal();
      });
    });

    $(".lightbox__btn--close", box).addEventListener("click", () => box.close());
    $(".lightbox__btn--prev", box).addEventListener("click", () => show(current - 1));
    $(".lightbox__btn--next", box).addEventListener("click", () => show(current + 1));
    box.addEventListener("click", (e) => {
      if (e.target === box || e.target.classList.contains("lightbox__stage")) box.close();
    });
    box.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") show(current - 1);
      if (e.key === "ArrowRight") show(current + 1);
    });
  }

  // Dashboard sample: the card is a plain link; with script it opens a chooser (dashboard in a new tab, or the repository).
  function initSamples() {
    $$("[data-sample]").forEach((card) => {
      const box = $(".sample__dialog", card), open = $("[data-sample-open]", card);
      if (!box || !open) return;
      // Opened straight from disk, the dashboard sits next to this folder; once published, the hosted address is used.
      const url = location.protocol === "file:" && card.dataset.dashboardLocal ? card.dataset.dashboardLocal : card.dataset.dashboardUrl;
      $("[data-sample-dashboard]", card).href = url;
      $("[data-sample-repo]", card).href = card.dataset.repoUrl;
      open.href = url;
      if (typeof HTMLDialogElement === "undefined") return;
      open.addEventListener("click", (e) => { e.preventDefault(); box.showModal(); });
      $("[data-sample-close]", box).addEventListener("click", () => box.close());
      box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
      box.addEventListener("close", () => open.focus());
      $$(".sample__opt", box).forEach((a) => a.addEventListener("click", () => box.close()));
    });
  }


  // Side menu: a glass drawer that slides in. Focus is trapped while open, Esc and the scrim close it,
  // a pill glides to the hovered or current link, and the current section is tracked as you scroll.
  function initSideMenu() {
    const menu = $("[data-menu]");
    const toggle = $("[data-menu-toggle]");
    const scrim = $("[data-menu-scrim]");
    if (!menu || !toggle || !scrim) return null;
    const closeBtn = $("[data-menu-close]", menu);
    const pill = $(".side-menu__pill", menu);
    const list = $(".side-menu__nav ul", menu);
    const links = $$("[data-menu-link]", menu);
    const navLinks = links.filter((a) => a.closest(".side-menu__nav"));
    const focusables = () => $$("a[href], button:not([disabled])", menu).filter((el) => el.offsetParent !== null);
    let isOpen = false;
    let restore = null;
    let current = navLinks[0];

    const movePill = (a) => {
      if (!a || !pill) return;
      const box = a.closest("li");
      pill.style.setProperty("--y", `${box.offsetTop}px`);
      pill.style.setProperty("--h", `${box.offsetHeight}px`);
      pill.classList.add("is-on");
    };

    const setCurrent = (a) => {
      current = a;
      navLinks.forEach((l) => (l === a ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current")));
      if (isOpen) movePill(a);
    };

    const open = (auto = false) => {
      if (isOpen) return;
      isOpen = true;
      restore = document.activeElement;
      scrim.hidden = false;
      menu.removeAttribute("inert");
      menu.setAttribute("aria-hidden", "false");
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Close menu");
      document.documentElement.classList.add("menu-open");
      // force a style flush so the closed position is committed first and the slide animates
      void menu.offsetWidth;
      menu.classList.add("is-open");
      scrim.classList.add("is-open");
      movePill(current);
      if (!auto) (closeBtn || menu).focus({ preventScroll: true });
    };

    const close = (returnFocus = true) => {
      if (!isOpen) return;
      isOpen = false;
      menu.classList.remove("is-open");
      scrim.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open menu");
      menu.setAttribute("aria-hidden", "true");
      menu.setAttribute("inert", "");
      document.documentElement.classList.remove("menu-open");
      const done = () => { if (!isOpen) scrim.hidden = true; };
      if (reduceMotion) done(); else setTimeout(done, 460);
      if (returnFocus && restore && restore.focus) restore.focus({ preventScroll: true });
      document.dispatchEvent(new CustomEvent("menu:closed"));
    };

    toggle.addEventListener("click", () => (isOpen ? close() : open()));

    // Mouse users: hovering the Menu button opens the panel (after a short intent delay); leaving the panel closes it.
    // Clicking anything inside, or having opened it by click/keyboard, keeps it open until closed the usual way.
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const root = document.documentElement;
      let intent = 0, leave = 0, byHover = false;
      toggle.addEventListener("pointerenter", (e) => {
        if (e.pointerType && e.pointerType !== "mouse") return;
        clearTimeout(intent);
        intent = setTimeout(() => {
          if (isOpen || root.classList.contains("intro") || root.classList.contains("tour-open")) return;
          byHover = true;
          open(true);
        }, 120);
      });
      toggle.addEventListener("pointerleave", () => clearTimeout(intent));
      menu.addEventListener("pointerenter", () => clearTimeout(leave));
      menu.addEventListener("pointerleave", () => {
        if (!byHover || !isOpen) return;
        clearTimeout(leave);
        leave = setTimeout(() => { if (isOpen && byHover) close(false); }, 300);
      });
      menu.addEventListener("click", () => { byHover = false; clearTimeout(leave); }, true);
      toggle.addEventListener("click", () => { byHover = false; });
      document.addEventListener("menu:closed", () => { byHover = false; clearTimeout(leave); });
    }
    closeBtn.addEventListener("click", () => close());
    scrim.addEventListener("click", () => close());
    // choosing a link closes the drawer; the browser then scrolls to the section
    links.forEach((a) => a.addEventListener("click", () => close(false)));

    document.addEventListener("keydown", (e) => {
      if (!isOpen) return;
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      const f = focusables();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // a pill that glides to whatever you point at, and back to the current section when you leave
    navLinks.forEach((a) => {
      a.addEventListener("pointerenter", () => movePill(a));
      a.addEventListener("focus", () => movePill(a));
    });
    list.addEventListener("pointerleave", () => movePill(current));
    list.addEventListener("focusout", (e) => { if (!list.contains(e.relatedTarget)) movePill(current); });
    addEventListener("resize", () => { if (isOpen) movePill(current); }, { passive: true });

    // track the current section while scrolling
    const owner = new Map();
    navLinks.forEach((a) => {
      const el = document.getElementById(a.getAttribute("href").slice(1));
      if (el) owner.set(el, a);
    });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => { if (entry.isIntersecting) setCurrent(owner.get(entry.target)); });
      }, { rootMargin: "-40% 0px -55% 0px" });
      owner.forEach((_, el) => io.observe(el));
    }
    setCurrent(current);
    return { open: () => open(true), close: () => close(false) };
  }

  // Poster intro (12s). Pieces and timings live in redesign.css (.poster.is-go);
  // this starts the clock, fires the water ripple, and lets visitors skip.
  function initPosterIntro() {
    const root = document.documentElement;
    const poster = $(".poster");
    if (!poster || !root.classList.contains("intro")) return;
    const word = $(".poster__word", poster);
    const skip = $(".poster__skip", poster);
    const img = $(".poster__me img", poster);
    const timers = [];
    let started = false;
    let ended = false;

    const finish = () => {
      if (ended) return;
      ended = true;
      timers.forEach(clearTimeout);
      poster.classList.remove("is-go");
      root.classList.remove("intro");
      if (word) word.classList.remove("is-ripple");
      if (skip) skip.hidden = true;
      window.dispatchEvent(new Event("intro:title")); // no-op if it already fired
      ["wheel", "touchmove", "keydown"].forEach((t) => removeEventListener(t, onUser));
    };
    const onUser = (e) => {
      if (e.type === "keydown" && !["Escape", " ", "ArrowDown", "PageDown", "End", "Enter"].includes(e.key)) return;
      finish();
    };
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));

    const start = () => {
      if (started) return;
      started = true;
      poster.classList.add("is-go");
      if (skip) { skip.hidden = false; skip.addEventListener("click", finish); }
      ["wheel", "touchmove", "keydown"].forEach((t) => addEventListener(t, onUser, { passive: true }));
      // water-ripple effect on the word from 3s (no literal drop): distortion for about a second
      at(3050, () => {
        if (!word) return;
        word.classList.add("is-ripple");
        $$("#px-ripple animate").forEach((a) => {
          if (a.beginElement) { try { a.beginElement(); } catch (e) { /* rings still play */ } }
        });
      });
      at(4300, () => word && word.classList.remove("is-ripple"));
      // phones have no camera: the page scrolls to each scene as it appears, then back to the top
      if (matchMedia("(max-width: 52rem)").matches) {
        const follow = (sel) => {
          const el = $(sel, poster);
          if (!el) return;
          scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.22), behavior: "smooth" });
        };
        at(5100, () => follow(".poster__hi"));
        at(7100, () => follow(".poster__badge"));
        at(9100, () => follow(".poster__skills"));
        at(10100, () => scrollTo({ top: 0, behavior: "smooth" }));
      }
      at(10000, () => window.dispatchEvent(new Event("intro:title"))); // tagline words start with the zoom-out
      at(12500, finish);
    };

    const ready = [document.fonts && document.fonts.ready, img && img.decode && img.decode().catch(() => {})];
    Promise.race([Promise.all(ready), new Promise((r) => setTimeout(r, 1500))]).then(start);
  }

  // "What I do" as a story: reveals play as each part scrolls into view (classes only added when motion is allowed)
  function initStory() {
    const sec = $("#what");
    if (!sec || reduceMotion || !("IntersectionObserver" in window)) return;
    const eyebrow = $(".eyebrow", sec);
    const title = $(".section__title", sec);
    const lede = $(".section__lede", sec);

    if (title) {
      const words = title.textContent.trim().split(/\s+/);
      title.innerHTML = words.map((w, i) => `<span class="st-w${i >= words.length - 3 ? " st-hl" : ""}" style="--i:${i}">${w}</span>`).join(" ");
      title.classList.add("st-title");
    }
    if (eyebrow) eyebrow.classList.add("st-fade", "st-eyebrow");
    if (lede) lede.classList.add("st-fade", "st-lede");

    const solvedHead = $(".what__solved .subsection__title", sec);
    const cards = $$(".rx-fixes--hero .rx-fix", sec);
    const grid = $(".rx-fixes--hero", sec);
    if (solvedHead) solvedHead.classList.add("st-fade");
    if (grid) grid.classList.add("st-thread");
    cards.forEach((el) => el.classList.add("st-card"));

    const flowHead = $(".flow > .subsection__title", sec);
    const flowLede = $(".flow__lede", sec);
    const tabs = $(".flow__tabs", sec);
    [flowHead, flowLede].forEach((el) => el && el.classList.add("st-fade"));
    if (flowLede) flowLede.style.setProperty("--st-d", "0.15s");
    if (tabs) {
      tabs.classList.add("st-tabs");
      $$(".flow__tab", tabs).forEach((t, i) => t.style.setProperty("--i", i));
    }

    // which element reveals which group
    const groups = new Map();
    if (title) groups.set(title, [title, eyebrow, lede]);
    if (solvedHead) groups.set(solvedHead, [solvedHead]);
    if (grid) groups.set(grid, [grid]);
    cards.forEach((el) => groups.set(el, [el]));
    if (flowHead) groups.set(flowHead, [flowHead]);
    if (flowLede) groups.set(flowLede, [flowLede]);
    if (tabs) groups.set(tabs, [tabs]);

    const io = new IntersectionObserver((entries, obs) => {
      let n = 0; // cards entering in the same frame are staggered; a lone card on a phone starts at once
      entries.filter((e) => e.isIntersecting).forEach((e) => {
        const el = e.target;
        if (el.classList.contains("st-card")) el.style.setProperty("--k", n++);
        (groups.get(el) || [el]).forEach((g) => g && g.classList.add("is-in"));
        obs.unobserve(el);
      });
    }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" });
    groups.forEach((_, el) => io.observe(el));
  }

  // "Take a tour": spotlight + step card that walks through the page, section by section
  function initTour() {
    const STEPS = [
      { sel: ".poster__stage", title: "Hi, I’m Adarsh", body: "Senior Data Analyst at Uber Eats, Bangalore. In about a minute I’ll show you what I do, how I think and where the proof is. Use the arrow keys or the buttons.", pad: 4 },
      { sel: ".poster__skills", title: "Five things I’m hired for", body: "Root-cause analysis, AI-assisted analytics, metric design, data quality and self-serve BI. Each one has evidence further down the page." },
      { sel: "#journey-title", title: "One question, six places", body: "My career as a route map. The tools changed; the question stayed the same." },
      { sel: "#what-title", title: "The method in one line", body: "Take a metric from the warehouse to a decision, and defend every number on the way." },
      { sel: "#what .rx-fixes--hero", title: "Five problems, five fixes", body: "Each card is a problem I solved: what broke, the fix, and the proof underneath." },
      { sel: "#validation-demo", title: "The same method as a dashboard", body: "A working sample on invented data: sign off a market, run the detector, follow an alert to its cause. Click it to open." },
      { sel: "#method-title", title: "How I solve a problem", body: "The approach I repeat on every analysis, step by step." },
      { sel: "#speaking-title", title: "Speaking, learning and projects", body: "Talks, certificates and recognition beyond the day job." },
      { sel: "#projects-title", title: "Independent projects", body: "Sample dashboards you can open and click through." },
      { sel: "#offclock-title", title: "Outside work", body: "A few things I do off the clock." },
      { sel: "#contact-title", title: "Let’s talk", body: "I’m open to Senior Analyst roles. Email me or grab my resume from here." }
    ];
    const root = document.documentElement;
    const steps = STEPS.filter((s) => $(s.sel));
    if (!steps.length) return;

    const fab = document.createElement("button");
    fab.className = "tour-fab";
    fab.type = "button";
    fab.setAttribute("data-tour-start", "");
    fab.setAttribute("aria-label", "Take a guided tour of this page");
    fab.innerHTML = '<span class="tour-fab__play" aria-hidden="true">&#9654;</span>Take a tour';
    document.body.appendChild(fab);

    const ui = document.createElement("div");
    ui.className = "tour";
    ui.hidden = true;
    ui.innerHTML = '<div class="tour__shield"></div><div class="tour__spot"></div>' +
      '<div class="tour__card" role="dialog" aria-modal="false" aria-labelledby="tour-title" tabindex="-1">' +
      '<p class="tour__count" aria-hidden="true"></p><h2 class="tour__title" id="tour-title"></h2>' +
      '<p class="tour__body" aria-live="polite"></p><div class="tour__dots" aria-hidden="true"></div>' +
      '<div class="tour__actions"><button class="tour__skip" type="button">Skip tour</button><span class="tour__spacer"></span>' +
      '<button class="tour__back" type="button">Back</button><button class="tour__next" type="button">Next</button></div></div>';
    document.body.appendChild(ui);

    const spot = $(".tour__spot", ui), card = $(".tour__card", ui);
    const count = $(".tour__count", ui), title = $(".tour__title", ui), body = $(".tour__body", ui);
    const dots = $(".tour__dots", ui), back = $(".tour__back", ui), next = $(".tour__next", ui), skip = $(".tour__skip", ui);
    dots.innerHTML = steps.map(() => "<i></i>").join("");
    const dotEls = $$("i", dots);

    let at = -1, opener = null, track = 0, raf = 0;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    const place = () => {
      const st = steps[at];
      const el = st && $(st.sel);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const pad = (st.pad == null ? 10 : st.pad);
      const vw = innerWidth, vh = innerHeight;
      const top = clamp(r.top - pad, 4, vh - 40), left = clamp(r.left - pad, 4, vw - 40);
      spot.style.top = top + "px";
      spot.style.left = left + "px";
      spot.style.width = Math.max(24, Math.min(r.width + pad * 2, vw - left - 4)) + "px";
      spot.style.height = Math.max(24, Math.min(r.height + pad * 2, vh - top - 4)) + "px";
      if (vw <= 640) return; // phones: the card is docked by CSS
      const cw = card.offsetWidth, ch = card.offsetHeight, gap = 16;
      const below = vh - (r.bottom + pad), above = r.top - pad;
      let ct, cl = r.left;
      if (below >= ch + gap + 8) ct = r.bottom + pad + gap;
      else if (above >= ch + gap + 8) ct = r.top - pad - gap - ch;
      else { ct = vh - ch - 24; cl = (vw - cw) / 2; }
      card.style.top = clamp(ct, 16, vh - ch - 16) + "px";
      card.style.left = clamp(cl, 16, vw - cw - 16) + "px";
    };

    const follow = (ms) => { // keep the spotlight on the target while the page scrolls
      cancelAnimationFrame(raf);
      const end = performance.now() + ms;
      const loop = (now) => { place(); if (now < end && at >= 0) raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    };

    const show = (i) => {
      at = clamp(i, 0, steps.length - 1);
      const st = steps[at];
      const el = $(st.sel);
      count.textContent = `Step ${at + 1} of ${steps.length}`;
      title.textContent = st.title;
      body.textContent = st.body;
      dotEls.forEach((d, k) => { d.className = k === at ? "is-on" : k < at ? "is-done" : ""; });
      back.disabled = at === 0;
      next.textContent = at === steps.length - 1 ? "Done" : "Next";
      const r = el.getBoundingClientRect();
      const want = r.height > innerHeight * 0.6 ? innerHeight * 0.08 : innerHeight * 0.2;
      scrollTo({ top: Math.max(0, scrollY + r.top - want), behavior: reduceMotion ? "auto" : "smooth" });
      place();
      follow(1300);
      setTimeout(place, 1350);
      next.focus({ preventScroll: true });
    };

    const open = () => {
      if (!ui.hidden || root.classList.contains("intro")) return;
      opener = document.activeElement;
      ui.hidden = false;
      root.classList.add("tour-open");
      show(0);
    };
    const end = () => {
      if (ui.hidden) return;
      ui.hidden = true;
      at = -1;
      cancelAnimationFrame(raf);
      root.classList.remove("tour-open");
      if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true });
    };

    next.addEventListener("click", () => (at >= steps.length - 1 ? end() : show(at + 1)));
    back.addEventListener("click", () => show(at - 1));
    skip.addEventListener("click", end);
    $$("[data-tour-start]").forEach((b) => b.addEventListener("click", () => setTimeout(open, b.closest("[data-menu]") ? 500 : 0)));
    document.addEventListener("keydown", (e) => {
      if (ui.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); end(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); next.click(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); if (!back.disabled) back.click(); }
    });
    addEventListener("resize", () => { if (!ui.hidden) place(); }, { passive: true });
    addEventListener("scroll", () => { if (!ui.hidden) { cancelAnimationFrame(track); track = requestAnimationFrame(place); } }, { passive: true });
  }

  // "What gets solved" cards: hover lifts, click enlarges one card and calms the rest
  function initFixCards() {
    const grid = $("#what .rx-fixes--hero");
    if (!grid) return;
    const cards = $$(".rx-fix", grid);
    const settle = (card) => card.classList.add("is-settled");
    const settleAll = () => cards.forEach(settle);
    cards.forEach((card) => {
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-pressed", "false");
    });
    // Hover effects switch on once the scroll-in reveal is done. Several safety nets so they can never get stuck off:
    // reduced motion / no reveal, the reveal's last transition ending (reported per side: border-top-color etc.),
    // a timer after the reveal starts, and the first time the pointer or keyboard reaches the cards.
    if (reduceMotion || !cards.some((c) => c.classList.contains("st-card"))) settleAll();
    else {
      cards.forEach((card) => {
        card.addEventListener("transitionend", (e) => {
          if (e.target === card && e.propertyName.indexOf("border") === 0) settle(card);
        });
        const watch = new MutationObserver(() => {
          if (card.classList.contains("is-in")) { watch.disconnect(); setTimeout(() => settle(card), 3000); }
        });
        watch.observe(card, { attributes: true, attributeFilter: ["class"] });
        if (card.classList.contains("is-in")) setTimeout(() => settle(card), 3000);
      });
      grid.addEventListener("pointerenter", settleAll);
      grid.addEventListener("focusin", settleAll);
    }
    const clear = () => {
      grid.classList.remove("has-active");
      cards.forEach((c) => { c.classList.remove("is-active"); c.setAttribute("aria-pressed", "false"); });
    };
    const toggle = (card) => {
      const was = card.classList.contains("is-active");
      clear();
      if (was) return;
      card.classList.add("is-active");
      card.setAttribute("aria-pressed", "true");
      grid.classList.add("has-active");
    };
    cards.forEach((card) => {
      card.addEventListener("click", (e) => { e.stopPropagation(); toggle(card); });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(card); }
      });
    });
    document.addEventListener("click", (e) => { if (!grid.contains(e.target)) clear(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") clear(); });
  }

  /* Off the clock: a stick figure follows the scroll along a trail and acts out each photo. */
  function initStory() {
    const gallery = $(".gallery");
    const bar = $("[data-trail]");
    const svg = bar && $("[data-trail-svg]", bar);
    if (!gallery || !svg) return;
    const countEl = $("[data-trail-count]", bar);
    const sceneEl = $("[data-trail-scene]", bar);
    const items = $$(".gallery__item", gallery);
    const N = items.length;
    const NS = "http://www.w3.org/2000/svg";
    const H = 190, GROUND = 146, PAD = 56;
    let W = 0;

    const make = (tag, attrs, parent) => {
      const e = document.createElementNS(NS, tag);
      Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
      if (parent) parent.appendChild(e);
      return e;
    };

    // ---- static layers ----
    const base = make("line", { class: "trail__base" }, svg);
    const done = make("line", { class: "trail__done" }, svg);
    const dots = items.map(() => make("circle", { class: "trail__dot", r: 5 }, svg));
    const labels = items.map((it) => {
      const t = make("text", { class: "trail__label", "text-anchor": "middle", y: GROUND + 28 }, svg);
      t.textContent = it.dataset.stop || "";
      return t;
    });
    const stage = make("g", { class: "trail__stage" }, svg);

    // ---- props: one group per scene, local origin = the figure's feet ----
    const propHTML = [
      // 0 Merlion: pillar, head, a spout of water
      `<rect x="22" y="-50" width="13" height="50" rx="5" fill="#e8eef7"/><circle cx="26" cy="-52" r="9" fill="#f4f7fb"/><path class="st-water" d="M20,-44 C8,-52 -4,-30 -8,-3" fill="none" stroke="#8fd3ff" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="3 6"/>`,
      // 1 whale shark in blue water
      `<rect x="-90" y="-48" width="180" height="48" fill="rgba(40,140,230,.22)"/><path d="M-90,-48 q9,-5 18,0 t18,0 t18,0 t18,0 t18,0 t18,0 t18,0 t18,0 t18,0 t18,0" fill="none" stroke="#8fd3ff" stroke-width="1.5" class="st-wave"/><g class="st-shark"><ellipse cx="-4" cy="-14" rx="46" ry="9" fill="#4a6a8a"/><path d="M-50,-14 l-14,-10 v20z" fill="#4a6a8a"/><circle cx="-14" cy="-16" r="1.4" fill="#e8f2ff"/><circle cx="-2" cy="-18" r="1.4" fill="#e8f2ff"/><circle cx="10" cy="-16" r="1.4" fill="#e8f2ff"/><circle cx="22" cy="-14" r="1.4" fill="#e8f2ff"/></g>`,
      // 2 ATV: spinning wheels, mud
      `<g class="st-wheel" style="transform-origin:-16px -9px"><circle cx="-16" cy="-9" r="9" fill="#1b2433" stroke="#9fb0d0" stroke-width="2"/><path d="M-25,-9h18M-16,-18v18" stroke="#9fb0d0" stroke-width="1.5"/></g><g class="st-wheel" style="transform-origin:18px -9px"><circle cx="18" cy="-9" r="9" fill="#1b2433" stroke="#9fb0d0" stroke-width="2"/><path d="M9,-9h18M18,-18v18" stroke="#9fb0d0" stroke-width="1.5"/></g><path d="M-18,-9 L-8,-20 H10 L18,-9 M10,-20 L16,-32" fill="none" stroke="#19e3c1" stroke-width="3" stroke-linecap="round"/><circle class="st-mud" cx="-30" cy="-8" r="2.4" fill="#8a6a45"/><circle class="st-mud st-mud--2" cx="-30" cy="-8" r="1.8" fill="#8a6a45"/><circle class="st-mud st-mud--3" cx="-30" cy="-8" r="2.8" fill="#8a6a45"/>`,
      // 3 bungee, upside down: rope and platform (drawn at the anchor)
      `<path d="M-18,-134 H18" stroke="#9fb0d0" stroke-width="3" stroke-linecap="round"/><path d="M0,-134 V-100" stroke="#f3d36b" stroke-width="2" stroke-dasharray="3 3"/>`,
      // 4 scuba: water, bubbles, reef
      `<rect x="-90" y="-52" width="180" height="52" fill="rgba(25,200,200,.18)"/><path d="M-60,0 q2,-14 6,-4 q4,-12 8,4z M30,0 q3,-16 8,-3 q5,-10 8,3z" fill="#e8665a"/><circle class="st-bubble" cx="14" cy="-30" r="2" fill="none" stroke="#bfefff"/><circle class="st-bubble st-bubble--2" cx="18" cy="-30" r="1.5" fill="none" stroke="#bfefff"/><circle class="st-bubble st-bubble--3" cx="10" cy="-30" r="2.4" fill="none" stroke="#bfefff"/><g class="st-fish"><ellipse cx="-40" cy="-30" rx="6" ry="3" fill="#f3d36b"/><path d="M-46,-30 l-5,-3 v6z" fill="#f3d36b"/></g>`,
      // 5 river jump: raft and splash
      `<rect x="-90" y="-3" width="180" height="3" fill="rgba(60,170,120,.45)"/><rect x="-44" y="-9" width="26" height="9" rx="3" fill="#ff8a3d"/><ellipse class="st-splash" cx="22" cy="-1" rx="6" ry="2" fill="none" stroke="#bfefff" stroke-width="1.5"/>`,
      // 6 jet ski with wake
      `<path d="M-26,-6 C-14,-16 16,-16 28,-10 L34,-5 C20,2 -12,2 -26,-6z" fill="#e8eef7"/><path d="M-24,-8 H24" stroke="#ff8a3d" stroke-width="3"/><path d="M16,-18 L22,-30" stroke="#9fb0d0" stroke-width="2.5" stroke-linecap="round"/><path class="st-wake" d="M-30,-2 q-14,-8 -34,-4 M-30,1 q-14,3 -38,2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 6"/>`,
      // 7 bungee dive: platform (cord is drawn per frame)
      `<path d="M-52,-130 H-20" stroke="#9fb0d0" stroke-width="3" stroke-linecap="round"/><path class="st-cord" d="M-20,-130 L0,-62" fill="none" stroke="#f3d36b" stroke-width="2"/>`
    ];
    const props = propHTML.map((h) => {
      const g = make("g", { class: "trail__prop" }, stage);
      g.innerHTML = h;
      return g;
    });
    const cord = $(".st-cord", props[7]);

    // ---- the figure ----
    const man = make("g", { class: "trail__man" }, stage);
    const line = (cls) => make("polyline", { class: "man__limb " + cls, fill: "none" }, man);
    const legB = line("man__limb--back"), armB = line("man__limb--back");
    const tank = make("line", { class: "man__tank" }, man);
    const body = line(""), legF = line(""), armF = line("");
    const head = make("circle", { class: "man__head", r: 5.6 }, man);

    const rot = (pts, cx, cy, a) => {
      const c = Math.cos(a), s = Math.sin(a);
      return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
    };
    const move = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);
    // Joint order: head, neck, hip, elbowF, handF, elbowB, handB, kneeF, footF, kneeB, footB
    const POSES = [
      (t) => { // 0 Merlion: stands and waves
        const w = Math.sin(t * 9), sw = Math.sin(t * 2) * 0.8;
        return { pts: [[sw, -41], [sw, -34], [0, -19], [-7, -30], [-10 + w * 3, -43], [6, -26], [8, -18], [-2, -9.5], [-3.5, 0], [2, -9.5], [3.5, 0]] };
      },
      (t) => { // 1 whale shark: swimming
        const a = Math.sin(t * 3.5), k = Math.sin(t * 7);
        return { pts: [[19, -27 + a * 0.8], [12, -26], [-8, -25], [18, -22 + a * 5], [27, -26 + a * 8], [18, -24 - a * 5], [27, -26 - a * 8], [-17, -25 + k * 3], [-27, -25 + k * 6], [-17, -25 - k * 3], [-27, -25 - k * 6]] };
      },
      (t) => { // 2 ATV
        const b = Math.sin(t * 16) * 0.9;
        return { pts: [[6, -46 + b], [3, -39 + b], [-2, -22 + b], [10, -34], [16, -31], [9, -33], [15, -30.5], [8, -24], [7, -12], [6, -25], [5, -12.5]] };
      },
      (t) => { // 3 bungee, upside down, swinging
        const th = Math.sin(t * 2) * 0.4, d = Math.sin(t * 4) * 2;
        const pts = [[0, -60], [0, -67], [0, -82], [-5, -62], [-4 + d, -50], [5, -62], [4 - d, -50], [-1.5, -91], [0, -100], [1.5, -91], [0, -100]];
        return { pts: rot(pts, 0, -100, th) };
      },
      (t) => { // 4 scuba: slow glide, one arm out
        const k = Math.sin(t * 3), a = Math.sin(t * 1.5);
        return { pts: [[19, -28 + a], [12, -27], [-8, -26], [18, -26], [27, -29 + a], [8, -24], [-2, -20], [-17, -26 + k * 3], [-27, -26 + k * 5], [-17, -26 - k * 3], [-27, -26 - k * 5]], tank: [8, -32, -2, -31] };
      },
      (t) => { // 5 river jump: runs off the raft and flips into the water
        const u = (t * 0.7) % 1, a = u * Math.PI * 2;
        const pts = rot([[7, -22], [3, -15], [0, 0], [11, -9], [14, -17], [8, -8], [12, -15], [11, -8], [3, -14], [13, -9], [6, -15]], 0, 0, a);
        return { pts: move(pts, -24 + 46 * u, -12 - 46 * Math.sin(Math.PI * u)) };
      },
      (t) => { // 6 jet ski
        const b = Math.sin(t * 10) * 1.2;
        return { pts: [[4, -46 + b], [1, -39 + b], [-4, -23 + b], [10, -34], [16, -30], [9, -33.5], [15.5, -30.5], [8, -25], [8, -13], [6, -26], [6, -13.5]] };
      },
      (t) => { // 7 bungee dive: arms out, falling and rebounding
        const v = Math.sin(t * 1.8);
        const pts = [[0, -41], [0, -34], [0, -19], [-8, -36], [-19, -31], [8, -36], [19, -31], [-1.5, -9.5], [-2, 0], [1.5, -9.5], [2, 0]];
        return { pts: move(rot(pts, 0, -19, 1.9 + v * 0.25), 6, -64 + v * 18) };
      }
    ];

    const lerpPts = (a, b, k) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * k, p[1] + (b[i][1] - p[1]) * k]);
    const pl = (e, ...p) => e.setAttribute("points", p.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" "));

    let idx = 0, prevPts = null, curPts = null, switchedAt = -1, manX = PAD, forced = null;

    const layout = () => {
      W = Math.max(280, svg.clientWidth);
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const span = W - PAD * 2;
      [base, done].forEach((l) => { l.setAttribute("x1", PAD); l.setAttribute("x2", W - PAD); l.setAttribute("y1", GROUND); l.setAttribute("y2", GROUND); });
      dots.forEach((d, i) => { d.setAttribute("cx", PAD + (i / (N - 1)) * span); d.setAttribute("cy", GROUND); });
      labels.forEach((t, i) => t.setAttribute("x", PAD + (i / (N - 1)) * span));
    };

    // Where the reading line is within the gallery (0 to 1), and which scene that means.
    const pin = $("[data-offpin]");
    const progress = () => {
      if (forced !== null) return (forced + 0.5) / N;
      const pr = pin && pin.getBoundingClientRect();
      if (pr && pr.height > innerHeight * 1.4) {                  // pinned stage: the photos stay in view while the scenes advance
        return Math.min(0.9999, Math.max(0, -pr.top / (pr.height - innerHeight)));
      }
      const r = gallery.getBoundingClientRect();
      return Math.min(0.9999, Math.max(0, (innerHeight * 0.55 - r.top) / r.height));
    };

    const setScene = (i) => {
      if (i === idx && curPts) return;
      prevPts = curPts;
      idx = i;
      switchedAt = performance.now();
      props.forEach((g, k) => g.classList.toggle("is-on", k === i));
      items.forEach((it, k) => it.classList.toggle("is-spot", k === i));
      dots.forEach((d, k) => d.classList.toggle("is-done", k <= i));
      labels.forEach((l, k) => l.classList.toggle("is-on", k === i));
      countEl.textContent = `Scene ${i + 1} of ${N}`;
      sceneEl.textContent = $(".gallery__cap", items[i]).textContent;
    };

    const frame = (tSec) => {
      const p = progress();
      setScene(Math.min(N - 1, Math.floor(p * N)));
      const span = W - PAD * 2;
      const target = PAD + Math.min(1, Math.max(0, (p * N - 0.5) / (N - 1))) * span;
      manX += (target - manX) * (reduceMotion ? 1 : 0.14);
      const pose = POSES[idx](tSec);
      let pts = pose.pts;
      const k = reduceMotion || !prevPts ? 1 : Math.min(1, (performance.now() - switchedAt) / 280);
      curPts = pts;
      if (k < 1 && prevPts) pts = lerpPts(prevPts, pts, k);
      const [h, nk, hp, eF, hF, eB, hB, kF, fF, kB, fB] = pts;
      head.setAttribute("cx", h[0]); head.setAttribute("cy", h[1]);
      pl(body, nk, hp); pl(armF, nk, eF, hF); pl(armB, nk, eB, hB);
      pl(legF, hp, kF, fF); pl(legB, hp, kB, fB);
      if (pose.tank) {
        tank.setAttribute("x1", pose.tank[0]); tank.setAttribute("y1", pose.tank[1]);
        tank.setAttribute("x2", pose.tank[2]); tank.setAttribute("y2", pose.tank[3]);
      }
      tank.style.opacity = pose.tank ? 1 : 0;
      if (idx === 7) {
        const mid = [(fF[0] + fB[0]) / 2, (fF[1] + fB[1]) / 2];
        cord.setAttribute("d", `M-20,-130 Q${(mid[0] - 20) / 2 - 8},${(mid[1] - 130) / 2 + 24} ${(mid[0] + 6).toFixed(1)},${mid[1].toFixed(1)}`);
      }
      stage.setAttribute("transform", `translate(${manX.toFixed(1)},${GROUND})`);
      // Scenes 1 and 3 hang from fixed anchors, so props follow the figure; the trail fills up behind it.
      done.setAttribute("x2", manX.toFixed(1));
    };

    let running = false, raf = 0;
    const loop = (ms) => {
      frame(ms / 1000);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!running && !reduceMotion) { running = true; raf = requestAnimationFrame(loop); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    layout();
    new ResizeObserver(() => { layout(); frame(0.6); }).observe(svg);
    const hash = location.hash.match(/^#scene-(\d)$/);
    if (hash) { forced = Math.min(N, Math.max(1, +hash[1])) - 1; addEventListener("scroll", () => { forced = null; }, { once: true, passive: true }); }
    frame(0.6);

    if (reduceMotion) {
      addEventListener("scroll", () => frame(0.6), { passive: true });
    } else {
      new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { rootMargin: "100px" }).observe(bar.parentElement);
    }

    // Photos arrive one after another as the section scrolls into view.
    items.forEach((it, i) => it.style.setProperty("--i", i % 4));
    if (!reduceMotion && "IntersectionObserver" in window) {
      gallery.classList.add("is-armed");
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      }), { threshold: 0.12 });
      items.forEach((it) => io.observe(it));
    }
  }

  // "Feedback on my work": the Superman figure walks in, turns to face you, jumps with his arms up, confetti bursts
  // ---- The guide: one character who walks the visitor through the page ----
  // makeMan draws him (Superman style, or in a suit for the talks) and returns pose(ph, face, arms, J, w, o):
  //   ph walk phase, face 0 (side) to 1 (front), arms 0 to 1 (raised), J jump height, w wave phase,
  //   o = { g: gesture 0..1, gs: gesture arm side (-1 left, 1 right), nod: head offset }
  function makeMan(opts) {
    const NS = "http://www.w3.org/2000/svg";
    const suit = !!(opts && opts.suit);
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "-50 -80 100 90");
    svg.setAttribute("aria-hidden", "true");
    svg.style.overflow = "visible";
    svg.innerHTML =
      (suit ? "" : '<path data-cape class="hero__cape"/>') +
      `<g class="mm${suit ? " mm--suit" : ""}">` +
        '<line data-legl class="mm__leg"/><line data-legr class="mm__leg"/>' +
        (suit ? '<ellipse data-shoel class="mm__shoe" rx="4.2" ry="1.9"/><ellipse data-shoer class="mm__shoe" rx="4.2" ry="1.9"/>'
              : '<rect data-trunks class="hero__trunks" x="-4" y="-29" width="8" height="6" rx="1.4"/>') +
        '<line data-body class="mm__body"/>' +
        (suit ? '<path data-jacket class="mm__jacket"/><path data-shirt class="mm__shirt"/><path data-lapel class="mm__lapel" fill="none"/><path data-tie class="mm__tie"/>'
              : '<g data-shield><path class="hero__shield" d="M-5,-42 L5,-42 L5,-35.5 L0,-29 L-5,-35.5z"/><text class="hero__s" x="0" y="-35" text-anchor="middle" style="font-size:7px">A</text></g>') +
        '<path data-arml class="mm__arm" fill="none"/><path data-armr class="mm__arm" fill="none"/>' +
        (suit ? '<circle data-handl class="mm__hand" r="2.4"/><circle data-handr class="mm__hand" r="2.4"/>' : "") +
        '<circle data-head class="mm__head" r="5.6" cx="0" cy="-53"/>' +
        (suit ? '<path data-beard class="mm__beard"/><path data-hair class="mm__hair"/><circle data-eyel class="mm__eye" r="0.75"/><circle data-eyer class="mm__eye" r="0.75"/><path data-smile class="mm__smile" fill="none"/>' : "") +
      "</g>";
    const q = (n) => svg.querySelector(`[data-${n}]`);
    const P = { cape: q("cape"), legl: q("legl"), legr: q("legr"), body: q("body"), arml: q("arml"), armr: q("armr"), head: q("head"), shield: q("shield"),
      trunks: q("trunks"), shoel: q("shoel"), shoer: q("shoer"), shirt: q("shirt"), tie: q("tie"), handl: q("handl"), handr: q("handr"),
      jacket: q("jacket"), lapel: q("lapel"), beard: q("beard"), hair: q("hair"), eyel: q("eyel"), eyer: q("eyer"), smile: q("smile") };
    const set = (el, x1, y1, x2, y2) => { el.setAttribute("x1", x1.toFixed(2)); el.setAttribute("y1", y1.toFixed(2)); el.setAttribute("x2", x2.toFixed(2)); el.setAttribute("y2", y2.toFixed(2)); };
    const mix = (a, b, t) => a + (b - a) * t;
    const arm = (el, hand, a, b, elbow) => el.setAttribute("d", `M${a.toFixed(1)},${b.toFixed(1)} L${elbow[0].toFixed(1)},${elbow[1].toFixed(1)} L${hand[0].toFixed(1)},${hand[1].toFixed(1)}`);

    function pose(ph, face, arms, J, w, o) {
      o = o || {};
      const hipY = -26, shY = -44, s = Math.sin(ph), c = Math.cos(ph);
      const bob = face < 0.5 ? -Math.abs(s) * 1.4 : 0;
      const sideLA = [s * 10, -Math.max(0, c) * 5], sideLB = [-s * 10, -Math.max(0, -c) * 5];
      const frontL = [-(6 + J * 0.25), -J * 0.1], frontR = [6 + J * 0.25, -J * 0.1];
      const fl = [mix(sideLA[0], frontL[0], face), mix(sideLA[1], frontL[1], face)], fr = [mix(sideLB[0], frontR[0], face), mix(sideLB[1], frontR[1], face)];
      set(P.legl, mix(0, -2, face), hipY + bob, fl[0], fl[1]);
      set(P.legr, mix(0, 2, face), hipY + bob, fr[0], fr[1]);
      if (suit) {
        P.shoel.setAttribute("cx", (fl[0] - 1).toFixed(2)); P.shoel.setAttribute("cy", (fl[1] + 0.6).toFixed(2));
        P.shoer.setAttribute("cx", (fr[0] + 1).toFixed(2)); P.shoer.setAttribute("cy", (fr[1] + 0.6).toFixed(2));
      }
      set(P.body, 0, hipY + bob, 0, shY + 1 + bob);
      const wave = Math.sin(w) * 2.5 * arms;
      const baseL = [mix(-s * 9, -8, face), mix(shY + 17, shY + 16, face)], baseR = [mix(s * 9, 8, face), mix(shY + 17, shY + 16, face)];
      const upL = [-16 - wave, shY - 27 + Math.sin(w + 1) * 1.5], upR = [16 + wave, shY - 27 + Math.sin(w + 2) * 1.5];
      let hL = [mix(baseL[0], upL[0], arms), mix(baseL[1], upL[1], arms)], hR = [mix(baseR[0], upR[0], arms), mix(baseR[1], upR[1], arms)];
      const shx = suit ? 7.4 : 3;
      const shL = [mix(0, -shx, face), shY + 3 + bob], shR = [mix(0, shx, face), shY + 3 + bob];
      let eL = [(shL[0] + hL[0]) / 2 - 1.5, (shL[1] + hL[1]) / 2 + 1.5], eR = [(shR[0] + hR[0]) / 2 + 1.5, (shR[1] + hR[1]) / 2 + 1.5];
      if (o.g) {                                                            // presenting: one arm sweeps out, the other rests at the hip
        const gs = o.gs || -1, g = o.g;
        const gh = [gs * (20 + 6 * Math.sin(w)), shY - 1 + 3 * Math.cos(w * 0.9)], ge = [gs * 11, shY + 11];
        const rest = [gs * -9, shY + 18], restE = [gs * -12, shY + 11];
        if (gs < 0) { hL = [mix(hL[0], gh[0], g), mix(hL[1], gh[1], g)]; eL = [mix(eL[0], ge[0], g), mix(eL[1], ge[1], g)]; hR = [mix(hR[0], rest[0] * -1, g), mix(hR[1], rest[1], g)]; eR = [mix(eR[0], -restE[0], g), mix(eR[1], restE[1], g)]; }
        else { hR = [mix(hR[0], gh[0], g), mix(hR[1], gh[1], g)]; eR = [mix(eR[0], ge[0], g), mix(eR[1], ge[1], g)]; hL = [mix(hL[0], rest[0] * -1, g), mix(hL[1], rest[1], g)]; eL = [mix(eL[0], -restE[0], g), mix(eL[1], restE[1], g)]; }
      }
      if (o.wave) {                                                          // a bye wave: right arm up, the hand swinging side to side
        const k = o.wave, wh = [shx + 8 + 5 * Math.sin(w * 2.6), shY - 17 + Math.cos(w * 2.6) * 1.2], we = [shx + 9, shY + 3];
        hR = [mix(hR[0], wh[0], k), mix(hR[1], wh[1], k)]; eR = [mix(eR[0], we[0], k), mix(eR[1], we[1], k)];
      }
      arm(P.arml, hL, shL[0], shL[1], eL);
      arm(P.armr, hR, shR[0], shR[1], eR);
      if (suit) {
        P.handl.setAttribute("cx", hL[0].toFixed(1)); P.handl.setAttribute("cy", hL[1].toFixed(1));
        P.handr.setAttribute("cx", hR[0].toFixed(1)); P.handr.setAttribute("cy", hR[1].toFixed(1));
        const sw = mix(3.6, 8.2, face), hw = mix(2.6, 6.2, face), top = shY + 2 + bob;
        P.jacket.setAttribute("d", `M${-sw},${top} L${sw},${top} L${hw},${hipY + 6 + bob} L${-hw},${hipY + 6 + bob}z`);
        P.lapel.setAttribute("d", `M-2.8,${top} L-4.6,${shY + 14 + bob} L-0.6,${shY + 10 + bob} M2.8,${top} L4.6,${shY + 14 + bob} L0.6,${shY + 10 + bob}`); P.lapel.setAttribute("opacity", face.toFixed(2));
        P.shirt.setAttribute("d", `M-3.2,${top - 1} L0,${shY + 10 + bob} L3.2,${top - 1}z`); P.shirt.setAttribute("opacity", face.toFixed(2));
        P.tie.setAttribute("d", `M0,${shY + 4 + bob} L-1.5,${shY + 7 + bob} L0,${shY + 17 + bob} L1.5,${shY + 7 + bob}z`); P.tie.setAttribute("opacity", face.toFixed(2));
      } else {
        P.shield.setAttribute("opacity", face.toFixed(2));
        P.shield.setAttribute("transform", `translate(0,${bob.toFixed(2)})`);
        P.trunks.setAttribute("transform", `translate(0,${bob.toFixed(2)})`);
        const f2 = Math.sin(w * 1.6) * (1.5 + J * 0.2), sideTail = 15 + Math.sin(ph * 2) * 2 + J * 0.3, tail = mix(sideTail, 12 + f2, face);
        P.cape.setAttribute("d", face < 0.5
          ? `M0,${shY + bob} C4,-38 ${tail},-30 ${tail + 1},-18 L${tail - 6},${-20 + f2 * 0.3} C${tail - 4},-32 3,-36 -1,${shY + 2 + bob}z`
          : `M-5,${shY + bob} L5,${shY + bob} L${12 + f2},-6 L${-12 - f2},-6z`);
      }
      const hx = mix(-2, 0, face) + (o.nod || 0), hy = -53 + bob;
      P.head.setAttribute("cx", hx.toFixed(2)); P.head.setAttribute("cy", hy.toFixed(2));
      if (suit) {
        P.hair.setAttribute("d", `M${hx - 5.8},${hy} A5.8 5.8 0 0 1 ${hx + 5.8},${hy} Q${hx + 1},${hy - 4.4} ${hx - 5.8},${hy}z`);
        P.beard.setAttribute("d", `M${hx - 5.3},${hy + 0.8} Q${hx},${hy + 10.5} ${hx + 5.3},${hy + 0.8} Q${hx},${hy + 3.4} ${hx - 5.3},${hy + 0.8}z`); P.beard.setAttribute("opacity", face.toFixed(2));
        P.eyel.setAttribute("cx", hx - 2.1); P.eyel.setAttribute("cy", hy + 0.2); P.eyer.setAttribute("cx", hx + 2.1); P.eyer.setAttribute("cy", hy + 0.2);
        P.eyel.setAttribute("opacity", face.toFixed(2)); P.eyer.setAttribute("opacity", face.toFixed(2));
        P.smile.setAttribute("d", `M${hx - 1.8},${hy + 3} Q${hx},${hy + 4.3} ${hx + 1.8},${hy + 3}`); P.smile.setAttribute("opacity", face.toFixed(2));
      }
      return bob;
    }
    return { svg, pose };
  }

  // After the intro: a "scroll down" cue. Then, as the visitor scrolls, the big portrait shrinks into the small figure
  // that starts the journey, and lands on the road. All of it is tied to the scroll position, so fast scrolling is fine.
  function initGuide() {
    const root = document.documentElement;
    const poster = $(".poster");
    if (!poster) return;

    const cue = document.createElement("div");
    cue.className = "scroll-cue";
    cue.setAttribute("aria-hidden", "true");
    cue.innerHTML = '<span>Scroll down</span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    document.body.appendChild(cue);
    const showCue = () => cue.classList.toggle("is-on", !root.classList.contains("intro") && scrollY < 40);
    new MutationObserver(showCue).observe(root, { attributes: true, attributeFilter: ["class"] });
    addEventListener("scroll", showCue, { passive: true });
    showCue();

    const J = window.__journeyGuide;
    const meBox = $(".poster__me", poster), img = meBox && $("img", meBox);
    if (!J || !img || reduceMotion) return;

    const holder = document.createElement("div");
    holder.className = "guide";
    holder.setAttribute("aria-hidden", "true");
    const photo = new Image();
    photo.alt = "";
    photo.className = "guide__photo";
    const man = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    man.setAttribute("viewBox", "-20 -50 40 50");
    man.setAttribute("class", "guide__man");
    man.innerHTML =
      '<line class="g-legb" x1="2" y1="-18" x2="4.5" y2="0"/><ellipse class="mini-shoe" cx="5.1" cy="0.5" rx="3.7" ry="1.8"/>' +
      '<line class="g-armb" x1="2" y1="-31" x2="7" y2="-19"/><circle class="mini-hand" cx="7" cy="-18.5" r="1.9"/>' +
      '<line class="g-legf" x1="-2" y1="-18" x2="-4.5" y2="0"/><ellipse class="mini-shoe" cx="-5.1" cy="0.5" rx="3.7" ry="1.8"/>' +
      '<line class="g-body" x1="0" y1="-18" x2="0" y2="-33"/>' +
      '<g transform="translate(0,-32.5)"><path d="M-3,0 L0,8.5 L3,0z" fill="#a9cdf2"/><path d="M-2.7,0 L0,2.2 L2.7,0 L0,-1.2z" fill="#dcebfb"/><path d="M0,1.8 L-1.4,3.4 L0,12 L1.4,3.4z" fill="#1c2c63"/></g>' +
      '<circle cx="0" cy="-40" r="6" fill="#e3b894"/>' +
      '<g transform="translate(0,-40)"><path d="M-6.3,0.6 A6.3 6.3 0 0 1 6.3,0.6 Q2.5,-3.8 -6.3,0.6z" fill="#17151d"/><path d="M-4.6,2 Q0,7.6 4.6,2 Q0,3.8 -4.6,2z" fill="#4a3a38" opacity=".75"/><circle cx="-2.2" cy="0.4" r=".8" fill="#14121a"/><circle cx="2.2" cy="0.4" r=".8" fill="#14121a"/></g>' +
      '<line class="g-armf" x1="-2" y1="-31" x2="-7" y2="-19"/><circle class="mini-hand" cx="-7" cy="-18.5" r="1.9"/>';
    const mini = new Image();
    mini.alt = "";
    mini.className = "guide__mini";
    mini.src = "assets/portrait-cutout.webp";
    holder.append(photo, mini, man);
    document.body.appendChild(holder);

    const WALKER_H = 69.6, ease = (u) => u * u * (3 - 2 * u), sm = (u) => ease(Math.min(1, Math.max(0, u)));
    let queued = false, shown = false;
    const apply = () => {
      queued = false;
      if (root.classList.contains("intro")) return;
      if (!J.usable()) { meBox.style.visibility = ""; holder.style.display = "none"; return; }
      const R = img.getBoundingClientRect();
      const sy = scrollY;
      const reach = Math.max(240, J.startDocY() - innerHeight * 0.55);
      const p = Math.min(1, sy / reach);
      const active = p > 0.002 && p < 0.999 && R.height > 40;
      J.hideWalker(p < 0.999 && sy < reach + 4 && p < 1);
      meBox.style.visibility = active ? "hidden" : "";
      if (!active) { holder.style.display = "none"; shown = false; return; }
      if (!shown) { if (!photo.src) photo.src = img.currentSrc || img.src; shown = true; }
      const e = ease(p), D = J.startScreen();
      const fx = R.left + R.width / 2, fy = R.bottom;
      const ax = fx + (D.x - fx) * e, ay = fy + (D.y - fy) * e;
      const sFinal = WALKER_H / (R.height * 0.976), s = 1 + (sFinal - 1) * Math.pow(e, 0.85);
      holder.style.display = "block";
      holder.style.width = R.width + "px"; holder.style.height = R.height + "px";
      holder.style.left = (ax - R.width / 2) + "px"; holder.style.top = (ay - R.height) + "px";
      holder.style.transform = `scale(${s.toFixed(4)})`;
      photo.style.opacity = (1 - sm((p - 0.45) / 0.35)).toFixed(3);
      mini.style.opacity = sm((p - 0.45) / 0.35).toFixed(3);
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    new MutationObserver(onScroll).observe(root, { attributes: true, attributeFilter: ["class"] });
    onScroll();
  }

  // Talks: the same character in a suit, walking in beside the keynote card and presenting it.
  function initPresenter() {
    const card = $(".talk--first");
    if (!card) return;
    const m = makeMan({ suit: true });
    const box = document.createElement("div");
    box.className = "presenter";
    box.insertAdjacentHTML("afterbegin", '<i class="presenter__beam"></i><i class="presenter__glow"></i>');
    box.setAttribute("aria-hidden", "true");
    m.svg.setAttribute("width", "250"); m.svg.setAttribute("height", "225");
    box.appendChild(m.svg);
    card.appendChild(box);
    const draw = (ph, face, g, w, x) => { m.pose(ph, face, 0, 0, w, { g, gs: -1, nod: Math.sin(w * 0.5) * 0.8 }); box.style.transform = `translateX(${x.toFixed(1)}px)`; };
    draw(0, 1, 0, 0, 0);
    if (reduceMotion || !("IntersectionObserver" in window)) { box.classList.add("is-on"); draw(0, 1, 0.6, 0, 0); return; }
    let raf = 0, t0 = 0, came = false;
    const WALK = 2400, FROM = 420;
    const step = (now) => {
      raf = requestAnimationFrame(step);
      if (!t0) t0 = now;
      const t = now - t0;
      if (t < WALK) {                                  // walks in from the right, side on, facing the card
        const u = t / WALK, e = 1 - Math.pow(1 - u, 2);
        draw(t / 150, 0, 0, 0, FROM * (1 - e));
      } else {                                         // turns to the front and presents: sweep, pause, sweep
        const k = (t - WALK) / 1000, turn = Math.min(1, k / 0.5);
        const cyc = (k % 5) / 5, g = Math.min(1, turn * 1.2) * (cyc < 0.7 ? Math.min(1, cyc / 0.08) : Math.max(0.25, 1 - (cyc - 0.7) / 0.08));
        draw(0, turn, g, k * 2.4, 0);
      }
    };
    new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { box.classList.add("is-on"); if (!raf) { if (!came) { t0 = 0; came = true; } raf = requestAnimationFrame(step); } }
      else { cancelAnimationFrame(raf); raf = 0; }
    }), { threshold: 0.45 }).observe(card);
  }

  function initCelebrate() {
    const root = $("#recognition");
    const grid = root && $(".recognition__grid", root);
    if (!root || !grid || reduceMotion || !("IntersectionObserver" in window)) return;
    const NS = "http://www.w3.org/2000/svg";
    const PX = 1.5;                                   // px per drawing unit
    root.style.position = "relative";
    const layer = document.createElement("div");
    layer.className = "celebrate";
    layer.innerHTML =
      '<svg class="celebrate__man" viewBox="-50 -80 100 90" width="150" height="135" role="img" aria-label="Celebrate again" tabindex="0">' +
        '<path data-cape class="hero__cape"/>' +
        '<g class="bobfig">' +
          '<line data-legl x1="0" y1="-26" x2="0" y2="0"/><line data-legr x1="0" y1="-26" x2="0" y2="0"/>' +
          '<rect data-trunks class="hero__trunks" x="-4" y="-29" width="8" height="6" rx="1.4"/>' +
          '<line data-body x1="0" y1="-26" x2="0" y2="-44"/>' +
          '<line data-arml x1="0" y1="-42" x2="0" y2="-28"/><line data-armr x1="0" y1="-42" x2="0" y2="-28"/>' +
          '<circle data-head class="bobfig__head" r="5.6" cx="0" cy="-53"/>' +
          '<g data-shield><path class="hero__shield" d="M-5,-42 L5,-42 L5,-35.5 L0,-29 L-5,-35.5z"/><text class="hero__s" x="0" y="-35" text-anchor="middle" style="font-size:7px">A</text></g>' +
        '</g></svg>';
    root.appendChild(layer);
    const man = $(".celebrate__man", layer);
    const q = (n) => $(`[data-${n}]`, man);
    const P = { cape: q("cape"), legl: q("legl"), legr: q("legr"), body: q("body"), arml: q("arml"), armr: q("armr"), head: q("head"), shield: q("shield"), trunks: q("trunks") };
    const set = (el, x1, y1, x2, y2) => { el.setAttribute("x1", x1.toFixed(2)); el.setAttribute("y1", y1.toFixed(2)); el.setAttribute("x2", x2.toFixed(2)); el.setAttribute("y2", y2.toFixed(2)); };
    const mix = (a, b, t) => a + (b - a) * t;

    // one pose from: ph walk phase, face 0 (side) to 1 (front), arms 0 to 1 (raised), J jump height, w wave phase
    function pose(ph, face, arms, J, w) {
      const hipY = -26, shY = -44, s = Math.sin(ph), c = Math.cos(ph);
      const bob = face < 0.5 ? -Math.abs(s) * 1.4 : 0;
      // legs
      const sideLA = [s * 10, -Math.max(0, c) * 5], sideLB = [-s * 10, -Math.max(0, -c) * 5];
      const frontL = [-(6 + J * 0.25), -J * 0.1], frontR = [6 + J * 0.25, -J * 0.1];
      set(P.legl, mix(0, -2, face), hipY + bob, mix(sideLA[0], frontL[0], face), mix(sideLA[1], frontL[1], face));
      set(P.legr, mix(0, 2, face), hipY + bob, mix(sideLB[0], frontR[0], face), mix(sideLB[1], frontR[1], face));
      set(P.body, 0, hipY + bob, 0, shY + bob);
      // arms: swinging at the sides while walking, a V above the head when celebrating
      const wave = Math.sin(w) * 2.5 * arms;
      const aSideL = [-s * 9, shY + 17], aSideR = [s * 9, shY + 17];
      const aDownL = [-8, shY + 16], aDownR = [8, shY + 16];
      const aUpL = [-16 - wave, shY - 27 + Math.sin(w + 1) * 1.5], aUpR = [16 + wave, shY - 27 + Math.sin(w + 2) * 1.5];
      const baseL = [mix(aSideL[0], aDownL[0], face), mix(aSideL[1], aDownL[1], face)];
      const baseR = [mix(aSideR[0], aDownR[0], face), mix(aSideR[1], aDownR[1], face)];
      set(P.arml, mix(0, -3, face), shY + 2 + bob, mix(baseL[0], aUpL[0], arms), mix(baseL[1], aUpL[1], arms));
      set(P.armr, mix(0, 3, face), shY + 2 + bob, mix(baseR[0], aUpR[0], arms), mix(baseR[1], aUpR[1], arms));
      P.head.setAttribute("cx", mix(-2, 0, face).toFixed(2)); P.head.setAttribute("cy", (-53 + bob).toFixed(2));
      P.shield.setAttribute("opacity", face.toFixed(2));
      P.shield.setAttribute("transform", `translate(0,${bob.toFixed(2)})`);
      P.trunks.setAttribute("transform", `translate(0,${bob.toFixed(2)})`);
      // cape: trails behind while walking, hangs behind him and flutters when he faces front
      const fl = Math.sin(w * 1.6) * (1.5 + J * 0.2);
      const sideTail = 15 + Math.sin(ph * 2) * 2 + J * 0.3;
      const tail = mix(sideTail, 12 + fl, face);
      const tipX = mix(tail, 0, face);
      P.cape.setAttribute("d", face < 0.5
        ? `M0,${shY + bob} C4,-38 ${tail},-30 ${tail + 1},-18 L${tail - 6},${-20 + fl * 0.3} C${tail - 4},-32 3,-36 -1,${shY + 2 + bob}z`
        : `M-5,${shY + bob} L5,${shY + bob} L${12 + fl},-6 L${-12 - fl},-6z`);
      void tipX;
      return bob;
    }

    const colors = ["#19e3c1", "#ffd84a", "#5aa2ff", "#ff7d95", "#ffffff", "#b69cff"];
    function burst(n, x, y) {
      for (let i = 0; i < n; i++) {
        const el = document.createElement("i");
        el.className = "celebrate__bit";
        el.style.background = colors[(Math.random() * colors.length) | 0];
        el.style.left = x + "px"; el.style.top = y + "px";
        if (Math.random() < 0.4) el.style.borderRadius = "50%";
        layer.appendChild(el);
        const dx = (Math.random() - 0.5) * 340, up = 70 + Math.random() * 120, fall = 120 + Math.random() * 200, rot = (Math.random() - 0.5) * 900;
        const dur = 1500 + Math.random() * 1100;
        const anim = el.animate([
          { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
          { transform: `translate(${dx * 0.55}px,${-up}px) rotate(${rot * 0.5}deg)`, opacity: 1, offset: 0.38 },
          { transform: `translate(${dx}px,${fall}px) rotate(${rot}deg)`, opacity: 0 },
        ], { duration: dur, easing: "linear", fill: "forwards" });
        anim.onfinish = () => el.remove();
      }
    }

    let running = false;
    function play() {
      if (running) return;
      running = true;
      const W = root.getBoundingClientRect().width;
      const top = grid.offsetTop;
      layer.style.top = (top + 6) + "px";
      const target = Math.min(W - 90, W * 0.6), start = W + 90;
      const jumps = [1650, 2750, 3850];
      let ph = 0, last = 0, t0 = 0, fired = [false, false, false];
      man.style.visibility = "visible";
      root.classList.remove("is-party");
      const step = (now) => {
        if (!t0) { t0 = now; last = now; }
        const t = now - t0, dt = Math.min(60, now - last); last = now;
        let x = target, face = 1, arms = 0, J = 0;
        if (t < 1000) {                                   // walks in fast from the right
          const u = t / 1000, e = 1 - Math.pow(1 - u, 1.6);
          x = mix(start, target, e);
          ph += dt * 0.021 * (1.1 - u * 0.4);
          face = 0;
        } else if (t < 1250) {                            // stops and turns to face the viewer
          const u = (t - 1000) / 250;
          face = u * u * (3 - 2 * u);
          ph += dt * 0.004;
        } else {
          arms = Math.min(1, (t - 1250) / 250);
          if (!root.classList.contains("is-party")) root.classList.add("is-party");
        }
        jumps.forEach((j, i) => {
          if (t >= j && t < j + 760) {
            const u = (t - j) / 760;
            J = 15 * Math.sin(Math.PI * u);
            if (!fired[i]) { fired[i] = true; burst(i === 2 ? 60 : 34, x, 20); }
          }
        });
        const bob = pose(ph, face, arms, J, t / 180);
        man.style.transform = `translate(${(x - W / 2 - 75 + W / 2).toFixed(1)}px, ${(-J * PX - bob * PX).toFixed(1)}px)`;
        man.style.left = "0px";
        if (t < 5400) requestAnimationFrame(step);
        else { running = false; setTimeout(() => root.classList.remove("is-party"), 600); }
      };
      requestAnimationFrame(step);
    }

    pose(0, 0, 0, 0, 0);
    man.style.visibility = "hidden";
    new IntersectionObserver((es, o) => es.forEach((e) => {
      if (e.isIntersecting) { o.disconnect(); play(); }
    }), { threshold: 0.12 }).observe(grid);
    man.addEventListener("click", play);
    man.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(); } });
  }


  // Outside work: no trail, the photos themselves are the show. Pinned on screen, they fly in one by one as you scroll,
  // each landing with a little spin, and the place name of the latest one is called out above.
  function initReel() {
    const pin = $("[data-offpin]"), stick = pin && $(".offpin__stick", pin), gallery = pin && $(".gallery", pin);
    if (!gallery || reduceMotion) return;
    const items = $$(".gallery__item", gallery), N = items.length;
    const hud = document.createElement("p");
    hud.className = "reel__hud";
    hud.setAttribute("aria-hidden", "true");
    hud.innerHTML = '<span class="reel__count" data-reel-count></span><b class="reel__place" data-reel-place></b><em class="reel__cap" data-reel-cap></em>';
    stick.insertBefore(hud, gallery);
    const cEl = $("[data-reel-count]", hud), pEl = $("[data-reel-place]", hud), kEl = $("[data-reel-cap]", hud);
    const caps = items.map((it) => (($(".gallery__cap", it) || {}).textContent || "").trim());
    const from = items.map((_, i) => ({ x: (i % 2 ? 1 : -1) * (320 + (i * 53) % 180), y: -(260 + (i * 37) % 160), r: (i % 2 ? 1 : -1) * (12 + (i * 7) % 14) }));
    const rest = items.map((_, i) => [-1.6, 1.2, -0.8, 1.7, -1.2, 0.9, -1.8, 1.4][i % 8]);
    const STEP = 0.8 / N, DUR = 0.17;
    const clamp = (v) => Math.min(1, Math.max(0, v));
    const back = (u) => { const c = 1.5, v = u - 1; return 1 + (c + 1) * v * v * v + c * v * v; };   // overshoots, then settles
    let queued = false, last = -2;
    const apply = () => {
      queued = false;
      const r = pin.getBoundingClientRect();
      const on = r.height > innerHeight * 1.4 && matchMedia("(min-width: 62rem) and (min-height: 40rem)").matches;
      pin.classList.toggle("is-reel", on);
      if (!on) { items.forEach((it) => { it.style.transform = ""; it.style.opacity = ""; it.style.pointerEvents = ""; it.classList.remove("is-spot"); }); last = -2; return; }
      const P = clamp(-r.top / (r.height - innerHeight));
      let cur = -1;
      items.forEach((it, i) => {
        const u = clamp((P - i * STEP) / DUR), e = back(u), f = from[i];
        if (u > 0) cur = i;
        it.style.opacity = clamp(u * 3).toFixed(2);
        it.style.pointerEvents = u >= 1 ? "" : "none";
        it.style.transform = `translate(${(f.x * (1 - e)).toFixed(1)}px, ${(f.y * (1 - e)).toFixed(1)}px) rotate(${(f.r * (1 - e) + rest[i] * e).toFixed(2)}deg) scale(${(0.55 + 0.45 * e).toFixed(3)})`;
        it.classList.toggle("is-spot", i === cur && P < 0.995 && u >= 1);
      });
      items.forEach((it, i) => it.classList.toggle("is-spot", i === cur && cur >= 0 && P - cur * STEP > DUR * 0.6 && (cur === N - 1 || P - (cur + 1) * STEP < 0)));
      if (cur !== last) {
        last = cur;
        cEl.textContent = cur < 0 ? "Scroll" : `${String(cur + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;
        pEl.textContent = cur < 0 ? "Away from the screen" : items[cur].dataset.stop || "";
        kEl.textContent = cur < 0 ? "the photos drop in as you scroll" : caps[cur];
        hud.classList.remove("is-pop"); void hud.offsetWidth; hud.classList.add("is-pop");
      }
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    onScroll();
  }

  // Contact: the guide arrives, turns to the visitor and waves goodbye.
  function initGoodbye() {
    const inner = $("#contact .rx-contact__inner");
    if (!inner) return;
    const m = makeMan({ suit: false });
    const box = document.createElement("div");
    box.className = "goodbye";
    box.setAttribute("aria-hidden", "true");
    m.svg.setAttribute("width", "250"); m.svg.setAttribute("height", "225");
    box.append(m.svg);
    box.insertAdjacentHTML("beforeend", '<span class="goodbye__bubble">Bye! Thanks for stopping by.</span>');
    inner.appendChild(box);
    const draw = (ph, face, wave, w, x) => { m.pose(ph, face, 0, 0, w, { wave }); m.svg.style.transform = `translateX(${x.toFixed(1)}px)`; };
    draw(0, 1, 0, 0, 0);
    if (reduceMotion || !("IntersectionObserver" in window)) { box.classList.add("is-on", "is-bye"); draw(0, 1, 1, 0, 0); return; }
    m.svg.style.opacity = "0";
    let raf = 0, t0 = 0, done = false;
    const WALK = 1300, FROM = 520;
    const step = (now) => {
      raf = requestAnimationFrame(step);
      if (!t0) t0 = now;
      const t = now - t0;
      if (t < WALK) {
        const u = t / WALK, e = 1 - Math.pow(1 - u, 1.6);
        draw(t / 85, 0, 0, 0, FROM * (1 - e));
      } else {
        const k = (t - WALK) / 1000, turn = Math.min(1, k / 0.3), wave = Math.min(1, Math.max(0, (k - 0.2) / 0.25));
        draw(0, turn, wave, k * 3.2, 0);
        if (wave > 0.5 && !box.classList.contains("is-bye")) box.classList.add("is-bye");
      }
    };
    new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) {
        if (!done) { done = true; t0 = 0; m.svg.style.opacity = "1"; box.classList.add("is-on"); }
        if (!raf) raf = requestAnimationFrame(step);
      } else { cancelAnimationFrame(raf); raf = 0; }
    }), { threshold: 0.35 }).observe(inner);
  }

  initProgress();
  initNav();
  initSideMenu();
  initHeroStage();
  initGame();
  initCounters();
  initJourney();
  initStory();
  initCases();
  initMethod();
  initToolkit();
  initFlips();
  initViews();
  initTilt();
  initSpotlight();
  initPortraitSwap();
  initPillars();
  initFlow();
  initGallery();
  initSamples();
  initPosterIntro();
  initStory();
  initTour();
  initFixCards();
  initCelebrate();
  // initPresenter(); // turned off: the suited man beside the keynote card
  initReel();
  initGoodbye();
  initGuide();
})();
