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
    const chapters = $$(".chapter", root);
    const road = $(".road__asphalt", root);
    const stopDots = $$(".road__stop", root);
    const walker = $("[data-walker]", root);
    const flip = $("[data-walker-flip]", root);
    const roadLabel = $("[data-road-label]", root);
    const part = (name) => $(`[data-w=${name}]`, walker);
    const place = $("[data-journey-place]", root);
    const question = $("[data-journey-question]", root);
    const total = road.getTotalLength();

    // What the walker carries on the way to each stop
    const CARRY = { 1: ["de"], 2: ["zf", "hannover"], 3: ["srh"], 4: ["tesla"], 5: ["in", "ubereats"] };
    const BADGE_W = { de: 34, in: 34, zf: 34, srh: 34, tesla: 34, ubereats: 34, hannover: 64 };
    const placard = $("[data-placard]", root);
    const placardItems = $("[data-placard-items]", placard);
    let placardFor = -1;
    let current = -1;

    // Path length at each stop, found by walking the road once.
    const stopAt = [0];
    for (let L = 0, k = 1; L <= total && k < stopDots.length; L++) {
      const pt = road.getPointAtLength(L);
      if (Math.hypot(pt.x - stopDots[k].cx.baseVal.value, pt.y - stopDots[k].cy.baseVal.value) < 1.5) stopAt[k++] = L;
    }
    while (stopAt.length < stopDots.length) stopAt.push(total);

    const setLine = (name, x1, y1, x2, y2) => {
      const e = part(name);
      e.setAttribute("x1", x1); e.setAttribute("y1", y1);
      e.setAttribute("x2", x2); e.setAttribute("y2", y2);
    };

    // Stick figure with its feet at (0,0); `ph` is the walk phase in radians.
    const pose = (ph) => {
      const hip = -18, shoulder = -33, s = Math.sin(ph), bob = Math.abs(Math.cos(ph)) * 1.5;
      const foot = (a) => [Math.sin(a) * 13, hip + Math.cos(a) * 18];
      const f = foot(s * 0.6), b = foot(-s * 0.6);
      setLine("legF", 0, hip - bob, f[0], f[1]);
      setLine("legB", 0, hip - bob, b[0], b[1]);
      setLine("body", 0, hip - bob, 0, shoulder - bob);
      setLine("armF", 0, shoulder - bob + 2, -s * 9, shoulder + 12 - bob);
      setLine("armB", 0, shoulder - bob + 2, s * 9, shoulder + 12 - bob);
      part("head").setAttribute("cx", 0);
      part("head").setAttribute("cy", shoulder - 7 - bob);
    };

    const activate = (i) => {
      if (i === current) return;
      current = i;
      chapters.forEach((c, k) => c.classList.toggle("is-active", k === i));
      stopDots.forEach((s, k) => {
        s.classList.toggle("is-reached", k <= i);
        s.classList.toggle("is-current", k === i);
      });
      roadLabel.textContent = stopDots[i].dataset.name;
      place.textContent = chapters[i].dataset.place;
      question.textContent = `“${chapters[i].dataset.question}”`;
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

    // Where the walker is: how far the middle of the screen has travelled between chapter centres.
    const update = () => {
      const mid = innerHeight / 2;
      const centres = chapters.map((c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2; });
      let i = 0;
      while (i < centres.length - 1 && centres[i + 1] <= mid) i++;
      const next = Math.min(i + 1, centres.length - 1);
      const span = centres[next] - centres[i];
      const frac = span > 0 ? Math.min(1, Math.max(0, (mid - centres[i]) / span)) : 0;
      const L = mid < centres[0] ? 0 : stopAt[i] + (stopAt[next] - stopAt[i]) * frac;

      const pos = road.getPointAtLength(L);
      const dir = road.getPointAtLength(Math.min(total, L + 2)).x - road.getPointAtLength(Math.max(0, L - 2)).x >= 0 ? 1 : -1;
      walker.setAttribute("transform", `translate(${pos.x},${pos.y})`);
      flip.setAttribute("transform", `scale(${dir * 1.3},1.3)`);
      walker.querySelector(".walker__shadow").setAttribute("cx", 0);
      pose(L / 9);

      // Carry the next stop's flag or logo while walking towards it; fade it in and out at the stops
      const travelling = next > i && mid >= centres[0];
      setPlacard(travelling ? next : -1);
      const fade = travelling && CARRY[next] ? Math.min(1, frac / 0.12, (1 - frac) / 0.12) : 0;
      placard.setAttribute("opacity", Math.max(0, fade).toFixed(2));

      // The single label rides beside the walker, on whichever side has room.
      roadLabel.setAttribute("x", Math.min(450, Math.max(70, pos.x)));
      roadLabel.setAttribute("y", 170);
      roadLabel.setAttribute("text-anchor", "middle");

      activate(Math.round(Math.min(stopAt.length - 1, Math.max(0, i + (frac > 0.5 ? 1 : 0)))));
    };

    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; update(); });
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    update();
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

  function initMethod() {
    const root = $("[data-method]");
    if (!root) return;
    const buttons = $$("[data-q]", root);
    const texts = $$(".step p", root);
    const steps = $$(".step", root);
    METHOD_ANSWERS[0] = texts.map((p) => p.textContent);

    buttons.forEach((button) => button.addEventListener("click", () => {
      const q = Number(button.dataset.q);
      buttons.forEach((b) => {
        const on = b === button;
        b.classList.toggle("is-selected", on);
        b.setAttribute("aria-pressed", String(on));
      });
      texts.forEach((p, k) => { p.textContent = METHOD_ANSWERS[q][k]; });
      if (reduceMotion) return;
      steps.forEach((s, k) => {
        s.classList.remove("is-refresh");
        void s.offsetWidth; // restart the fade so each change is visible
        s.style.animationDelay = `${k * 60}ms`;
        s.classList.add("is-refresh");
      });
    }));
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

  initProgress();
  initNav();
  initSideMenu();
  initHeroStage();
  initGame();
  initCounters();
  initJourney();
  initCases();
  initMethod();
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
})();
