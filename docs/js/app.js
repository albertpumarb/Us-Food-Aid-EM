/* ==========================================================================
   Food aid & conflict: interactive page logic.
   All numbers come from data/results.json, written by problem_set_4/build_data.py.
   Sections: helpers · page chrome · globe · harvest lottery chart ·
             coefficient chart + table · calculator · quizzes
   ========================================================================== */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const fmt = {
    int: d3.format(","),
    pct0: d3.format(".0%"),
    pct1: d3.format(".1%"),
    b5: (x) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(5),
    signed: (x, digits) => (x < 0 ? "−" : "+") + Math.abs(x).toFixed(digits),
    plain: (x, digits) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(digits),
  };

  /* ---------------------------------------------------------------- tooltip */
  const tip = document.createElement("div");
  tip.className = "tooltip";
  tip.setAttribute("role", "status");
  document.body.appendChild(tip);
  function showTip(html, x, y) {
    tip.innerHTML = html;
    tip.classList.add("on");
    const r = tip.getBoundingClientRect();
    let left = x + 16, top = y + 16;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 16;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - 16;
    tip.style.left = Math.max(8, left) + "px";
    tip.style.top = Math.max(8, top) + "px";
  }
  function hideTip() { tip.classList.remove("on"); }

  /* ------------------------------------------------------------ page chrome */
  function styleRange(input) {
    const paint = () => {
      const p = ((input.value - input.min) / (input.max - input.min)) * 100;
      input.style.setProperty("--fill", p + "%");
    };
    input.addEventListener("input", paint);
    paint();
    return paint;
  }
  const rangePainters = new Map($$('input[type="range"]').map((el) => [el, styleRange(el)]));
  const repaint = (el) => rangePainters.get(el)();

  function initChrome() {
    // Reveal on scroll
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$(".reveal").forEach((el) => io.observe(el));

    // Pages: each .view is one page, chosen by the #hash in the address
    const nav = $("#nav"), bar = $("#progressBar");
    const views = $$(".view"), links = $$("#tabs a");
    function show(hash) {
      let id = (hash || "").replace("#", "") || "overview", scrollTarget = null;
      let view = views.find((v) => v.id === id);
      if (!view) {                                    // a #anchor inside one of the pages
        scrollTarget = document.getElementById(id);
        view = scrollTarget ? scrollTarget.closest(".view") : views[0];
        if (!scrollTarget) id = view.id;
      }
      views.forEach((v) => { v.hidden = v !== view; });
      const exact = links.some((a) => a.getAttribute("href") === "#" + id);
      links.forEach((a) => {
        const on = exact ? a.getAttribute("href") === "#" + id : a.dataset.view === view.id;
        a.classList.toggle("active", on);
        if (on) { a.setAttribute("aria-current", "page"); a.scrollIntoView({ block: "nearest", inline: "center" }); } else a.removeAttribute("aria-current");
      });
      bar.style.width = (views.indexOf(view) / (views.length - 1)) * 100 + "%";
      if (scrollTarget) scrollTarget.scrollIntoView(); else window.scrollTo(0, 0);
      document.dispatchEvent(new CustomEvent("viewchange", { detail: view.id }));
    }
    window.addEventListener("hashchange", () => show(location.hash));
    document.addEventListener("click", (ev) => {      // same-hash clicks still navigate
      const a = ev.target.closest('a[href^="#"]');
      if (a && a.getAttribute("href") === location.hash) show(location.hash);
    });
    show(location.hash);
    window.addEventListener("scroll", () => nav.classList.toggle("scrolled", window.scrollY > 30), { passive: true });

    // Gentle 3D tilt on selected cards (pointer devices only)
    if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
      $$(".tilt").forEach((card) => {
        card.addEventListener("pointermove", (ev) => {
          const r = card.getBoundingClientRect();
          const px = (ev.clientX - r.left) / r.width - 0.5, py = (ev.clientY - r.top) / r.height - 0.5;
          card.style.transition = "transform 0.1s";
          card.style.transform = `perspective(1400px) rotateX(${(-py * 3).toFixed(2)}deg) rotateY(${(px * 3).toFixed(2)}deg)`;
        });
        card.addEventListener("pointerleave", () => { card.style.transition = "transform 0.6s"; card.style.transform = ""; });
      });
    }

    // Abstract tabs
    const tabs = [$("#tabPlain"), $("#tabOriginal")];
    tabs.forEach((tab) => tab.addEventListener("click", () => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", on);
        $("#" + t.getAttribute("aria-controls")).hidden = !on;
      });
    }));

    initStars();
  }

  function initStars() {
    const c = $("#stars"), ctx = c.getContext("2d");
    let stars = [];
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((window.innerWidth * window.innerHeight) / 9000);
      const rnd = d3.randomLcg(7);
      stars = d3.range(n).map(() => ({ x: rnd(), y: rnd(), r: rnd() * 1.1 + 0.2, a: rnd() * 0.5 + 0.12, depth: rnd() * 0.12 + 0.02 }));
      draw();
    }
    function draw() {
      const w = window.innerWidth, h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      stars.forEach((s) => {
        const y = (((s.y * h - window.scrollY * s.depth) % h) + h) % h;
        ctx.globalAlpha = s.a; ctx.fillStyle = "#cfd8ea";
        ctx.beginPath(); ctx.arc(s.x * w, y, s.r, 0, 6.283); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    window.addEventListener("resize", resize);
    if (!reduceMotion) window.addEventListener("scroll", () => requestAnimationFrame(draw), { passive: true });
    resize();
  }

  /* ================================================================== GLOBE */
  function initGlobe(R, world) {
    const canvas = $("#globe"), ctx = canvas.getContext("2d");
    const slider = $("#yearSlider"), yearOut = $("#yearOut"), caption = $("#globeCaption"), playBtn = $("#playBtn");
    const features = topojson.feature(world, world.objects.countries).features;
    const borders = topojson.mesh(world, world.objects.countries, (a, b) => a !== b);
    const byId = new Map(R.countries.map((c) => [c.id, c]));
    R.countries.forEach((c) => { c.byYear = new Map(c.years.map((y, i) => [y, { conflict: c.conflict[i], aid: c.aid[i] }])); });
    const US_ID = "840", ORIGIN = [-98.5, 39];           // US wheat belt (Kansas)
    const ramp = d3.interpolateRgbBasis(["#161d2e", "#232f73", "#3a55dc", "#9aabff"]);
    const graticule = d3.geoGraticule10();
    const projection = d3.geoOrthographic().clipAngle(90).precision(0.4);
    const path = d3.geoPath(projection, ctx);
    const DEG = Math.PI / 180;

    const state = { year: 1971, rot: [40, -18], fade: 1, intro: null, spin: 1, outro: 0, playing: !reduceMotion, dragging: false, lastInteract: 0, size: 0, radius: 0, visible: true, hover: null };

    function resize() {
      const box = canvas.getBoundingClientRect();
      const size = Math.max(200, Math.min(box.width, box.height || box.width));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = box.width * dpr; canvas.height = box.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.w = box.width; state.h = box.height; state.size = size;
      state.radius = size * 0.4;
      projection.scale(state.radius).translate([box.width / 2, box.height / 2]);
    }

    // Project a lon/lat point lifted above the surface by `lift` (share of the radius).
    function lifted(lonlat, lift) {
      const rotate = d3.geoRotation(projection.rotate());
      const [l, p] = rotate(lonlat).map((d) => d * DEG);
      const k = state.radius * (1 + lift);
      const x = k * Math.cos(p) * Math.sin(l), y = -k * Math.sin(p) * Math.cos(0), z = Math.cos(p) * Math.cos(l);
      const front = z > 0 || Math.hypot(x, y) > state.radius;
      return [state.w / 2 + x, state.h / 2 + y, front];
    }

    function yearStats(year) {
      let tons = 0, recipients = 0, conflicts = 0, present = 0;
      R.countries.forEach((c) => {
        const d = c.byYear.get(year);
        if (!d) return;
        present++; tons += d.aid; if (d.aid > 0) recipients++; if (d.conflict) conflicts++;
      });
      return { tons, recipients, conflicts, present };
    }

    function setYear(y, fromUser) {
      state.year = y; slider.value = y; repaint(slider); yearOut.textContent = y;
      const s = yearStats(y);
      const harvest = R.harvest_prev_year[y];
      caption.innerHTML = `The ${y - 1} US harvest was <b>${harvest.toFixed(0)} million tons</b>. In ${y}, the US shipped ` +
        `<b>${(s.tons / 1000).toFixed(1)} million tons</b> of wheat aid to <b>${s.recipients}</b> of the countries in our data. ` +
        `<b>${s.conflicts}</b> of ${s.present} countries in the data were in civil conflict.`;
      if (fromUser) setPlaying(false);
    }
    function setPlaying(on) {
      state.playing = on;
      playBtn.setAttribute("aria-pressed", on);
      playBtn.setAttribute("aria-label", on ? "Pause the animation" : "Play through the years");
    }

    function drawBase() {
      const { w, h, radius } = state, cx = w / 2, cy = h / 2;
      // Atmosphere glow
      const glow = ctx.createRadialGradient(cx, cy, radius * 0.96, cx, cy, radius * 1.22);
      glow.addColorStop(0, "rgba(67, 97, 238, 0.55)"); glow.addColorStop(0.4, "rgba(67, 97, 238, 0.14)"); glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, radius * 1.22, 0, 6.283); ctx.fill();

      // Ocean
      const sea = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.4, radius * 0.05, cx, cy, radius);
      sea.addColorStop(0, "#141c2c"); sea.addColorStop(1, "#080b10");
      ctx.fillStyle = sea; ctx.beginPath(); path({ type: "Sphere" }); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.045)"; ctx.lineWidth = 0.6; ctx.beginPath(); path(graticule); ctx.stroke();

      // Countries
      features.forEach((f) => {
        const c = byId.get(f.id);
        ctx.beginPath(); path(f);
        ctx.fillStyle = c ? ramp(Math.pow(c.regularity, 0.8)) : (f.id === US_ID ? "#3b4452" : "#131922");
        if (state.hover === f.id) ctx.fillStyle = d3.color(ctx.fillStyle).brighter(0.7).formatRgb();
        ctx.fill();
      });
      ctx.strokeStyle = "rgba(11, 15, 20, 0.9)"; ctx.lineWidth = 0.7; ctx.beginPath(); path(borders); ctx.stroke();
      const us = features.find((f) => f.id === US_ID);
      if (us) { ctx.strokeStyle = "rgba(192, 255, 62, 0.9)"; ctx.lineWidth = 1.1; ctx.beginPath(); path(us); ctx.stroke(); }
    }

    // Intro progress (0..1 per layer); null = fully shown
    const ease = (u) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
    // Three regular recipients in different regions, for the opening arcs
    const introTargets = ["Haiti", "Ethiopia", "Bangladesh"].map((n) => R.countries.find((c) => c.name === n))
      .filter(Boolean);
    function arcPath(dest, upto, alpha, width) {
      const interp = d3.geoInterpolate(ORIGIN, dest), dist = d3.geoDistance(ORIGIN, dest);
      const height = 0.06 + 0.14 * (dist / Math.PI), steps = 48;
      ctx.strokeStyle = `rgba(192, 255, 62, ${alpha})`; ctx.lineWidth = width; ctx.lineCap = "round";
      ctx.beginPath();
      let pen = false, tip = null;
      const n = Math.floor(steps * upto);
      for (let s = 0; s <= n + 1; s++) {
        const u = Math.min(s / steps, upto);
        const [x, y, front] = lifted(interp(u), height * Math.sin(Math.PI * u));
        if (!front) { pen = false; continue; }
        if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        pen = true; tip = [x, y];
      }
      ctx.stroke();
      return tip;
    }
    function drawIntro(t) {
      const I = state.intro, { w, h, radius } = state, cx = w / 2, cy = h / 2;
      if (I.land > 0) { ctx.globalAlpha = ease(I.land); drawBase(); ctx.globalAlpha = 1; }
      if (I.rim > 0) {
        ctx.strokeStyle = "rgba(127, 149, 255, 0.7)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * ease(I.rim)); ctx.stroke();
      }
      introTargets.forEach((c, k) => {
        const u = ease(I.arcs * 1.6 - k * 0.3);
        if (u <= 0) return;
        const tip = arcPath([c.lng, c.lat], u, 0.85, 1.6);
        if (tip) { ctx.fillStyle = "rgba(240, 255, 200, 0.95)"; ctx.beginPath(); ctx.arc(tip[0], tip[1], 1.8 + 0.6 * u, 0, 6.283); ctx.fill(); }
      });
      if (I.grain > 0) { // the single grain: appears at the centre, settles on the US wheat belt
        const [kx, ky] = projection(ORIGIN), m = ease(I.settle);
        const x = cx + (kx - cx) * m, y = cy + (ky - cy) * m;
        const r = 3.2 + (1 - m) * 1.6;
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
        halo.addColorStop(0, `rgba(192, 255, 62, ${0.35 * I.grain})`); halo.addColorStop(1, "rgba(192, 255, 62, 0)");
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 6, 0, 6.283); ctx.fill();
        ctx.fillStyle = `rgba(192, 255, 62, ${I.grain})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      }
    }

    function draw(t) {
      const { w, h, radius } = state, cx = w / 2, cy = h / 2;
      projection.rotate([state.rot[0], state.rot[1]]);
      ctx.clearRect(0, 0, w, h);
      if (state.intro) { drawIntro(t); return; }

      drawBase();

      // Rim light
      ctx.strokeStyle = "rgba(127, 149, 255, 0.45)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, radius, 0, 6.283); ctx.stroke();

      // Shipments (lifted arcs) and conflicts; the whole layer fades when the year changes
      const center = [-state.rot[0], -state.rot[1]];
      const seconds = t / 1000;
      ctx.lineCap = "round";
      ctx.globalAlpha = state.fade;
      R.countries.forEach((c, i) => {
        const d = c.byYear.get(state.year);
        if (!d) return;
        const dest = [c.lng, c.lat];
        const destFront = d3.geoDistance(center, dest) < Math.PI / 2 - 0.05;
        if (d.aid > 0) {
          const interp = d3.geoInterpolate(ORIGIN, dest);
          const dist = d3.geoDistance(ORIGIN, dest);
          const height = 0.06 + 0.14 * (dist / Math.PI);
          const strength = Math.min(1, Math.sqrt(d.aid / 400));
          const steps = 36;
          ctx.strokeStyle = `rgba(192, 255, 62, ${0.14 + 0.55 * strength})`;
          ctx.lineWidth = 0.5 + 2.3 * strength;
          ctx.beginPath();
          let pen = false;
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const [x, y, front] = lifted(interp(u), height * Math.sin(Math.PI * u));
            if (!front) { pen = false; continue; }
            if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            pen = true;
          }
          ctx.stroke();
          if (destFront) { // landing point: where this shipment arrives
            const [x, y] = projection(dest);
            ctx.fillStyle = `rgba(192, 255, 62, ${0.5 + 0.5 * strength})`;
            ctx.beginPath(); ctx.arc(x, y, 1.6 + 1.2 * strength, 0, 6.283); ctx.fill();
          }
          if (!reduceMotion) { // a grain travelling along the arc
            const u = (seconds * 0.22 + i * 0.137) % 1;
            const [x, y, front] = lifted(interp(u), height * Math.sin(Math.PI * u));
            if (front) { ctx.fillStyle = "rgba(240, 255, 200, 0.95)"; ctx.beginPath(); ctx.arc(x, y, 1.2 + 1.4 * strength, 0, 6.283); ctx.fill(); }
          }
        }
        if (d.conflict && destFront) {
          const [x, y] = projection(dest);
          if (d.aid > 0) { // aid and conflict in the same year: lime ring around the red dot
            ctx.strokeStyle = "rgba(192, 255, 62, 0.95)"; ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.arc(x, y, 6.2, 0, 6.283); ctx.stroke();
          }
          const pulse = reduceMotion ? 0.5 : (seconds * 0.7 + i * 0.31) % 1;
          ctx.strokeStyle = `rgba(255, 107, 107, ${0.7 * (1 - pulse)})`; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(x, y, 3.5 + pulse * 9, 0, 6.283); ctx.stroke();
          ctx.fillStyle = "#ff6b6b"; ctx.strokeStyle = "rgba(11,15,20,0.9)"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 6.283); ctx.fill(); ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
      if (state.outro > 0) introTargets.forEach((c) => arcPath([c.lng, c.lat], 1, 0.85 * state.outro, 1.6));
      // Origin marker
      if (d3.geoDistance(center, ORIGIN) < Math.PI / 2) {
        const [x, y] = projection(ORIGIN);
        ctx.fillStyle = "#c0ff3e"; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.283); ctx.fill();
        ctx.font = "600 11px Inter, sans-serif"; ctx.fillStyle = `rgba(244, 255, 246, ${0.9 * Math.min(1, state.fade + (state.spin >= 1 ? 1 : 0))})`; ctx.textAlign = "center";
        ctx.fillText("US wheat belt", x, y - 9);
      }
    }

    // Animation loop
    let last = performance.now(), yearClock = 0;
    function frame(t) {
      const dt = Math.min(64, t - last); last = t;
      if (state.visible) {
        if (!state.intro) state.spin = Math.min(1, state.spin + dt / 2500);   // ease into rotation
        state.outro = Math.max(0, state.outro - dt / 900);
        if (!state.dragging && !reduceMotion && !state.intro && t - state.lastInteract > 2500) state.rot[0] += dt * 0.0045 * state.spin * state.spin;
        if (state.intro && state.introT0 != null) {   // opening timeline, in ms after "Tap to enter"
          const e = t - state.introT0, I = state.intro, cl = (u) => Math.min(1, Math.max(0, u));
          I.grain = cl(e / 450); I.rim = cl((e - 350) / 950); I.land = cl((e - 850) / 850);
          I.settle = cl((e - 1150) / 700); I.arcs = cl((e - 1700) / 900);
          if (e > 2900) { state.intro = null; state.fade = 0; state.outro = 1; yearClock = 0; }
        }
        if (state.playing && !state.intro) {
          yearClock += dt;
          if (yearClock > 3000) { yearClock = 0; setYear(state.year >= 2006 ? 1971 : state.year + 1, false); }
          state.fade = Math.min(state.fade + dt / (state.spin < 1 ? 900 : 450), yearClock > 2650 ? (3000 - yearClock) / 350 : 1);
        } else state.fade = Math.min(1, state.fade + dt / 900);
        draw(t);
      }
      requestAnimationFrame(frame);
    }

    // Interaction
    let start = null;
    canvas.addEventListener("pointerdown", (ev) => {
      state.dragging = true; start = { x: ev.clientX, y: ev.clientY, rot: state.rot.slice() };
      canvas.setPointerCapture(ev.pointerId); hideTip();
    });
    canvas.addEventListener("pointermove", (ev) => {
      state.lastInteract = performance.now();
      if (state.dragging && start) {
        const k = 75 / state.radius;
        state.rot[0] = start.rot[0] + (ev.clientX - start.x) * k;
        state.rot[1] = Math.max(-60, Math.min(60, start.rot[1] - (ev.clientY - start.y) * k));
        return;
      }
      const box = canvas.getBoundingClientRect();
      const ll = projection.invert([ev.clientX - box.left, ev.clientY - box.top]);
      const dx = ev.clientX - box.left - state.w / 2, dy = ev.clientY - box.top - state.h / 2;
      let hit = null;
      if (ll && Math.hypot(dx, dy) <= state.radius) hit = features.find((f) => (byId.has(f.id) || f.id === US_ID) && d3.geoContains(f, ll));
      state.hover = hit ? hit.id : null;
      if (!hit) { hideTip(); return; }
      if (hit.id === US_ID) { showTip("<b>United States</b>The donor. Wheat aid is bought from US farmers and shipped abroad.", ev.clientX, ev.clientY); return; }
      const c = byId.get(hit.id), d = c.byYear.get(state.year);
      const body = d
        ? `Wheat aid in ${state.year}: <span class="v">${d.aid > 0 ? fmt.int(Math.round(d.aid * 1000)) + " tons" : "none"}</span><br>` +
          `Civil conflict in ${state.year}: <span class="v">${d.conflict ? "yes" : "no"}</span>`
        : `No data for ${state.year}`;
      showTip(`<b>${c.name}</b>Gets US food aid in <span class="v">${fmt.pct0(c.regularity)}</span> of years<br>${body}`, ev.clientX, ev.clientY);
    });
    const endDrag = () => { state.dragging = false; start = null; state.lastInteract = performance.now(); };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", () => { state.hover = null; hideTip(); });
    slider.addEventListener("input", () => setYear(+slider.value, true));
    playBtn.addEventListener("click", () => setPlaying(!state.playing));
    new IntersectionObserver((e) => { state.visible = e[0].isIntersecting; }, { threshold: 0.02 }).observe(canvas);
    window.addEventListener("resize", () => { resize(); draw(performance.now()); });
    document.addEventListener("viewchange", (ev) => { if (ev.detail === "overview") { resize(); draw(performance.now()); } });

    resize(); setYear(1971, false); setPlaying(state.playing);
    if (document.documentElement.classList.contains("intro-on") && !reduceMotion)
      { state.intro = { grain: 0, rim: 0, land: 0, settle: 0, arcs: 0 }; state.spin = 0; }
    draw(0);
    requestAnimationFrame(frame);
    return {
      playIntro() { if (state.intro) { last = performance.now(); state.introT0 = last; } },
      skipIntro() { state.intro = null; state.fade = 1; },
    };
  }


  /* =================================================== STEP 1: SIMULATOR */
  // Made-up data that shows how feedback from war to aid distorts a simple comparison.
  function initSim() {
    const TRUE = 0.25, N = 220;
    const block = $("#simBlock"), attract = $("#simAttract");
    const rnd = d3.randomNormal.source(d3.randomLcg(42))(0, 1);
    const base = d3.range(N).map(() => ({ u: rnd(), e1: rnd(), e2: rnd() }));   // u = how much war pressure a country-year has
    const W = 520, H = 380, M = { top: 28, right: 16, bottom: 46, left: 50 };
    const x = d3.scaleLinear().domain([0, 60]).range([M.left, W - M.right]);
    const y = d3.scaleLinear().domain([0, 40]).range([H - M.bottom, M.top]);
    const svg = d3.select("#simChart").append("svg").attr("class", "chart").attr("viewBox", `0 0 ${W} ${H}`)
      .attr("role", "img").attr("aria-label", "Illustration with made-up data: conflict risk against wheat aid, with the true effect and the simple comparison as two lines");
    svg.append("g").attr("class", "grid").selectAll("line").data(y.ticks(4)).join("line").attr("x1", M.left).attr("x2", W - M.right).attr("y1", (d) => y(d)).attr("y2", (d) => y(d));
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).ticks(6).tickSize(4).tickPadding(7));
    svg.append("g").attr("class", "axis").attr("transform", `translate(${M.left},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((d) => d + "%").tickSize(0).tickPadding(8)).call((s) => s.select(".domain").remove());
    svg.append("text").attr("class", "axis-title").attr("x", (M.left + W - M.right) / 2).attr("y", H - 6).attr("text-anchor", "middle").text("Wheat aid received (1,000 tons)");
    svg.append("text").attr("class", "axis-title").attr("x", 4).attr("y", 12).text("Chance of civil conflict");
    svg.append("text").attr("class", "axis-title").attr("x", W - M.right).attr("y", 12).attr("text-anchor", "end").text("Illustration with made-up data");
    const dots = svg.append("g").selectAll("circle").data(base).join("circle").attr("class", "sim-dot").attr("r", 3.2);
    const trueLine = svg.append("line").attr("class", "fit").attr("stroke", css("--accent")).attr("stroke-dasharray", "7 6");
    const naiveLine = svg.append("line").attr("class", "fit").attr("stroke", "#fff").attr("stroke-width", 3);
    const word = (v) => (v < 15 ? "off" : v < 45 ? "weak" : v < 75 ? "strong" : "very strong");

    function render(animate) {
      const b = +block.value / 100, a = +attract.value / 100;
      const pts = base.map((d) => {
        const aid = Math.max(0, Math.min(60, 30 + (a - b) * 9 * d.u + 8 * d.e1));
        return { x: aid, y: Math.max(0, Math.min(40, 18 + 5 * d.u + TRUE * (aid - 30) + 2.5 * d.e2)) };
      });
      const mx = d3.mean(pts, (d) => d.x), my = d3.mean(pts, (d) => d.y);
      // What a regression of conflict on aid converges to in this made-up world (omitted variable bias formula)
      const d = (a - b) * 9, slope = TRUE + (5 * d) / (d * d + 64);
      const dur = animate && !reduceMotion ? 250 : 0;
      dots.data(pts).transition().duration(dur).attr("cx", (d) => x(d.x)).attr("cy", (d) => y(d.y));
      const line = (sel, s) => sel.transition().duration(dur).attr("x1", x(4)).attr("x2", x(56)).attr("y1", y(my + s * (4 - mx))).attr("y2", y(my + s * (56 - mx)));
      line(trueLine, TRUE); line(naiveLine, slope);
      $("#simNaive").textContent = Math.abs(slope) < 0.005 ? "0.00" : fmt.signed(slope, 2);
      $("#blockOut").textContent = word(+block.value); $("#attractOut").textContent = word(+attract.value);
      const gap = slope - TRUE;
      $("#simRead").innerHTML = +block.value < 15 && +attract.value < 15
        ? "<b>War does not touch aid.</b> Only in this world is the simple comparison right. Reality is rarely this kind."
        : Math.abs(gap) < 0.04
        ? "<b>The two forces cancel.</b> Only then does the simple comparison show the true effect, and nobody can know that from the data alone."
        : slope < -0.04 ? "<b>Aid now looks like it prevents conflict.</b> Countries at war receive less aid, so low aid and high conflict go together."
        : slope < 0.06 ? "<b>Aid looks harmless.</b> Blocked deliveries hide its true effect. This is what the real data look like."
        : gap < 0 ? "<b>The effect looks smaller than it is.</b> Blocked deliveries hide part of it."
        : "<b>The effect looks bigger than it is.</b> Aid flows to places that are already in trouble.";
    }
    block.addEventListener("input", () => render(true));
    attract.addEventListener("input", () => render(true));
    $("#simTrue").textContent = fmt.signed(TRUE, 2);
    render(false);
  }

  /* ======================================================== HARVEST LOTTERY */
  function initLottery(R) {
    const root = d3.select("#lotteryChart");
    const thr = $("#thr"), thrOut = $("#thrOut"), yrFrom = $("#yrFrom"), yrTo = $("#yrTo"), yrOut = $("#yrOut"), read = $("#lotteryRead");
    const W = 520, H = 330, M = { top: 14, right: 16, bottom: 44, left: 46 };
    const groups = [
      { key: "irregular", label: "Irregular recipients", color: css("--blue") },
      { key: "regular", label: "Regular recipients", color: css("--accent") },
    ];
    const harvest = R.harvest_prev_year;
    const xs = Object.values(harvest);
    const x = d3.scaleLinear().domain([Math.floor(d3.min(xs) / 5) * 5, Math.ceil(d3.max(xs) / 5) * 5]).range([M.left, W - M.right]);
    const y = d3.scaleLinear().range([H - M.bottom, M.top]);

    const panels = root.selectAll("div").data(groups).join("div");
    panels.append("p").attr("class", "panel-title").html((g) => `<i style="background:${g.color}"></i><span>${g.label}</span>`);
    panels.append("p").attr("class", "panel-sub");
    const svgs = panels.append("svg").attr("class", "chart").attr("viewBox", `0 0 ${W} ${H}`)
      .attr("role", "img").attr("aria-label", (g) => `${g.label}: share of countries in civil conflict against last year's US wheat harvest`);
    svgs.append("g").attr("class", "grid");
    svgs.append("g").attr("class", "axis x").attr("transform", `translate(0,${H - M.bottom})`)
      .call(d3.axisBottom(x).ticks(6).tickSize(4).tickPadding(7));
    svgs.append("g").attr("class", "axis y").attr("transform", `translate(${M.left},0)`);
    svgs.append("text").attr("class", "axis-title").attr("x", (M.left + W - M.right) / 2).attr("y", H - 6).attr("text-anchor", "middle")
      .text("Last year's US wheat harvest (million tons)");
    svgs.append("text").attr("class", "axis-title").attr("x", 4).attr("y", 8).text("Share of countries in civil conflict");
    svgs.append("path").attr("class", "fit").attr("stroke", (g) => g.color);
    svgs.append("g").attr("class", "dots");
    svgs.append("text").attr("class", "direct-label slope-label").attr("text-anchor", "end");
    svgs.append("rect").attr("class", "hit").attr("x", M.left).attr("y", M.top).attr("width", W - M.left - M.right).attr("height", H - M.top - M.bottom).attr("fill", "transparent");

    function regress(pts) {
      const n = pts.length, mx = d3.mean(pts, (d) => d.x), my = d3.mean(pts, (d) => d.y);
      const sxx = d3.sum(pts, (d) => (d.x - mx) ** 2), sxy = d3.sum(pts, (d) => (d.x - mx) * (d.y - my));
      if (n < 4 || !sxx) return null;
      const b = sxy / sxx, a = my - b * mx;
      const sse = d3.sum(pts, (d) => (d.y - a - b * d.x) ** 2);
      const se = Math.sqrt(sse / (n - 2) / sxx);
      return { a, b, se, t: b / se, crit: 1.96 + 2.4 / (n - 2), n };
    }

    function compute() {
      const cut = +thr.value / 100, from = +yrFrom.value, to = +yrTo.value;
      const out = {};
      groups.forEach((g) => {
        const members = R.countries.filter((c) => (g.key === "regular" ? c.regularity >= cut : c.regularity < cut));
        const pts = [];
        for (let yr = from; yr <= to; yr++) {
          let n = 0, k = 0;
          members.forEach((c) => { const d = c.byYear.get(yr); if (d) { n++; k += d.conflict; } });
          if (n > 0) pts.push({ year: yr, x: harvest[yr], y: k / n, n, k });
        }
        out[g.key] = { pts, countries: members.length, fit: regress(pts) };
      });
      return out;
    }

    function render(animate) {
      const data = compute();
      const yMax = Math.max(0.3, d3.max(groups, (g) => d3.max(data[g.key].pts, (d) => d.y) || 0));
      y.domain([0, Math.ceil(yMax * 20) / 20 + 0.05]);
      const dur = animate && !reduceMotion ? 350 : 0;

      svgs.each(function (g) {
        const svg = d3.select(this), d = data[g.key];
        svg.select(".axis.y").transition().duration(dur).call(d3.axisLeft(y).ticks(5).tickFormat(fmt.pct0).tickSize(0).tickPadding(8)).call((s) => s.select(".domain").remove());
        svg.select(".grid").selectAll("line").data(y.ticks(5)).join("line").attr("x1", M.left).attr("x2", W - M.right)
          .transition().duration(dur).attr("y1", (v) => y(v)).attr("y2", (v) => y(v));
        svg.select(".dots").selectAll("circle").data(d.pts, (p) => p.year).join(
          (enter) => enter.append("circle").attr("class", "dot").attr("r", 0).attr("fill", g.color).attr("cx", (p) => x(p.x)).attr("cy", (p) => y(p.y)),
          (update) => update, (exit) => exit.transition().duration(dur).attr("r", 0).remove()
        ).transition().duration(dur).attr("r", 5).attr("cx", (p) => x(p.x)).attr("cy", (p) => y(p.y));
        const fit = d.fit, [x0, x1] = x.domain();
        svg.select(".fit").transition().duration(dur).attr("opacity", fit ? 1 : 0)
          .attr("d", fit ? `M${x(x0)},${y(fit.a + fit.b * x0)}L${x(x1)},${y(fit.a + fit.b * x1)}` : null);
        svg.select(".slope-label").attr("x", W - M.right).attr("y", M.top + 10)
          .text(fit ? `${fmt.signed(fit.b * 1000, 1)} percentage points per 10 million tons` : "Too few years to fit a line");
      });
      panels.select(".panel-title span").text((g) => `${g.label} (${data[g.key].countries} countries)`);
      panels.select(".panel-sub").text((g) => g.key === "regular"
        ? `Receive US food aid in at least ${thr.value}% of years`
        : `Receive US food aid in fewer than ${thr.value}% of years`);

      const verdict = (f) => !f ? "cannot be estimated with so few years"
        : Math.abs(f.t) > f.crit ? `<b>${f.b > 0 ? "rises" : "falls"} by ${Math.abs(f.b * 1000).toFixed(1)} percentage points</b> for every extra 10 million tons. This is a raw pattern: it ignores trends and controls, which Step 3 adds`
        : `barely moves (${fmt.signed(f.b * 1000, 1)} percentage points per extra 10 million tons, which is indistinguishable from zero)`;
      read.innerHTML = `<b>What this shows.</b> Among regular recipients, the share of countries in conflict ${verdict(data.regular.fit)}. ` +
        `Among irregular recipients, it ${verdict(data.irregular.fit)}.`;
      thrOut.textContent = thr.value + "%";
      yrOut.textContent = `${yrFrom.value} to ${yrTo.value}`;
      render.data = data;
    }

    svgs.select(".hit").on("pointermove", function (ev, g) {
      const pts = render.data[g.key].pts;
      const [mx, my] = d3.pointer(ev, this.ownerSVGElement);
      const nearest = d3.least(pts, (p) => (x(p.x) - mx) ** 2 + (y(p.y) - my) ** 2);
      const svg = d3.select(this.ownerSVGElement);
      svg.selectAll(".dot").attr("r", (p) => (p === nearest ? 8 : 5));
      if (nearest) showTip(`<b>${nearest.year}</b>Harvest in ${nearest.year - 1}: <span class="v">${nearest.x.toFixed(1)} million tons</span><br>` +
        `In conflict: <span class="v">${nearest.k} of ${nearest.n} countries (${fmt.pct1(nearest.y)})</span>`, ev.clientX, ev.clientY);
    }).on("pointerleave", function () { d3.select(this.ownerSVGElement).selectAll(".dot").attr("r", 5); hideTip(); });

    thr.addEventListener("input", () => render(true));
    yrFrom.addEventListener("input", () => { if (+yrFrom.value > +yrTo.value - 5) { yrFrom.value = +yrTo.value - 5; repaint(yrFrom); } render(true); });
    yrTo.addEventListener("input", () => { if (+yrTo.value < +yrFrom.value + 5) { yrTo.value = +yrFrom.value + 5; repaint(yrTo); } render(true); });
    $("#resetLottery").addEventListener("click", () => {
      thr.value = 30; yrFrom.value = 1971; yrTo.value = 2006; [thr, yrFrom, yrTo].forEach(repaint); render(true);
    });
    render(false);
  }

  /* ============================================== COEFFICIENT CHART + TABLE */
  function initResult(R) {
    const Z = { 90: 1.645, 95: 1.96, 99: 2.576 };
    const SPEC_LABEL = { baseline: "the paper's model", linear_trends: "a trend for each country", quadratic_trends: "a curved trend for each country" };
    const state = { spec: "baseline", ci: 95 };
    const W = 760, H = 272, M = { top: 34, right: 24, bottom: 46, left: 168 };
    const svg = d3.select("#coefChart").append("svg").attr("class", "chart").attr("viewBox", `0 0 ${W} ${H}`)
      .attr("role", "img").attr("aria-label", "Estimated effect of 1,000 tons of wheat aid on the probability of civil conflict, with uncertainty ranges");
    const x = d3.scaleLinear().domain([-0.1, 0.6]).range([M.left, W - M.right]);
    const rows = [
      { key: "ols", label: "Simple comparison", sub: "(OLS)", color: css("--neutral"), y: 82 },
      { key: "iv", label: "Harvest method", sub: "(2SLS)", color: css("--accent"), y: 142 },
    ];
    svg.append("g").attr("class", "grid").selectAll("line").data(x.ticks(7)).join("line")
      .attr("x1", (d) => x(d)).attr("x2", (d) => x(d)).attr("y1", M.top + 14).attr("y2", H - M.bottom);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - M.bottom})`)
      .call(d3.axisBottom(x).ticks(7).tickFormat((d) => (d > 0 ? "+" : d < 0 ? "−" : "") + Math.abs(d).toFixed(1)).tickSize(4).tickPadding(7));
    svg.append("text").attr("class", "axis-title").attr("x", (M.left + W - M.right) / 2).attr("y", H - 6).attr("text-anchor", "middle")
      .text("Change in the chance of civil conflict per 1,000 extra tons of wheat aid (percentage points)");
    svg.append("line").attr("class", "zero-line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", M.top + 4).attr("y2", H - M.bottom);
    svg.append("text").attr("class", "tick-label").attr("x", x(0)).attr("y", M.top - 4).attr("text-anchor", "middle").text("no effect");

    const ghost = svg.append("g").attr("class", "ghost-mark");
    ghost.append("line").attr("class", "whisker").attr("stroke", css("--accent")).attr("y1", 198).attr("y2", 198);
    ghost.append("circle").attr("r", 5).attr("fill", css("--accent")).attr("cy", 198);
    ghost.append("text").attr("class", "direct-sub").attr("y", 202).attr("x", M.left - 18).attr("text-anchor", "end").text("Paper's model, for comparison");

    const g = svg.selectAll("g.row").data(rows).join("g").attr("class", "row");
    g.append("text").attr("class", "direct-label").attr("x", M.left - 18).attr("y", (d) => d.y - 2).attr("text-anchor", "end").text((d) => d.label);
    g.append("text").attr("class", "direct-sub").attr("x", M.left - 18).attr("y", (d) => d.y + 14).attr("text-anchor", "end").text((d) => d.sub);
    g.append("line").attr("class", "whisker").attr("stroke", (d) => d.color).attr("y1", (d) => d.y).attr("y2", (d) => d.y);
    g.append("line").attr("class", "whisker cap lo").attr("stroke", (d) => d.color).attr("y1", (d) => d.y - 6).attr("y2", (d) => d.y + 6);
    g.append("line").attr("class", "whisker cap hi").attr("stroke", (d) => d.color).attr("y1", (d) => d.y - 6).attr("y2", (d) => d.y + 6);
    g.append("circle").attr("class", "dot").attr("r", 8).attr("fill", (d) => d.color).attr("cy", (d) => d.y);
    g.append("text").attr("class", "direct-label value").attr("y", (d) => d.y - 14).attr("text-anchor", "middle");
    g.append("rect").attr("x", M.left).attr("width", W - M.left - M.right).attr("y", (d) => d.y - 22).attr("height", 44).attr("fill", "transparent")
      .on("pointermove", (ev, d) => {
        const e = est(d.key);
        showTip(`<b>${d.label} ${d.sub}</b>Estimate: <span class="v">${fmt.signed(e.b, 3)} points</span><br>` +
          `${state.ci}% range: <span class="v">${fmt.plain(e.lo, 3)} to ${fmt.plain(e.hi, 3)}</span><br>Standard error: <span class="v">${e.se.toFixed(3)}</span>`, ev.clientX, ev.clientY);
      }).on("pointerleave", hideTip);

    function est(key, spec) {
      const e = R.specs[spec || state.spec][key], z = Z[state.ci];
      return { b: e.beta * 100, se: e.se * 100, lo: (e.beta - z * e.se) * 100, hi: (e.beta + z * e.se) * 100 };
    }

    function renderChart(animate) {
      const dur = animate && !reduceMotion ? 450 : 0;
      g.each(function (d) {
        const e = est(d.key), row = d3.select(this).transition().duration(dur);
        row.select(".whisker:not(.cap)").attr("x1", x(e.lo)).attr("x2", x(e.hi));
        row.select(".cap.lo").attr("x1", x(e.lo)).attr("x2", x(e.lo));
        row.select(".cap.hi").attr("x1", x(e.hi)).attr("x2", x(e.hi));
        row.select(".dot").attr("cx", x(e.b));
        row.select(".value").attr("x", x(e.b)).text(fmt.signed(e.b, 3));
      });
      const showGhost = state.spec !== "baseline", b = est("iv", "baseline");
      ghost.style("display", showGhost ? null : "none");
      ghost.select("line").attr("x1", x(b.lo)).attr("x2", x(b.hi));
      ghost.select("circle").attr("cx", x(b.b));

      const iv = est("iv"), f = R.specs[state.spec].first_stage_F;
      const excludes = iv.lo > 0;
      $("#coefRead").innerHTML = `<b>What this shows.</b> With ${SPEC_LABEL[state.spec]}, 1,000 extra tons of wheat aid raise the chance of civil conflict by ` +
        `<b>${iv.b.toFixed(2)} percentage points</b>. The ${state.ci}% uncertainty range runs from ${fmt.plain(iv.lo, 2)} to ${fmt.plain(iv.hi, 2)}, ` +
        (excludes ? "so it stays clear of zero. " : "so at this strict level we cannot rule out that there is no effect. ") +
        `The simple comparison finds essentially nothing. Strength of the harvest lottery (first-stage F): ${f.toFixed(1)}` +
        (f < 10 ? ", below the usual threshold of 10, so read this version with extra care." : ".");
    }

    // Table
    const cols = [
      { key: "published", head: "Published<br>in the paper" },
      { key: "baseline", head: "Our replication<br>(paper's model)" },
      { key: "linear_trends", head: "Our extension:<br>+ country trends" },
      { key: "quadratic_trends", head: "Our extension:<br>+ curved trends" },
    ];
    const tableRows = [
      { key: "ols", label: "Simple comparison (OLS)", sub: "aid → conflict, no lottery", scale: 1 },
      { key: "first_stage", label: "Harvest → aid (first stage)", sub: "must be clearly above zero", scale: 1 },
      { key: "reduced_form", label: "Harvest → conflict (reduced form)", sub: "per million tons of US wheat", scale: 1000 },
      { key: "iv", label: "Harvest method (2SLS)", sub: "the main estimate", scale: 1, headline: true },
    ];
    function cell(col, row) {
      const e = col.key === "published" ? R.published[row.key] : R.specs[col.key][row.key];
      const s = col.key === "published" ? 1 : row.scale;   // published reduced form is already ×1,000
      return `${fmt.b5(e.beta * s)}<small>(${(e.se * s).toFixed(5)})</small>`;
    }
    const table = d3.select("#resultsTable");
    table.select("thead").html(`<tr><th scope="col">Estimate</th>${cols.map((c) => `<th scope="col" data-col="${c.key}">${c.head}</th>`).join("")}</tr>`);
    table.select("tbody").html(
      tableRows.map((r) => `<tr class="${r.headline ? "headline" : ""}"><th scope="row">${r.label}<small>${r.sub}</small></th>` +
        cols.map((c) => `<td data-col="${c.key}">${cell(c, r)}</td>`).join("") + "</tr>").join("") +
      `<tr><th scope="row">First-stage F<small>lottery strength, want &gt; 10</small></th>` +
        cols.map((c) => `<td data-col="${c.key}">${(c.key === "published" ? R.published_F : R.specs[c.key].first_stage_F).toFixed(2)}</td>`).join("") + "</tr>" +
      `<tr><th scope="row">Country-years / countries</th>` +
        cols.map((c) => `<td data-col="${c.key}">${fmt.int(R.sample.n)} / ${R.sample.countries}</td>`).join("") + "</tr>");
    function renderTable() {
      $$("#resultsTable [data-col]").forEach((el) => el.classList.toggle("col-on", el.dataset.col === state.spec));
    }

    function bindSeg(id, attr, apply) {
      const buttons = $$(`#${id} button`);
      buttons.forEach((btn) => btn.addEventListener("click", () => {
        buttons.forEach((b) => b.setAttribute("aria-checked", b === btn));
        apply(btn.dataset[attr]);
        renderChart(true); renderTable();
      }));
    }
    bindSeg("specSeg", "spec", (v) => { state.spec = v; });
    bindSeg("ciSeg", "ci", (v) => { state.ci = +v; });
    renderChart(false); renderTable();
    $("#kpiIv").textContent = fmt.signed(R.specs.baseline.iv.beta * 100, 2);
  }

  /* ============================================================= CALCULATOR */
  function initCalc(R) {
    const slider = $("#aidSlider"), out = $("#aidOut"), note = $("#calcNote");
    const iv = R.specs.baseline.iv, base = R.sample.mean_conflict * 100, meanAid = R.sample.mean_aid;
    slider.max = meanAid.toFixed(1); slider.value = (meanAid * 0.1).toFixed(1); repaint(slider);
    const box = d3.select("#calcChart");
    const big = box.append("div").attr("class", "big");
    const W = 460, H = 150, M = { top: 10, right: 20, bottom: 34, left: 112 };
    const svg = box.append("svg").attr("class", "chart").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", "Chance of civil conflict in a year for the average country, today and with the extra aid");
    const x = d3.scaleLinear().domain([0, 35]).range([M.left, W - M.right]);
    svg.append("g").attr("class", "grid").selectAll("line").data(x.ticks(7)).join("line").attr("x1", (d) => x(d)).attr("x2", (d) => x(d)).attr("y1", M.top).attr("y2", H - M.bottom);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - M.bottom})`).call(d3.axisBottom(x).ticks(7).tickFormat((d) => d + "%").tickSize(4).tickPadding(6));
    const bars = [{ label: "Average today", y: 22, color: css("--neutral") }, { label: "With extra aid", y: 68, color: css("--accent") }];
    const g = svg.selectAll("g.bar").data(bars).join("g").attr("class", "bar");
    g.append("text").attr("class", "direct-label").attr("x", M.left - 12).attr("y", (d) => d.y + 16).attr("text-anchor", "end").text((d) => d.label);
    g.append("rect").attr("x", x(0)).attr("y", (d) => d.y).attr("height", 24).attr("rx", 4).attr("fill", (d) => d.color);
    g.append("text").attr("class", "direct-label val").attr("y", (d) => d.y + 16);
    const whisk = svg.append("line").attr("class", "whisker").attr("stroke", "#fff").attr("y1", 80).attr("y2", 80);

    function render() {
      const aid = +slider.value;                       // thousand tons
      const delta = iv.beta * aid * 100, half = 1.96 * iv.se * aid * 100;
      const vals = [base, base + delta];
      g.select("rect").attr("width", (d, i) => x(vals[i]) - x(0));
      whisk.attr("x1", x(base + delta - half)).attr("x2", x(base + delta + half)).style("display", aid > 0 ? null : "none");
      g.select(".val").attr("x", (d, i) => (i === 1 ? x(base + delta + half) : x(vals[i])) + 8).text((d, i) => vals[i].toFixed(1) + "%");
      big.html(`${fmt.signed(delta, 2)}<small>percentage points in the yearly chance of civil conflict<br>(95% range: ${fmt.signed(delta - half, 2)} to ${fmt.signed(delta + half, 2)})</small>`);
      const share = aid / meanAid;
      out.textContent = `+${fmt.int(Math.round(aid * 100) * 10)} tons (${share < 0.995 ? "+" + Math.round(share * 100) + "% of the average" : "double the average"})`;
      note.textContent = share > 0.5
        ? "Careful: this assumes every extra ton has the same effect, a straight line. For large changes treat it as a rough guide, not a precise prediction."
        : "Changes of this size are well within the harvest-driven swings in aid the estimate is based on.";
    }
    slider.addEventListener("input", render);
    render();
  }

  /* ================================================================ QUIZZES */
  function initQuizzes() {
    // Multiple-choice quick checks
    $$(".quick").forEach((q) => {
      const fb = $(".quick-fb", q);
      $$("button[data-ok]", q).forEach((btn) => btn.addEventListener("click", () => {
        const ok = btn.dataset.ok === "1";
        $$("button[data-ok]", q).forEach((b) => b.classList.remove("right", "wrong"));
        btn.classList.add(ok ? "right" : "wrong");
        fb.textContent = (ok ? "Correct. " : "Not quite. ") + btn.dataset.why;
        fb.className = "quick-fb " + (ok ? "ok" : "no");
      }));
    });

    // Numeric self-checks inside the exam questions
    $$(".numcheck").forEach((box) => {
      const input = $("input", box), fb = $(".num-fb", box);
      const check = () => {
        const v = parseFloat(input.value.replace(",", ".").replace("−", "-"));
        if (Number.isNaN(v)) { fb.textContent = "Type a number first."; fb.className = "num-fb"; return; }
        const ok = Math.abs(v - +box.dataset.answer) <= +box.dataset.tol;
        fb.textContent = ok ? "Correct." : "Not yet. Check the hint, then try again.";
        fb.className = "num-fb " + (ok ? "ok" : "no");
      };
      $("button", box).addEventListener("click", check);
      input.addEventListener("keydown", (ev) => { if (ev.key === "Enter") check(); });
    });

    // Progress tracker ("I solved it" toggles), remembered in this browser only
    const KEY = "foodaid-exam-progress";
    let done = {};
    try { done = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { done = {}; }
    const marks = $$(".mark-done"), bar = $("#examBar"), label = $("#examCount");
    function paint() {
      const n = marks.filter((m) => done[m.dataset.q]).length;
      marks.forEach((m) => { const on = !!done[m.dataset.q]; m.setAttribute("aria-pressed", on); m.textContent = on ? "✓ Solved" : "Mark as solved"; });
      if (bar) bar.style.width = (n / marks.length) * 100 + "%";
      if (label) label.textContent = `${n} of ${marks.length} solved`;
    }
    marks.forEach((m) => m.addEventListener("click", () => {
      done[m.dataset.q] = !done[m.dataset.q];
      try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { /* private mode: keep in memory */ }
      paint();
    }));
    paint();
  }

  /* ================================================================ OPENING */
  // Loading phase (at least 1.4 s, until data and fonts are in), then "Tap to enter",
  // then the globe draws itself. Shown once per session; see the script in <head>.
  function initOpening(ready) {
    const root = document.documentElement, box = $("#intro");
    if (!root.classList.contains("intro-on")) return { done: Promise.resolve() };
    const btn = $("#introEnter"), bar = $("#introBar"), status = $("#introStatus");
    requestAnimationFrame(() => { bar.style.transform = "scaleX(0.82)"; });
    const minWait = new Promise((r) => setTimeout(r, 1400));
    const maxWait = new Promise((r) => setTimeout(r, 6000));   // never trap the visitor
    let globe = null, entered = false;
    Promise.race([Promise.all([ready, minWait]), maxWait]).then((res) => {
      globe = (res && res[0]) || globe;
      bar.style.transform = "scaleX(1)";
      window.__introOk = true;
      setTimeout(() => { box.classList.add("ready"); status.textContent = ""; btn.disabled = false; btn.focus({ preventScroll: true }); }, 350);
    });
    ready.then((g) => { globe = g; if (entered && g) g.skipIntro(); });
    const behind = $$("main, #nav, footer");
    behind.forEach((el) => { el.inert = true; });
    const later = (ms, fn) => setTimeout(fn, reduceMotion ? 0 : ms);
    function enter() {
      if (entered || btn.disabled) return;
      entered = true;
      try { sessionStorage.setItem("foodaid-intro-seen", "1"); } catch (e) { /* ignore */ }
      window.scrollTo(0, 0);
      behind.forEach((el) => { el.inert = false; });
      box.classList.add("leaving");
      if (globe && !reduceMotion) globe.playIntro(); else if (globe) globe.skipIntro();
      later(1350, () => root.classList.add("intro-copy"));
      later(2150, () => root.classList.add("intro-fuel"));
      later(2300, () => root.classList.add("intro-rest"));
      setTimeout(() => {
        root.classList.remove("intro-on", "intro-copy", "intro-fuel", "intro-rest");
        if (document.activeElement === btn) btn.blur();
        box.remove();
      }, reduceMotion ? 750 : 3600);
    }
    function onKey(ev) {
      if ((ev.key === "Enter" || ev.key === " ") && box.classList.contains("ready") && !entered) {
        ev.preventDefault(); document.removeEventListener("keydown", onKey); enter();
      }
    }
    btn.addEventListener("click", enter);
    document.addEventListener("keydown", onKey);
  }

  // Faint, slowly turning globe behind the "Tap to enter" screen
  function initIntroGlobe(world) {
    const c = $("#introGlobe");
    if (!c || !document.documentElement.classList.contains("intro-on")) return;
    const ctx = c.getContext("2d");
    const land = topojson.feature(world, world.objects.countries);
    const proj = d3.geoOrthographic().clipAngle(90), path = d3.geoPath(proj, ctx), grat = d3.geoGraticule10();
    let rot = 40, last = performance.now();
    function size() {
      const s = Math.min(window.innerWidth, window.innerHeight) * 0.86, dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.style.width = c.style.height = s + "px"; c.width = c.height = s * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      proj.scale(s / 2 - 2).translate([s / 2, s / 2]);
    }
    function frame(t) {
      if (!document.body.contains(c)) return;             // overlay removed: stop
      if (!reduceMotion) rot += (t - last) * 0.006; last = t;   // about 6 degrees a second
      proj.rotate([rot, -18]);
      const s = c.width / Math.min(window.devicePixelRatio || 1, 2);
      ctx.clearRect(0, 0, s, s);
      ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = "rgba(20, 28, 44, 0.9)"; ctx.fill();
      ctx.beginPath(); path(grat); ctx.strokeStyle = "rgba(255, 255, 255, 0.05)"; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.beginPath(); path(land); ctx.fillStyle = "rgba(67, 97, 238, 0.32)"; ctx.fill();
      ctx.strokeStyle = "rgba(127, 149, 255, 0.35)"; ctx.lineWidth = 0.5; ctx.stroke();
      ctx.beginPath(); path({ type: "Sphere" }); ctx.strokeStyle = "rgba(127, 149, 255, 0.45)"; ctx.lineWidth = 1; ctx.stroke();
      requestAnimationFrame(frame);
    }
    size(); window.addEventListener("resize", size);
    requestAnimationFrame((t) => { last = t; frame(t); c.classList.add("on"); });
  }

  /* =================================================================== BOOT */
  let resolveGlobe;
  const globeReady = new Promise((r) => { resolveGlobe = r; });
  initOpening(Promise.all([globeReady, document.fonts ? document.fonts.ready : null]).then(([g]) => g));
  initChrome();
  initQuizzes();
  initSim();
  Promise.all([d3.json("data/results.json"), d3.json("data/world-110m.json")]).then(([R, world]) => {
    initIntroGlobe(world);
    resolveGlobe(initGlobe(R, world));
    initLottery(R);
    initResult(R);
    initCalc(R);
  }).catch((err) => {
    console.error(err);
    resolveGlobe(null);
    const msg = document.createElement("p");
    msg.className = "chart-read";
    msg.textContent = "The data file could not be loaded. If you opened this page directly from disk, start a local server instead (see the README).";
    $("#summaryBox").prepend(msg);
  });
})();
