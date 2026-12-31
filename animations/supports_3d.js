// Interactive 3D supports for the free body diagrams chapter.
// Axes: x toward the reader, y to the right, z up. The support is at the origin.
(async function () {
  const root = document.getElementById("supports-3d");
  if (!root) return;
  const q = s => root.querySelector(s), AX = ["x", "y", "z"], reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // T, R: which translations and rotations are blocked, in the order x, y, z.
  // "below": only the downward motion is blocked. side, gap: where each arrow is drawn on the free body diagram.
  const S = {
    fixed:   { name: "Fixed support", T: [1, 1, 1], R: [1, 1, 1], side: [1, -1, 1], gap: [0.22, 0.05, 0.22],
      rule: "<b>Six unknowns:</b> three force components and three moment components. Nothing can move." },
    ball:    { name: "Ball and socket", T: [1, 1, 1], R: [0, 0, 0], side: [1, -1, 1], gap: [0.32, 0.32, 0.32],
      rule: "<b>Three unknowns:</b> three force components. The bar can rotate about any axis, so there is no moment." },
    pin:     { name: "Smooth pin", T: [1, 1, 1], R: [0, 1, 1], side: [1, -1, 1], gap: [0.3, 0.3, 0.25],
      rule: "<b>Five unknowns:</b> three force components and two moment components. The bar can only rotate about the pin (<i>x</i>), so there is no <b>M</b><sub>x</sub>." },
    hinge:   { name: "Hinge", T: [1, 1, 1], R: [1, 1, 0], side: [1, -1, 1], gap: [0.22, 0.22, 0.72],
      rule: "<b>Five unknowns:</b> three force components and two moment components. The door can only rotate about the hinge (<i>z</i>), so there is no <b>M</b><sub>z</sub>." },
    journal: { name: "Journal bearing", T: [1, 0, 1], R: [1, 0, 1], side: [1, -1, 1], gap: [0.22, 1.2, 0.22],
      rule: "<b>Four unknowns:</b> two force and two moment components, all perpendicular to the shaft. The shaft can slide along <i>y</i> and spin about <i>y</i>." },
    square:  { name: "Journal bearing, square shaft", T: [1, 0, 1], R: [1, 1, 1], side: [1, -1, 1], gap: [0.24, 0.75, 0.24],
      rule: "<b>Five unknowns:</b> two force and three moment components. The square shaft can still slide along <i>y</i>, but it cannot spin." },
    thrust:  { name: "Thrust bearing", T: [1, 1, 1], R: [1, 0, 1], side: [1, -1, 1], gap: [0.22, 0.3, 0.22],
      rule: "<b>Five unknowns:</b> three force and two moment components. Unlike a journal bearing, it also blocks sliding along <i>y</i>. The shaft can only spin." },
    surface: { name: "Smooth surface", T: [0, 0, "below"], R: [0, 0, 0], side: [1, -1, -1], gap: [0.25, 0.25, 0.25], one: 1,
      rule: "<b>One unknown:</b> a force <b>F</b> perpendicular to the surface, pushing on the bar." },
    cable:   { name: "Cable", T: [0, 0, "below"], R: [0, 0, 0], side: [1, -1, 1], gap: [0.1, 0.1, 0.05], one: 1,
      rule: "<b>One unknown:</b> a tension <b>F</b> along the cable, pulling on the body." }
  };
  const TESTS = [["T", 0], ["T", 1], ["T", 2], ["R", 0], ["R", 1], ["R", 2]];
  const st = { key: "fixed", test: 0, auto: true, playing: !reduced, phase: reduced ? 0.25 : 0, az: 0.88, el: 0.44 };
  const CABLE = 2;                                                     // length of the cable

  // ---------- what moves and what reacts ----------
  function resolve() {
    const s = S[st.key], [kind, i] = TESTS[st.test], u = Math.sin(2 * Math.PI * st.phase), b = s[kind][i];
    const hit = b === 1 || (b === "below" && u < 0), r = { kind, i, u, F: [0, 0, 0], M: [0, 0, 0], t: [0, 0, 0], a: [0, 0, 0], lost: false };
    if (hit) (kind === "T" ? r.F : r.M)[i] = -u;
    else (kind === "T" ? r.t : r.a)[i] = u * (kind === "T" ? 0.45 : i === 1 && st.key !== "cable" ? 0.9 : 0.4);
    if (b === "below") r.lost = u > 0.03;                              // slack cable, or bar off the surface
    return r;
  }

  // ---------- text and buttons (work even without 3D) ----------
  const chips = q(".s3-chips"), tests = q(".s3-tests"), status = q(".s3-status"), play = q(".s3-play");
  const verb = (k, i) => k === "T" ? `Move along <i>${AX[i]}</i>` : `Rotate about <i>${AX[i]}</i>`;
  const sym = (s, k, i) => k === "T" ? (s.one ? "<b>F</b>" : `<b>F</b><sub>${AX[i]}</sub>`) : `<b>M</b><sub>${AX[i]}</sub>`;
  let shown = "";
  function text(r) {
    const s = S[st.key], b = s[r.kind][r.i], id = [st.key, st.test, r.lost, st.playing].join();
    if (id === shown) return; shown = id;
    [...chips.children].forEach(c => { const on = c.dataset.k === st.key; c.className = "btn btn-sm " + (on ? "btn-primary" : "btn-outline-secondary"); c.setAttribute("aria-pressed", on); });
    [...tests.children].forEach((c, n) => { const [k, i] = TESTS[n], v = s[k][i];
      c.className = (v ? "blocked" : "free") + (n === st.test ? " on" : ""); c.setAttribute("aria-pressed", n === st.test);
      c.innerHTML = verb(k, i) + "<b>" + (v === 1 ? "Blocked: " + sym(s, k, i) : v ? (st.key === "cable" ? "Down: " + sym(s, k, i) + ", up: slack" : "Down: " + sym(s, k, i) + ", up: lifts off") : "Free") + "</b>"; });
    q(".s3-rule").innerHTML = s.rule; play.textContent = st.playing ? "Pause" : "Play";
    const free = !b || r.lost, a = `<i>${AX[r.i]}</i>`;
    status.className = "s3-status " + (free ? "free" : "blocked");
    status.innerHTML = r.lost ? (st.key === "cable" ? "The cable goes slack: it cannot push, so there is no force." : "The bar lifts off: nothing holds it back, so there is no force.")
      : b === "below" ? (st.key === "cable" ? `Pulled down, the body is held by the cable, which exerts a tension ${sym(s, "T", 2)}.` : `Pushed down, the bar is blocked by the surface, which exerts a force ${sym(s, "T", 2)}.`)
      : r.kind === "T" ? (b ? `Translation along ${a} is blocked, so the support exerts a force ${sym(s, "T", r.i)}.` : `Translation along ${a} is free, so there is no force in this direction.`)
      : (b ? `Rotation about ${a} is blocked, so the support exerts a moment ${sym(s, "R", r.i)}.` : `Rotation about ${a} is free, so there is no moment about this axis.`);
  }
  let paint = () => {};
  const draw = () => { const r = resolve(); text(r); paint(r); };
  function choose(k) { st.key = k; st.test = 0; st.auto = true; st.phase = reduced ? 0.25 : 0; draw(); }
  function run(n) { st.test = n; st.auto = false; st.phase = reduced ? 0.25 : 0; st.playing = !reduced; draw(); }
  for (const k in S) { const c = document.createElement("button"); c.type = "button"; c.dataset.k = k; c.textContent = S[k].name; c.addEventListener("click", () => choose(k)); chips.appendChild(c); }
  TESTS.forEach((t, n) => { const c = document.createElement("button"); c.type = "button"; c.addEventListener("click", () => run(n)); tests.appendChild(c); });
  play.addEventListener("click", () => { st.playing = !st.playing; draw(); });
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("[data-support3d]"); if (!a) return; e.preventDefault(); choose(a.dataset.support3d); root.scrollIntoView({ block: "center" }); });
  root.supports3d = { st, S, TESTS, resolve, choose, run, draw };       // used by tests
  draw();

  // ---------- 3D ----------
  const canvas = q("canvas"), wrap = q(".s3-view");
  let T, renderer;
  try {
    T = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js");
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) { wrap.innerHTML = "<p>The 3D view could not be loaded. The buttons below still show which motions each support blocks.</p>"; return; }
  renderer.setScissorTest(true); renderer.setClearColor(0xffffff, 0);
  const cam = new T.PerspectiveCamera(30, 1, 0.1, 50); cam.up.set(0, 0, 1);
  const V = (x, y, z) => new T.Vector3(x, y, z), UNIT = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
  const mat = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.1, side: T.DoubleSide, transparent: o < 1, opacity: o || 1, depthWrite: !(o < 1) });
  const M = { wall: mat(0xd9d4c7, 1), steel: mat(0xaab7c4, 1), clear: mat(0xaab7c4, 0.45), body: mat(0x8fbbe3, 1), mark: mat(0x1b4f72, 1), rope: mat(0x7d5021, 1) };
  const edge = new T.LineBasicMaterial({ color: 0x34495e });
  const add = (g, geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); g.add(o); o.add(new T.LineSegments(new T.EdgesGeometry(geo, 35), edge)); return o; };
  const box = (g, m, w, x0, x1, y0, y1, z0, z1) => add(g, new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const cylY = (g, m, r, y0, y1) => add(g, new T.CylinderGeometry(r, r, y1 - y0, 32), m, 0, (y0 + y1) / 2, 0);
  function housing(g, hole, y0, y1) {                                  // block with a round or square hole along y
    const p = new T.Shape(); p.moveTo(-0.45, -0.45); p.lineTo(0.45, -0.45); p.lineTo(0.45, 0.45); p.lineTo(-0.45, 0.45); p.closePath();
    const h = new T.Path(); if (hole === "round") h.absarc(0, 0, 0.19, 0, 2 * Math.PI, true); else { const a = 0.17; h.moveTo(-a, -a); h.lineTo(-a, a); h.lineTo(a, a); h.lineTo(a, -a); h.closePath(); }
    p.holes.push(h); const geo = new T.ExtrudeGeometry(p, { depth: y1 - y0, bevelEnabled: false, curveSegments: 32 }); geo.rotateX(-Math.PI / 2);
    add(g, geo, M.clear, 0, y0, 0); box(g, M.wall, 0, -0.8, 0.8, y0 - 0.25, y1 + 0.25, -0.62, -0.45);
  }
  const wallAt = (g, y) => box(g, M.wall, 0, -1, 1, y - 0.18, y, -1, 1);
  const peg = g => box(g, M.mark, 0, -0.05, 0.05, 1.55, 1.68, 0, 0.42);  // shows the spin of a shaft
  const BUILD = {
    fixed: { sup: g => wallAt(g, 0), body: g => box(g, M.body, 0, -0.19, 0.19, 0, 2.1, -0.19, 0.19) },
    ball: { sup: g => { wallAt(g, -0.42); const s = new T.SphereGeometry(0.36, 40, 20, 0, 2 * Math.PI, 0, 0.6 * Math.PI); s.rotateX(Math.PI); add(g, s, M.clear); },
      body: g => { add(g, new T.SphereGeometry(0.29, 32, 24), M.body); cylY(g, M.body, 0.11, 0.25, 2.1); peg(g); } },
    pin: { sup: g => { wallAt(g, -0.6); for (const e of [-1, 1]) box(g, M.clear, 0, e * 0.27 - 0.05, e * 0.27 + 0.05, -0.6, 0.25, -0.25, 0.25); const c = new T.CylinderGeometry(0.1, 0.1, 0.8, 24); c.rotateZ(Math.PI / 2); add(g, c, M.steel); },
      body: g => { box(g, M.body, 0, -0.18, 0.18, -0.22, 2.1, -0.18, 0.18); }, only: g => { const c = new T.CylinderGeometry(0.1, 0.1, 0.37, 24); c.rotateZ(Math.PI / 2); add(g, c, M.mark); } },
    hinge: { sup: g => { wallAt(g, -0.75); box(g, M.clear, 0, -0.04, 0.04, -0.75, -0.1, -0.62, 0.62); const c = new T.CylinderGeometry(0.15, 0.15, 0.42, 28); c.rotateX(Math.PI / 2); add(g, c, M.steel); },
      body: g => { box(g, M.body, 0, -0.05, 0.05, 0.1, 1.8, -0.66, 0.66); for (const e of [-1, 1]) { const c = new T.CylinderGeometry(0.15, 0.15, 0.42, 28); c.rotateX(Math.PI / 2); add(g, c, M.body, 0, 0, e * 0.45); } } },
    journal: { sup: g => housing(g, "round", -0.28, 0.28), body: g => { cylY(g, M.body, 0.17, -1.1, 2); peg(g); } },
    square: { sup: g => housing(g, "square", -0.28, 0.28), body: g => box(g, M.body, 0, -0.15, 0.15, -1.1, 2, -0.15, 0.15) },
    thrust: { sup: g => { housing(g, "round", -0.28, 0.28); box(g, M.steel, 0, -0.45, 0.45, -0.38, -0.28, -0.45, 0.45); }, body: g => { cylY(g, M.body, 0.17, -0.27, 2); peg(g); } },
    surface: { sup: g => box(g, M.wall, 0, -1.2, 1.2, -1.2, 1.2, -0.4, -0.22), body: g => { const h = new T.Group(); h.rotation.x = 0.75; g.add(h); add(h, new T.SphereGeometry(0.22, 32, 24), M.body); cylY(h, M.body, 0.13, 0.1, 2); const p = new T.Group(); h.add(p); peg(p); } },
    cable: { sup: g => box(g, M.wall, 0, -0.8, 0.8, -0.8, 0.8, CABLE, CABLE + 0.16), body: g => { const r = new T.TorusGeometry(0.09, 0.03, 10, 24); r.rotateX(Math.PI / 2); add(g, r, M.mark, 0, 0, -0.09); box(g, M.body, 0, -0.45, 0.45, -0.6, 0.6, -0.95, -0.18); } }
  };

  const scenes = [0, 1].map(() => { const s = new T.Scene(); s.add(new T.HemisphereLight(0xffffff, 0xb8b8b8, 2.2)); const d = new T.DirectionalLight(0xffffff, 1.8); d.position.set(4, 3, 6); s.add(d); return s; });
  const models = {};
  function model(k) {
    if (models[k]) return models[k];
    const m = models[k] = { groups: [], bodies: [] };
    for (const n of [0, 1]) { const g = new T.Group(), b = new T.Group(); g.add(b); BUILD[k].body(b); if (n === 0) BUILD[k].sup(g); else if (BUILD[k].only) BUILD[k].only(b); scenes[n].add(g); m.groups.push(g); m.bodies.push(b); }
    return m;
  }
  // arrows, always drawn on top so that a reaction is never hidden
  const COL = { red: 0xc0392b, ghost: 0xdcb5b0, blue: 0x1f5fbf, axis: 0x6c757d };
  const flat = {}; for (const c in COL) flat[c] = new T.MeshBasicMaterial({ color: COL[c], depthTest: false, transparent: true });
  const mesh = (geo, scene) => { const o = new T.Mesh(geo, flat.red); o.renderOrder = 5; scene.add(o); return o; };
  const cylG = new T.CylinderGeometry(1, 1, 1, 14), coneG = new T.ConeGeometry(1, 1, 20), Y = V(0, 1, 0), Z = V(0, 0, 1);
  function arrow(scene) {
    const s = mesh(cylG, scene), h = mesh(coneG, scene);
    return { set(p, d, L, c, w) { const H = 6 * w; s.material = h.material = flat[c]; for (const o of [s, h]) { o.visible = true; o.quaternion.setFromUnitVectors(Y, d); }
      s.scale.set(w, L - H, w); s.position.copy(p).addScaledVector(d, (L - H) / 2); h.scale.set(2.6 * w, H, 2.6 * w); h.position.copy(p).addScaledVector(d, L - H / 2); }, hide() { s.visible = h.visible = false; } };
  }
  function curl(scene, R, arc) {                                       // curved arrow about an axis
    const g = new T.Group(), s = mesh(new T.TorusGeometry(R, 1, 10, 48, arc), g), h = mesh(coneG, g); scene.add(g);
    let w0 = 0;
    return { set(p, d, sign, c, w, from) { g.visible = true; s.material = h.material = flat[c]; if (w !== w0) { s.geometry.dispose(); s.geometry = new T.TorusGeometry(R, w, 10, 48, arc); w0 = w; }
      g.position.copy(p); const q1 = new T.Quaternion().setFromUnitVectors(Z, d);
      // start the arc at the direction "from"; a negative sign mirrors it
      const f = from.clone().applyQuaternion(q1.clone().invert()), a0 = Math.atan2(f.y, f.x) - arc / 2;
      const flip = sign < 0 ? new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI) : new T.Quaternion();
      g.quaternion.copy(q1).multiply(new T.Quaternion().setFromAxisAngle(Z, sign < 0 ? a0 + arc : a0)).multiply(flip);
      h.scale.set(2.8 * w, 6.5 * w, 2.8 * w); h.position.set(R * Math.cos(arc) - Math.sin(arc) * 2 * w, R * Math.sin(arc) + Math.cos(arc) * 2 * w, 0); h.rotation.set(0, 0, arc); }, hide() { g.visible = false; } };
  }
  const cache = {};
  function tex(main, sub, color) {
    const id = main + sub + color; if (cache[id]) return cache[id];
    const c = document.createElement("canvas"); c.width = 160; c.height = 128; const x = c.getContext("2d"); x.fillStyle = "#" + COL[color].toString(16).padStart(6, "0");
    const it = color === "axis"; x.font = `${it ? "italic" : "bold"} 84px Georgia, serif`; x.textBaseline = "middle"; const w = x.measureText(main).width; x.font = "italic 54px Georgia, serif"; const v = sub ? x.measureText(sub).width : 0, x0 = 80 - (w + v) / 2;
    x.font = `${it ? "italic" : "bold"} 84px Georgia, serif`; x.fillText(main, x0, 58); if (sub) { x.font = "italic 54px Georgia, serif"; x.fillText(sub, x0 + w + 2, 84); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return cache[id] = new T.SpriteMaterial({ map: t, depthTest: false, transparent: true });
  }
  const label = scene => { const s = new T.Sprite(); s.renderOrder = 6; s.scale.set(0.55, 0.44, 1); s.visible = false; scene.add(s); return { set(p, a, b, c, k) { s.visible = true; s.material = tex(a, b, c); s.position.copy(p); s.scale.set(0.55 * (k || 1), 0.44 * (k || 1), 1); }, hide() { s.visible = false; } }; };
  const F = AX.map(() => [arrow(scenes[1]), label(scenes[1])]), Mo = AX.map(() => [curl(scenes[1], 0.27, 1.55 * Math.PI), label(scenes[1])]);
  const tryA = arrow(scenes[0]), tryBig = curl(scenes[0], 1.25, 0.3 * Math.PI), tryY = curl(scenes[0], 0.5, 1.4 * Math.PI);
  for (const s of scenes) AX.forEach((a, i) => { const o = V(0.9, -1.4, -1.85); arrow(s).set(o, UNIT[i], 0.45, "axis", 0.014); label(s).set(o.clone().addScaledVector(UNIT[i], 0.6), a, "", "axis", 0.62); });
  let rope = null;

  paint = r => {
    const s = S[st.key], m = model(st.key), cable = st.key === "cable";
    for (const k in models) models[k].groups.forEach(g => { g.visible = k === st.key; });
    const t = r.t.slice(); if (cable && r.kind === "T" && r.i < 2) t[2] = CABLE - Math.sqrt(CABLE * CABLE - t[r.i] * t[r.i]);   // swings on an arc
    const pull = V(-t[0], -t[1], CABLE - t[2]).normalize();            // direction of the cable
    m.bodies.forEach((b, n) => { b.position.set(...(n ? [0, 0, 0] : t)); b.rotation.set(...r.a); if (cable && r.kind === "T" && r.i < 2) b.quaternion.setFromUnitVectors(Z, pull); });
    if (rope) { scenes[0].remove(rope); rope.geometry.dispose(); rope = null; }
    if (cable) { const sag = r.lost ? Math.sqrt(t[2]) * 0.75 : 0, A = V(0, 0, CABLE), B = V(t[0], t[1], t[2]);
      rope = new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(A, A.clone().add(B).multiplyScalar(0.5).add(V(0, sag, 0)), B), 30, 0.025, 8), M.rope); scenes[0].add(rope); }
    // reactions on the free body diagram: red while they act, pale when they only could
    AX.forEach((a, i) => {
      const side = s.side[i], d = cable ? pull : UNIT[i], p = n => d.clone().multiplyScalar(side * n);
      if (s.T[i] && !(s.one && r.lost)) { const v = r.F[i], on = Math.abs(v) > 0.06, sg = on ? Math.sign(v) : 1, L = 1.05 + 0.35 * Math.abs(v), g = s.gap[i], c = on ? "red" : "ghost", out = sg * side > 0;
        F[i][0].set(p(out ? g : g + L), d.clone().multiplyScalar(sg), L, c, on ? 0.034 : 0.024); F[i][1].set(p(g + L + (i === 1 ? 0.36 : 0.22)), "F", s.one ? "" : a, c); }
      else F[i].forEach(o => o.hide());
      if (s.R[i]) { const v = r.M[i], on = Math.abs(v) > 0.06, c = on ? "red" : "ghost", w = on ? 0.022 + 0.014 * Math.abs(v) : 0.018, at = p(s.gap[i] + 0.6), from = i === 2 ? V(1, 0, 0) : V(0, 0, 1);
        Mo[i][0].set(at, UNIT[i], on ? Math.sign(v) : 1, c, w, from); Mo[i][1].set(at.clone().add(i === 0 ? V(0, 0, -0.45) : i === 1 ? V(0, 0, 0.45) : V(-0.35, 0.4, 0)), "M", a, c); }
      else Mo[i].forEach(o => o.hide());
    });
    // the motion being tried, in blue, only while it is blocked
    tryA.hide(); tryBig.hide(); tryY.hide();
    const hit = Math.max(...r.F.map(Math.abs), ...r.M.map(Math.abs)) > 0.06;
    if (hit) { const sg = Math.sign(r.u), d = UNIT[r.i].clone().multiplyScalar(sg), L = 0.45 + 0.35 * Math.abs(r.u);
      if (r.kind === "T") { const c = cable ? V(0, 0.95, -0.5) : V(0, 1.1, r.i === 2 ? 0 : st.key === "hinge" ? 1.1 : 0.45); if (r.i === 2 && !cable) c.set(0, st.key === "hinge" ? 2 : st.key === "surface" ? 0.55 : 2.25, st.key === "surface" ? 1.5 : 0); tryA.set(c.addScaledVector(d, -L / 2), d, L, "blue", 0.03); }
      else if (r.i === 1) tryY.set(V(0, st.key === "hinge" ? 2 : 1.3, 0), UNIT[1], sg, "blue", 0.028, V(0, 0, 1));
      else tryBig.set(V(0, 0, 0), UNIT[r.i], sg, "blue", 0.028, V(0, 1, 0).addScaledVector(r.i === 0 ? Z : UNIT[0], sg * 0.45)); }
    // two views, one camera
    const W = wrap.clientWidth, narrow = W < 520, w = narrow ? W : W / 2, h = narrow ? Math.round(W * 0.82) : Math.round(Math.min(w * 0.95, 380)), H = narrow ? 2 * h : h;
    wrap.classList.toggle("narrow", narrow);
    if (canvas.dataset.s !== W + "x" + H) { canvas.dataset.s = W + "x" + H; renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W, H, false); canvas.style.height = H + "px"; }
    const c = V(0.15, 0.3, cable ? 0.35 : 0.1), D = 8.2; cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(Math.cos(st.el) * Math.cos(st.az), Math.cos(st.el) * Math.sin(st.az), Math.sin(st.el)).multiplyScalar(D).add(c); cam.lookAt(c);
    scenes.forEach((s, n) => { const x = narrow ? 0 : n * w, y = narrow ? (1 - n) * h : 0; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(s, cam); });
  };

  // ---------- turn the view ----------
  let drag = null;
  canvas.addEventListener("pointerdown", e => { drag = [e.clientX, e.clientY, st.az, st.el]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (!drag) return; st.az = drag[2] - (e.clientX - drag[0]) * 0.009; st.el = Math.max(-1.3, Math.min(1.4, drag[3] + (e.clientY - drag[1]) * 0.009)); draw(); });
  for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => { drag = null; });
  canvas.addEventListener("keydown", e => { const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key]; if (!k) return; e.preventDefault(); st.az += k[0]; st.el = Math.max(-1.3, Math.min(1.4, st.el + k[1])); draw(); });
  q(".s3-reset").addEventListener("click", () => { st.az = 0.88; st.el = 0.44; draw(); });
  window.addEventListener("resize", draw);
  draw(); root.dataset.ready = "1";

  let last = null, seen = true;
  if ("IntersectionObserver" in window) new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; last = null; })).observe(root);
  (function tick(t) {
    if (st.playing && seen) { if (last !== null) { st.phase += Math.min(0.05, (t - last) / 1000) / 3.2; if (st.phase >= 1) { st.phase = 0; if (st.auto) st.test = (st.test + 1) % 6; } draw(); } last = t; } else last = null;
    requestAnimationFrame(tick);
  })(performance.now());
})();
