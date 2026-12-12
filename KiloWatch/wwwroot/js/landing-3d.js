/* =========================================================
   KILOWATCH LANDING PAGE 3D ENHANCEMENTS
   - Glass navbar behaviour (mobile menu, scroll progress)
   - 3D hero scene
   - "A day with KiloWatch" scroll story (day/night, appliance audit)
   - Interactive phone preview
   - Home energy calculator

   Progressive enhancement: every module is optional. If WebGL or
   three.js is unavailable, the page falls back to static content.
   Requires three.js r128 (global THREE) for the 3D modules only.
========================================================= */
(function () {
  "use strict";

  const doc = document;
  const $ = (selector, root) => (root || doc).querySelector(selector);
  const $$ = (selector, root) =>
    Array.prototype.slice.call((root || doc).querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const peso = (n) => "\u20b1" + fmt(n);

  const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const MOB =
    window.innerWidth < 860 || window.matchMedia("(pointer: coarse)").matches;

  const RATE = 12; // PHP per kWh, same illustrative rate used across KiloWatch
  const BUDGET = 6000; // PHP, same illustrative budget used on the dashboard

  // KiloWatch palette (matches landing.css tokens)
  const P = {
    orange: 0xef7e2b,
    orangeSoft: 0xffb77e,
    navy: 0x172b46,
    navyDeep: 0x102239,
    navyLight: 0x223d5d,
    wall: 0xe8edf4,
    panel: 0x1e4d8f,
    panelGlow: 0x174a9c,
    windowGlow: 0xffb066,
    sky: 0x3b74c0,
    night: 0x0b1626,
    muted: 0x4a5878,
  };

  function safe(name, fn) {
    try {
      fn();
    } catch (error) {
      console.error("KiloWatch landing: " + name + " failed.", error);
    }
  }

  function setText(element, text) {
    if (element && element.textContent !== text) {
      element.textContent = text;
    }
  }

  /* -------------------------------------------------------
     NAVBAR: mobile menu, glass state and scroll progress
  ------------------------------------------------------- */
  function initNavbar() {
    const nav = $("#kwNavbar");
    if (!nav) return;

    const burger = $("#kw3Burger");
    const links = $("#kwNavLinks");
    const bar = $("#kw3Progress");

    function setOpen(open) {
      nav.classList.toggle("is-open", open);
      if (burger) {
        burger.setAttribute("aria-expanded", String(open));
        burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      }
    }

    if (burger) {
      burger.addEventListener("click", function () {
        setOpen(!nav.classList.contains("is-open"));
      });
    }

    if (links) {
      links.addEventListener("click", function (event) {
        if (event.target.closest("a")) setOpen(false);
      });
    }

    window.addEventListener("resize", function () {
      if (window.innerWidth >= 1024) setOpen(false);
    });

    doc.addEventListener("keydown", function (event) {
      if (event.key === "Escape") setOpen(false);
    });

    let queued = false;

    function update() {
      queued = false;
      const y = window.pageYOffset || 0;
      nav.classList.toggle("is-scrolled", y > 40);

      if (bar) {
        const max = doc.documentElement.scrollHeight - window.innerHeight;
        bar.style.transform =
          "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0) + ")";
      }
    }

    window.addEventListener(
      "scroll",
      function () {
        if (!queued) {
          queued = true;
          window.requestAnimationFrame(update);
        }
      },
      { passive: true },
    );

    update();
  }

  /* -------------------------------------------------------
     SHARED 3D HELPERS
  ------------------------------------------------------- */
  function material(T, color, emissive, extra) {
    return new T.MeshStandardMaterial(
      Object.assign(
        {
          color: color,
          roughness: 0.45,
          metalness: 0.3,
          emissive: emissive || 0,
        },
        extra || {},
      ),
    );
  }

  function createRenderer(T, options) {
    let renderer;

    try {
      renderer = new T.WebGLRenderer(options);
    } catch (error) {
      return null; // WebGL not available
    }

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, MOB ? 1.25 : 2),
    );
    return renderer;
  }

  /* Architectural diorama. No model downloads or texture services required. */
  function buildHouse(T, platformRadius) {
    const group = new T.Group(),
      upper = new T.Group(),
      shell = new T.Group();
    group.add(upper, shell);
    const mat = (color, roughness = 0.8, metalness = 0, extra = {}) =>
      new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    function mesh(geo, m, x, y, z, parent = group) {
      const o = new T.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = !MOB;
      o.receiveShadow = true;
      parent.add(o);
      return o;
    }
    function box(w, h, d, m, x, y, z, parent) {
      return mesh(new T.BoxGeometry(w, h, d), m, x, y, z, parent);
    }
    function cylinder(r1, r2, h, m, x, y, z, parent, n = 20) {
      return mesh(new T.CylinderGeometry(r1, r2, h, n), m, x, y, z, parent);
    }
    const concrete = mat(0xd2d0c7, 0.94),
      plaster = mat(0xf2eee2, 0.89, 0, { transparent: true });
    const dark = mat(0x30383b, 0.68),
      trim = mat(0x263337, 0.47, 0.28),
      wood = mat(0x896447, 0.9);
    const grass = mat(0x647d42, 0.98),
      soil = mat(0x423d31, 0.98),
      deck = mat(0xaca394, 0.86);
    const glazing = mat(0x7699a7, 0.26, 0.18),
      windowMat = mat(0xe0b27a, 0.37, 0.03, {
        emissive: 0xffb668,
        emissiveIntensity: 0.22,
      });
    const ground = cylinder(
      platformRadius,
      platformRadius + 0.08,
      0.25,
      mat(0x343c42, 0.8),
      0,
      -1.5,
      0,
    );
    cylinder(
      platformRadius - 0.035,
      platformRadius - 0.035,
      0.06,
      grass,
      0,
      -1.345,
      0,
    );
    // Ground slab, entry stairs, paved approach and garden edging.
    box(4.65, 0.13, 3.36, concrete, 0, -1.23, 0);
    box(1.05, 0.07, 0.45, deck, 0.95, -1.25, 1.92);
    box(1.12, 0.045, 0.42, concrete, 0.95, -1.28, 2.26);
    for (let i = 0; i < 3; i++)
      box(0.91, 0.025, 0.24, deck, 0.95, -1.29, 2.49 + i * 0.25);
    // Ground-floor wall openings: segmented facade rather than a solid glowing block.
    box(4.4, 1.58, 0.13, plaster, 0, -0.37, -1.48, shell);
    box(0.13, 1.58, 2.96, plaster, -2.14, -0.37, 0, shell);
    box(0.13, 1.58, 2.96, plaster, 2.14, -0.37, 0, shell);
    box(4.4, 0.23, 0.13, plaster, 0, 0.305, 1.48, shell);
    box(4.4, 0.17, 0.13, plaster, 0, -1.08, 1.48, shell);
    [-2.08, -0.15, 1.92].forEach((x) =>
      box(0.25, 1.21, 0.15, plaster, x, -0.37, 1.48, shell),
    );
    function window(w, h, x, y, z, parent, lit = true) {
      box(w + 0.1, h + 0.1, 0.07, trim, x, y, z, parent);
      box(w, h, 0.035, lit ? windowMat : glazing, x, y, z + 0.045, parent);
      box(0.035, h, 0.045, trim, x, y, z + 0.075, parent);
      box(w, 0.035, 0.045, trim, x, y, z + 0.075, parent);
      box(
        w + 0.15,
        0.055,
        0.14,
        concrete,
        x,
        y - h / 2 - 0.045,
        z + 0.035,
        parent,
      );
    }
    window(1.54, 1.04, -1.13, -0.38, 1.56, shell);
    window(0.67, 1.04, 1.46, -0.38, 1.56, shell);
    box(0.86, 1.28, 0.075, trim, 0.67, -0.48, 1.56, shell);
    box(0.74, 1.16, 0.04, wood, 0.67, -0.48, 1.61, shell);
    box(0.035, 0.31, 0.05, trim, 0.92, -0.45, 1.66, shell);
    // Side glazing and timber screen details.
    const side = new T.Group();
    side.position.set(2.22, -0.35, -0.27);
    side.rotation.y = Math.PI / 2;
    shell.add(side);
    window(1.22, 0.83, 0, 0, 0, side, false);
    for (let i = 0; i < 8; i++)
      box(0.055, 1.34, 0.06, wood, -2.02 + i * 0.105, -0.39, 1.64, shell);
    box(4.67, 0.15, 3.38, dark, 0, 0.48, 0, upper);
    box(4.83, 0.075, 3.51, concrete, 0, 0.595, 0, upper);
    // Recessed second storey with balcony, wood accents and a sloping roof.
    box(2.82, 0.96, 2.43, plaster, -0.53, 1.09, -0.18, upper);
    window(1.75, 0.66, -0.53, 1.08, 1.07, upper);
    box(0.62, 0.95, 0.055, wood, -1.58, 1.08, 1.08, upper);
    for (let i = 0; i < 5; i++)
      box(0.035, 0.9, 0.055, trim, -1.82 + i * 0.11, 1.08, 1.13, upper);
    box(1.24, 0.065, 1.19, deck, 1.38, 0.68, 0.74, upper);
    for (let i = 0; i < 5; i++)
      box(0.035, 0.36, 0.035, trim, 0.82 + i * 0.28, 0.9, 1.32, upper);
    box(1.15, 0.04, 0.045, trim, 1.38, 1.09, 1.32, upper);
    const balconyGlass = mat(0x6c9aab, 0.2, 0.05, {
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    box(1.1, 0.29, 0.025, balconyGlass, 1.38, 0.89, 1.32, upper);
    // A low pitched standing-seam roof with fascia and gutters.
    const roof = new T.Group();
    roof.position.set(-0.53, 1.68, -0.18);
    roof.rotation.x = -0.17;
    upper.add(roof);
    box(3.21, 0.12, 2.8, dark, 0, 0, 0, roof);
    box(3.26, 0.055, 2.86, trim, 0, -0.065, 0, roof);
    for (let i = 0; i < 12; i++)
      box(0.023, 0.023, 2.77, trim, -1.48 + i * 0.27, 0.072, 0, roof);
    // Physically shaded photovoltaic cells. Canvas texture is generated locally.
    const texCanvas = document.createElement("canvas");
    texCanvas.width = 512;
    texCanvas.height = 256;
    const ctx = texCanvas.getContext("2d");
    ctx.fillStyle = "#101d2d";
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 12; x++) {
        const px = 7 + x * 42,
          py = 7 + y * 41;
        const shade = (x * 17 + y * 11) % 13;
        ctx.fillStyle = `rgb(${24 + shade},${46 + shade},${74 + shade})`;
        ctx.fillRect(px, py, 38, 37);
        ctx.strokeStyle = "rgba(180,206,222,.28)";
        ctx.lineWidth = 0.7;
        for (let j = 1; j <= 5; j++) {
          ctx.beginPath();
          ctx.moveTo(px, py + j * 6);
          ctx.lineTo(px + 38, py + j * 6);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(212,225,239,.65)";
        ctx.beginPath();
        ctx.moveTo(px + 19, py);
        ctx.lineTo(px + 19, py + 37);
        ctx.stroke();
      }
    const cellTex = new T.CanvasTexture(texCanvas);
    cellTex.encoding = T.sRGBEncoding;
    cellTex.anisotropy = 4;
    const panelMat = mat(0xffffff, 0.32, 0.22, {
      map: cellTex,
      emissive: 0x122e54,
      emissiveIntensity: 0.04,
    });
    const aluminum = mat(0xb3bcc0, 0.42, 0.6);
    function array(parent, x, y, z, w, d) {
      box(w + 0.045, 0.055, d + 0.045, aluminum, x, y, z, parent);
      const pv = mesh(
        new T.PlaneGeometry(w, d),
        panelMat,
        x,
        y + 0.031,
        z,
        parent,
      );
      pv.rotation.x = -Math.PI / 2;
      box(w, 0.035, 0.025, aluminum, x, y + 0.036, z - d / 2, parent);
      box(w, 0.035, 0.025, aluminum, x, y + 0.036, z + d / 2, parent);
    }
    for (let x = 0; x < 2; x++)
      for (let z = 0; z < 2; z++)
        array(roof, -0.7 + x * 1.4, 0.12, -0.6 + z * 1.2, 1.31, 1.1);
    // Outdoor inverter enclosure and conduit: visual detail only.
    box(0.33, 0.43, 0.14, trim, 2.23, -0.35, 0.72, shell);
    box(0.25, 0.3, 0.035, concrete, 2.31, -0.35, 0.72, shell);
    box(0.024, 0.6, 0.024, trim, 2.25, -0.8, 0.72, shell);
    // Landscaping, simplified geometry with natural proportions and restrained colors.
    const leaves = [
      mat(0x47613b, 0.98),
      mat(0x6c8647, 0.98),
      mat(0x385735, 0.98),
    ];
    function tree(x, z, s) {
      const tr = new T.Group();
      tr.position.set(x, -1.315, z);
      tr.scale.setScalar(s);
      group.add(tr);
      cylinder(0.055, 0.085, 0.7, wood, 0, 0.35, 0, tr, 10);
      const spots = [
        [-0.19, 0.79, 0.01, 0.38],
        [0.2, 0.86, 0.05, 0.34],
        [0, 1.12, 0, 0.39],
        [0.03, 0.83, -0.2, 0.33],
      ];
      spots.forEach((a, i) => {
        const leaf = mesh(
          new T.IcosahedronGeometry(a[3], 1),
          leaves[i % 3],
          a[0],
          a[1],
          a[2],
          tr,
        );
        leaf.scale.set(1, 1.22, 1);
      });
    }
    tree(-2.54, -1.24, 1.06);
    tree(2.55, -1.18, 1.19);
    [
      [-1.5, 2.02],
      [2.05, 1.96],
      [-2.64, 0.43],
      [2.64, 0.2],
    ].forEach(([x, z], i) => {
      box(0.63, 0.2, 0.42, concrete, x, -1.21, z);
      box(0.54, 0.035, 0.33, soil, x, -1.09, z);
      for (let j = 0; j < 3; j++) {
        const bush = mesh(
          new T.IcosahedronGeometry(0.15, 1),
          leaves[(i + j) % 3],
          x + (j - 1) * 0.17,
          -0.96,
          z,
        );
        bush.scale.y = 1.25;
      }
    });
    // Interior floor and furnishings are exposed only in the appliance audit.
    const interior = new T.Group();
    group.add(interior);
    interior.visible = false;
    const floor = mat(0xd3b594, 0.9),
      rug = mat(0x596b74, 0.99),
      fabric = mat(0x89908c, 0.99);
    box(4.16, 0.045, 2.78, floor, 0, -1.143, 0, interior);
    for (let i = 0; i < 7; i++)
      box(0.012, 0.004, 2.76, wood, -1.56 + i * 0.52, -1.117, 0, interior);
    box(1.48, 0.03, 1.05, rug, -0.85, -1.105, 0.46, interior);
    box(1.42, 0.27, 0.56, fabric, -1.18, -0.95, -0.36, interior);
    box(1.42, 0.47, 0.14, fabric, -1.18, -0.74, -0.59, interior);
    box(0.14, 0.34, 0.56, fabric, -1.84, -0.84, -0.36, interior);
    box(0.14, 0.34, 0.56, fabric, -0.52, -0.84, -0.36, interior);
    box(0.75, 0.06, 0.46, wood, -1.12, -0.86, 0.48, interior);
    box(0.07, 0.24, 0.07, trim, -1.41, -0.99, 0.36, interior);
    box(0.07, 0.24, 0.07, trim, -0.84, -0.99, 0.6, interior);
    box(1.22, 0.65, 0.48, wood, 0.98, -0.8, -1.03, interior);
    box(1.28, 0.055, 0.53, concrete, 0.98, -0.45, -1.03, interior);
    box(0.44, 0.04, 0.3, trim, 1.19, -0.405, -1.03, interior);
    return {
      group,
      upper,
      ground,
      wallMat: plaster,
      panelMat,
      windowMat,
      box,
      shell,
      interior,
    };
  }

  // Detailed appliance meshes; the small status ring shows selection/power state.
  function buildAppliance(T, index, house) {
    const g = new T.Group();
    const m = (color, roughness = 0.55, metalness = 0.1) =>
      new T.MeshStandardMaterial({ color, roughness, metalness });
    const white = m(0xeeeef0),
      graphite = m(0x28323b),
      silver = m(0x9ca6ae, 0.35, 0.55),
      screen = m(0x142734, 0.22, 0.2);
    const status = new T.MeshStandardMaterial({
      color: 0xef7e2b,
      emissive: 0xef7e2b,
      emissiveIntensity: 0.25,
    });
    const b = (w, h, d, mat, x = 0, y = 0, z = 0) =>
      house.box(w, h, d, mat, x, y, z, g);
    const cyl = (r, h, mat, x, y, z, rx = 0) => {
      const o = new T.Mesh(new T.CylinderGeometry(r, r, h, 24), mat);
      o.rotation.x = rx;
      o.position.set(x, y, z);
      o.castShadow = !MOB;
      g.add(o);
      return o;
    };
    if (index === 0) {
      b(0.92, 0.29, 0.27, white);
      b(0.76, 0.055, 0.1, graphite, 0, -0.095, 0.13);
      for (let j = 0; j < 5; j++)
        b(0.66, 0.008, 0.035, silver, 0, -0.125 + j * 0.014, 0.17);
      b(0.055, 0.018, 0.012, status, 0.34, 0.07, 0.144);
    }
    if (index === 1) {
      b(0.53, 1.03, 0.48, silver);
      b(0.5, 0.37, 0.05, white, 0, 0.315, 0.26);
      b(0.5, 0.59, 0.05, white, 0, -0.185, 0.26);
      b(0.035, 0.18, 0.055, graphite, 0.16, 0.28, 0.31);
      b(0.035, 0.26, 0.055, graphite, 0.16, -0.12, 0.31);
    }
    if (index === 2) {
      b(0.63, 0.66, 0.6, white);
      cyl(0.23, 0.06, silver, 0, -0.045, 0.325, Math.PI / 2);
      cyl(0.175, 0.065, screen, 0, -0.045, 0.36, Math.PI / 2);
      b(0.52, 0.075, 0.035, graphite, 0, 0.25, 0.32);
      cyl(0.036, 0.035, silver, 0.2, 0.25, 0.36, Math.PI / 2);
    }
    if (index === 3) {
      b(0.93, 0.54, 0.065, graphite);
      b(0.87, 0.48, 0.015, screen, 0, 0, 0.04);
      b(0.09, 0.15, 0.07, silver, 0, -0.34, 0);
      b(0.38, 0.035, 0.23, graphite, 0, -0.415, 0);
      b(0.018, 0.012, 0.013, status, 0.38, -0.245, 0.04);
    }
    if (index === 4) {
      cyl(0.19, 0.09, white, 0, 0, 0);
      cyl(0.14, 0.06, status, 0, -0.07, 0);
    }
    const ring = new T.Mesh(
      new T.TorusGeometry(index === 3 ? 0.52 : 0.36, 0.019, 8, 40),
      status,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = index === 1 ? -0.55 : index === 2 ? -0.35 : -0.45;
    g.add(ring);
    ring.visible = false;
    g.userData.status = status;
    g.userData.ring = ring;
    return g;
  }

  function createBolt(T) {
    const shape = new T.Shape();
    [
      [0.3, 1],
      [-0.45, -0.1],
      [-0.02, -0.1],
      [-0.32, -1],
      [0.48, 0.2],
      [0.05, 0.2],
    ].forEach(function (point, i) {
      if (i === 0) shape.moveTo(point[0], point[1]);
      else shape.lineTo(point[0], point[1]);
    });

    return new T.Mesh(
      new T.ExtrudeGeometry(shape, {
        depth: 0.25,
        bevelEnabled: true,
        bevelSize: 0.04,
        bevelThickness: 0.04,
      }),
      material(T, P.orange, 0xd9681b),
    );
  }

  function configureSun(light) {
    light.castShadow = !MOB;
    light.shadow.mapSize.set(1024, 1024);
    Object.assign(light.shadow.camera, {
      left: -6,
      right: 6,
      top: 6,
      bottom: -6,
      near: 0.1,
      far: 25,
    });
    light.shadow.bias = -0.0007;
    light.shadow.normalBias = 0.035;
    light.shadow.camera.updateProjectionMatrix();
  }

  function watchSize(element, callback) {
    if (window.ResizeObserver) {
      new ResizeObserver(callback).observe(element);
    } else {
      window.addEventListener("resize", callback);
    }
  }

  /* -------------------------------------------------------
     3D HERO
  ------------------------------------------------------- */
  function initHero(T) {
    const hero = $(".kw-hero");
    const host = $("#kw3HeroGL");
    if (!hero || !host) return;

    const renderer = createRenderer(T, {
      antialias: !MOB,
      alpha: true,
      powerPreference: "high-performance",
    });
    if (!renderer) return;

    host.appendChild(renderer.domElement);
    hero.classList.add("kw3-gl-on");

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(38, 1, 0.1, 100);

    scene.add(new T.HemisphereLight(0xd7eaff, 0x7b715d, 1.05));
    const sun = new T.DirectionalLight(0xffe4c3, 2.0);
    sun.position.set(5, 8, 6);
    configureSun(sun);
    scene.add(sun);
    const glow = new T.PointLight(0xc4dcff, 0.6, 20);
    glow.position.set(-4, 4, -3);
    scene.add(glow);

    const house = buildHouse(T, 3.5);
    const group = house.group;
    scene.add(group);

    const ring = new T.Mesh(
      new T.TorusGeometry(3.5, 0.016, 8, 96),
      material(T, P.orange, P.orange),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.45;
    group.add(ring);

    const bolt = createBolt(T);
    bolt.scale.setScalar(0.27);
    group.add(bolt);

    const orbs = [0, 1, 2].map(function (i) {
      const color = i % 2 ? 0xffffff : P.orange;
      const orb = new T.Mesh(
        new T.SphereGeometry(0.055, 12, 12),
        material(T, color, color),
      );
      group.add(orb);
      return orb;
    });

    const dustCount = MOB ? 25 : 55;
    const dustData = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustData.length; i++) {
      dustData[i] = (Math.random() - 0.5) * 11;
    }
    const dustGeometry = new T.BufferGeometry();
    dustGeometry.setAttribute("position", new T.BufferAttribute(dustData, 3));
    const dust = new T.Points(
      dustGeometry,
      new T.PointsMaterial({ color: P.orangeSoft, size: 0.025 }),
    );
    scene.add(dust);

    let distance = 11;

    function resize() {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;

      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      const halfHeight = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      distance = clamp(
        Math.max(10.5, 9 / (2 * halfHeight * camera.aspect)),
        10.5,
        20,
      );
    }

    resize();
    watchSize(host, resize);

    let visible = true;
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }).observe(hero);
    }

    let tx = 0;
    let ty = 0;
    if (!MOB) {
      window.addEventListener(
        "pointermove",
        function (event) {
          tx = (event.clientX / window.innerWidth - 0.5) * 60;
          ty = (event.clientY / window.innerHeight - 0.5) * -40;
        },
        { passive: true },
      );
    }

    let stopped = false;
    renderer.domElement.addEventListener("webglcontextlost", function (event) {
      event.preventDefault();
      stopped = true;
      hero.classList.remove("kw3-gl-on");
    });

    let t = 0;

    function frame() {
      if (stopped) return;
      window.requestAnimationFrame(frame);
      if (!visible || doc.hidden) return;

      t += RM ? 0 : 0.012;
      group.rotation.y = -0.48 + Math.sin(t * 0.24) * 0.3 + tx * 0.004;

      camera.position.set(tx * 0.018, 4.25 - ty * 0.018, distance);
      camera.lookAt(0, 0.5, 0);

      bolt.rotation.y = t * 2;
      bolt.position.set(0, 2.35 + Math.sin(t * 2) * 0.06, 0);

      orbs.forEach(function (orb, i) {
        const a = t * 1.4 + i * 1.2566;
        orb.position.set(
          Math.cos(a) * 3.9,
          -0.2 + Math.sin(a * 2) * 0.3,
          Math.sin(a) * 3.9,
        );
      });

      dust.rotation.y = t * 0.1;
      renderer.render(scene, camera);
    }

    if (RM) {
      group.rotation.y = -0.48;
      bolt.position.set(0, 2.35, 0);
      camera.position.set(0, 4.25, distance);
      camera.lookAt(0, 0.5, 0);
      renderer.render(scene, camera);
      window.addEventListener("resize", function () {
        resize();
        camera.position.set(0, 4.25, distance);
        camera.lookAt(0, 0.5, 0);
        renderer.render(scene, camera);
      });
    } else {
      frame();
    }
  }

  /* -------------------------------------------------------
     SCROLL STORY: a day with KiloWatch
  ------------------------------------------------------- */
  const APPLIANCES = [
    // name, watts, hours per day, box size, position
    ["Air conditioner", 1500, 8, [0.9, 0.3, 0.3], [-0.7, -0.05, -0.85]],
    ["Refrigerator", 150, 24, [0.45, 1, 0.45], [1, -0.85, -0.7]],
    ["Washing machine", 500, 1, [0.55, 0.55, 0.55], [0.3, -1.1, 0.5]],
    ["Television", 100, 5, [0.9, 0.5, 0.08], [-0.8, -0.7, 0.9]],
    ["Lights", 60, 6, null, [0, -0.2, 0]],
  ];

  const HOUR_KEYS = [
    [0, 6.5],
    [0.1, 8],
    [0.3, 11],
    [0.5, 13],
    [0.7, 18.5],
    [0.9, 22],
    [1, 23.5],
  ];

  function hourAt(p) {
    for (let i = 1; i < HOUR_KEYS.length; i++) {
      if (p <= HOUR_KEYS[i][0]) {
        const a = HOUR_KEYS[i - 1];
        const b = HOUR_KEYS[i];
        return a[1] + ((b[1] - a[1]) * (p - a[0])) / (b[0] - a[0]);
      }
    }
    return HOUR_KEYS[HOUR_KEYS.length - 1][1];
  }

  function clockText(hour) {
    const minutes = Math.round(hour * 60);
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return (
      ((h + 11) % 12) +
      1 +
      ":" +
      String(m).padStart(2, "0") +
      " " +
      (h % 24 < 12 ? "AM" : "PM")
    );
  }

  // v5: controls remain usable even without WebGL or with reduced motion.
  let storyControls = null;
  function initStoryControls() {
    const section = $("#kw3Story"),
      controls = $("#kw5TimeControls");
    if (!section || !controls) return;
    const select = $("#kw5TimeSelect"),
      prev = $("#kw5Prev"),
      next = $("#kw5Next");
    const count = $("#kw5StageCount"),
      clock = $("#kw3Clock");
    const announce = $("#kw5TimeAnnouncement"),
      help = $(".kw5-time-help", controls);
    const steps = $$(".kw3-step", section);
    const points = [0.1, 0.3, 0.5, 0.7, 0.9];
    let current = 0;
    let jump3d = null;
    function sync(i) {
      current = clamp(i, 0, points.length - 1);
      select.value = String(current);
      prev.disabled = current === 0;
      next.disabled = current === points.length - 1;
      count.textContent = current + 1 + " of " + points.length;
    }
    function fallback(i) {
      steps.forEach(function (el, k) {
        el.classList.toggle("is-on", k === i);
        el.setAttribute("aria-hidden", String(k !== i));
      });
      clock.textContent = clockText(hourAt(points[i]));
    }
    function choose(i) {
      sync(i);
      if (jump3d && section.classList.contains("is-3d"))
        jump3d(points[current]);
      else fallback(current);
      announce.textContent = "Selected " + select.options[current].textContent;
    }
    select.addEventListener("change", function () {
      choose(Number(select.value));
    });
    prev.addEventListener("click", function () {
      choose(current - 1);
    });
    next.addEventListener("click", function () {
      choose(current + 1);
    });
    section.classList.add("kw5-guided");
    controls.hidden = false;
    sync(0);
    fallback(0);
    const fallbackHelp =
      'Choose a time to explore the sample day. <a href="#app" class="kw3-skip">Skip entire story</a>';
    const liveHelp =
      'Choose a time or continue scrolling. <a href="#app" class="kw3-skip">Skip entire story</a>';
    help.innerHTML = fallbackHelp; // fixed, trusted copy; no user input
    storyControls = {
      choose: choose,
      sync: sync,
      connect: function (jump, manual) {
        jump3d = jump;
        help.innerHTML = manual ? fallbackHelp : liveHelp;
      },
      disconnect: function () {
        jump3d = null;
        fallback(current);
        help.innerHTML = fallbackHelp;
      },
    };
  }

  function initStory(T) {
    const section = $("#kw3Story");
    const host = $("#kw3StoryGL");
    if (!section || !host || RM) return; // reduced motion uses the existing text fallback

    const renderer = createRenderer(T, {
      antialias: !MOB,
      powerPreference: "high-performance",
    });
    if (!renderer) return;

    host.appendChild(renderer.domElement);
    section.classList.add("is-3d");
    // Avoid viewport-height pinning on touch devices and compact screens.
    const manualQuery = window.matchMedia(
      "(max-width: 860px), (pointer: coarse), (max-height: 620px)",
    );
    let manual = manualQuery.matches;
    let manualProgress = 0.1;
    section.classList.toggle("kw5-manual-story", manual);
    if (manual)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));

    const steps = $$(".kw3-step", section);
    const rail = $$("#kw3Rail button");
    const adv = $("#kw3Adv");
    const clock = $("#kw3Clock");
    const hud = $("#kw3Hud");
    const audit = $("#kw3Audit");
    const chSol = $("#kw3Sol");
    const chUse = $("#kw3Use");
    const chNet = $("#kw3Net");
    const chBill = $("#kw3Bill");

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(38, 1, 0.1, 100);
    const ambient = new T.HemisphereLight(0xc1dcff, 0x77715b, 0.85);
    const sunLight = new T.DirectionalLight(0xffffff, 1);
    scene.add(ambient);
    configureSun(sunLight);
    scene.add(sunLight);

    const house = buildHouse(T, 4.5);
    const group = house.group;
    scene.add(group);

    // Street lamps around the platform
    const lampMat = material(T, 0xfff1c2, 0xffc24a);
    [
      [3.9, 2.2],
      [-3.9, 2.2],
      [3.9, -2.2],
      [-3.9, -2.2],
    ].forEach(function (pos) {
      const post = new T.Mesh(
        new T.CylinderGeometry(0.05, 0.05, 1.4, 12),
        material(T, P.navyLight),
      );
      post.position.set(pos[0], -0.67, pos[1]);
      const bulb = new T.Mesh(new T.SphereGeometry(0.17, 16, 16), lampMat);
      bulb.position.set(pos[0], 0.1, pos[1]);
      group.add(post);
      group.add(bulb);
    });

    // Sun and moon
    const sun = new T.Mesh(
      new T.SphereGeometry(0.45, 32, 32),
      new T.MeshBasicMaterial({ color: 0xffb347 }),
    );
    const moon = new T.Mesh(
      new T.SphereGeometry(0.3, 32, 32),
      new T.MeshBasicMaterial({ color: 0xf2f6ff }),
    );
    scene.add(sun);
    scene.add(moon);

    // Step 1: pulsing bolt above the home
    const bolt = createBolt(T);
    group.add(bolt);

    // Step 2: appliances inside the home (tap to inspect)
    const appliances = new T.Group();
    group.add(appliances);
    const on = APPLIANCES.map(function () {
      return true;
    });
    let selected = 0;

    const locations = [
      [-1.35, 0.04, -1.08],
      [1.7, -0.6, -0.66],
      [1.35, -0.78, 0.54],
      [-0.98, -0.48, 1.02],
      [0.12, 0.12, -0.15],
    ];
    const meshes = APPLIANCES.map(function (a, i) {
      const mesh = buildAppliance(T, i, house);
      mesh.position.set(...locations[i]);
      mesh.userData.baseY = locations[i][1];
      mesh.traverse((o) => {
        o.userData.applianceIndex = i;
      });
      appliances.add(mesh);
      return mesh;
    });

    // Step 4: ring around the home for the advisory
    const warnRing = new T.Mesh(
      new T.TorusGeometry(3.6, 0.06, 12, 120),
      material(T, P.orange, P.orange),
    );
    warnRing.rotation.x = Math.PI / 2;
    warnRing.position.y = -1.3;
    group.add(warnRing);

    // Step 3: the electricity bill, filling toward the budget
    const bill = new T.Group();
    house.box(1.4, 1.9, 0.06, material(T, 0xffffff), 0, 0, 0, bill);
    house.box(
      1.4,
      0.35,
      0.08,
      material(T, P.orange, 0xb84f0d),
      0,
      0.78,
      0,
      bill,
    );
    house.box(1, 1, 0.08, material(T, P.navy), 0, -0.15, 0, bill);
    const billFill = house.box(
      0.9,
      1,
      0.1,
      material(T, P.orange, 0xb84f0d),
      0,
      -0.15,
      0.01,
      bill,
    );
    bill.position.set(3.2, 0.2, 1.2);
    group.add(bill);

    // Sun beam to the solar panels
    // The beam's two end points are updated in place (no new buffers per frame)
    const beamPoints = new Float32Array(6);
    const beamAttribute = new T.BufferAttribute(beamPoints, 3);
    const beamGeometry = new T.BufferGeometry();
    beamGeometry.setAttribute("position", beamAttribute);
    const beam = new T.Line(
      beamGeometry,
      new T.LineBasicMaterial({ color: 0xffb347 }),
    );
    beam.frustumCulled = false;
    scene.add(beam);

    const skyDay = new T.Color(0x87a9c3);
    const skyNight = new T.Color(P.night);
    const skyDusk = new T.Color(0xd29672);
    const beamTarget = new T.Vector3();

    let baseDistance = 11;

    let lastWidth = 0,
      lastHeight = 0;
    function resize() {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h || (w === lastWidth && h === lastHeight)) return;
      lastWidth = w;
      lastHeight = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      const halfHeight = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      baseDistance = clamp(
        Math.max(11, 10 / (2 * halfHeight * camera.aspect)),
        11,
        22,
      );
    }

    resize();
    watchSize(host, resize);

    /* ----- appliance audit panel ----- */
    const chipBox = $("#kw3AChips");
    const kwhOf = function (i) {
      return (APPLIANCES[i][1] * APPLIANCES[i][2] * 30) / 1000;
    };

    if (chipBox) {
      chipBox.innerHTML = APPLIANCES.map(function (a, i) {
        return '<button type="button" data-i="' + i + '">' + a[0] + "</button>";
      }).join("");
    }

    function updateAudit() {
      meshes.forEach(function (mesh, i) {
        mesh.userData.status.color.set(on[i] ? P.orange : 0x71808c);
        mesh.userData.status.emissive.set(on[i] ? P.orange : 0x000000);
        mesh.userData.ring.visible = selected === i;
      });

      const kwh = kwhOf(selected);
      setText($("#kw3AName"), APPLIANCES[selected][0]);
      setText(
        $("#kw3AInfo"),
        Math.round(kwh) + " kWh and " + peso(kwh * RATE) + " per month",
      );
      setText($("#kw3AToggle"), on[selected] ? "Switch off" : "Switch on");

      let total = 0;
      APPLIANCES.forEach(function (a, i) {
        if (on[i]) total += kwhOf(i) * RATE;
      });
      setText($("#kw3ATotal"), peso(total));

      $$("button", chipBox).forEach(function (button, i) {
        button.classList.toggle("is-sel", i === selected);
        button.setAttribute("aria-pressed", String(i === selected));
      });
    }

    if (chipBox) {
      chipBox.addEventListener("click", function (event) {
        const button = event.target.closest("button");
        if (!button) return;
        selected = Number(button.getAttribute("data-i"));
        updateAudit();
      });
    }

    const toggle = $("#kw3AToggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        on[selected] = !on[selected];
        updateAudit();
      });
    }

    updateAudit();

    const cur = [0, 0, 0, 0, 0]; // eased visibility of each step's props
    const raycaster = new T.Raycaster();
    const pointer = new T.Vector2();

    renderer.domElement.addEventListener("pointerdown", function (event) {
      if (cur[1] < 0.6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);

      const hit = raycaster.intersectObjects(meshes, true)[0];
      if (hit) {
        selected = hit.object.userData.applianceIndex;
        updateAudit();
      }
    });

    /* ----- rail and time controls: direct jump to the same story progress ----- */
    let jumpRequested = false;
    const pin = $(".kw3-pin", section);
    // Match the actual sticky element's height, not the changing visual viewport.
    function storySpan() {
      return Math.max(1, section.offsetHeight - pin.offsetHeight);
    }
    function jumpToProgress(progress) {
      jumpRequested = true;
      if (manual) {
        manualProgress = clamp(progress, 0, 1);
        return; // keep the visitor's scroll position unchanged
      }
      const top = section.getBoundingClientRect().top + window.pageYOffset;
      window.scrollTo({
        top: top + progress * storySpan(),
        behavior: "instant",
      });
    }
    rail.forEach(function (button, i) {
      button.addEventListener("click", function () {
        if (storyControls) storyControls.choose(i);
        else jumpToProgress(i * 0.2 + 0.1);
      });
    });
    if (storyControls) storyControls.connect(jumpToProgress, manual);

    /* ----- render loop ----- */
    let smooth = manual ? manualProgress : 0;
    let t = 0;
    let lastStep = -1;
    let stopped = false;
    let lastFrame = -Infinity;
    function updateStoryMode() {
      if (stopped || manual === manualQuery.matches) return;
      manual = manualQuery.matches;
      if (manual) {
        manualProgress = (Math.max(0, lastStep) + 0.5) / 5;
        smooth = manualProgress;
      }
      section.classList.toggle("kw5-manual-story", manual);
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, manual ? 1 : 2),
      );
      lastWidth = lastHeight = 0;
      resize();
      if (storyControls) storyControls.connect(jumpToProgress, manual);
      jumpRequested = true;
    }
    if (manualQuery.addEventListener)
      manualQuery.addEventListener("change", updateStoryMode);
    else manualQuery.addListener(updateStoryMode);

    renderer.domElement.addEventListener("webglcontextlost", function (event) {
      event.preventDefault();
      stopped = true;
      section.classList.remove("is-3d", "kw5-manual-story");
      if (storyControls) storyControls.disconnect();
    });

    function frame() {
      if (stopped) return;
      window.requestAnimationFrame(frame);
      if (doc.hidden) return;

      const rect = section.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;

      const now = performance.now();
      if (manual && !jumpRequested && now - lastFrame < 1000 / 30) return;
      lastFrame = now;
      const p = manual ? manualProgress : clamp(-rect.top / storySpan(), 0, 1);
      if (jumpRequested) {
        smooth = p;
        jumpRequested = false;
      } else smooth += (p - smooth) * 0.08;
      t += manual ? 0.04 : 0.02;

      const hour = hourAt(manual ? p : smooth);
      const angle = (Math.PI * (hour - 6)) / 12;
      const s = Math.sin(angle);
      const day = clamp(s * 2 + 0.2, 0, 1);
      const step = Math.min(4, Math.floor(p * 5));

      sun.position.set(-Math.cos(angle) * 6, s * 5 - 1, -2);
      sun.visible = s > -0.1;
      moon.position.set(Math.cos(angle) * 6, -s * 5 - 1, -2);
      moon.visible = s < 0.1;

      sunLight.position.set(
        sun.position.x,
        Math.max(2.5, sun.position.y + 3),
        5,
      );
      sunLight.intensity = Math.max(0.08, s) * 2.1;
      ambient.intensity = 0.38 + day * 0.72;

      const sky = skyNight.clone().lerp(skyDay, day);
      if (s > -0.35)
        sky.lerp(skyDusk, Math.max(0, 1 - Math.abs(s) / 0.35) * 0.45);
      renderer.setClearColor(sky);

      // A gradual fade, not rapid flashing, for the example interruption.
      const outage = clamp((p - 0.8) / 0.2, 0, 1);
      const flicker = step === 4 ? Math.max(0.02, 1 - outage * 3) : 1;
      house.panelMat.emissiveIntensity = day * 0.06;
      house.windowMat.emissiveIntensity = 0.08 + (1 - day) * 0.85 * flicker;
      lampMat.emissiveIntensity = (1 - day) * 0.8 * flicker;

      for (let k = 0; k < cur.length; k++) {
        cur[k] += ((step === k ? 1 : 0) - cur[k]) * 0.12;
      }

      group.rotation.y = -0.45 + smooth * 0.8;
      camera.position.set(0, 4.3 + cur[1] * 3.5, baseDistance + cur[1] * 2.2);
      camera.lookAt(0, 0.4 + cur[1] * 0.4, 0);

      // Step 1: bolt
      bolt.rotation.y = t * 2;
      bolt.scale.setScalar(
        0.18 + cur[0] * 0.13 + Math.sin(t * 2) * 0.015 * cur[0],
      );
      bolt.position.y = 2.35 + cur[1] * 2.3;

      // Step 2: roof lifts, walls turn see-through, appliances appear
      house.upper.position.y = cur[1] * 2.45;
      house.shell.visible = cur[1] < 0.45;
      house.interior.visible = cur[1] >= 0.25;
      house.wallMat.opacity = 1;
      appliances.visible = cur[1] >= 0.25;
      appliances.scale.setScalar(cur[1] + 0.001);
      meshes.forEach(function (mesh, i) {
        const target =
          mesh.userData.baseY +
          (selected === i ? 0.12 : 0) +
          (on[i] ? 0 : -0.05);
        mesh.position.y += (target - mesh.position.y) * 0.15;
        mesh.rotation.y = 0;
      });

      // Step 3: bill fills toward the budget
      const q = clamp((p - 0.6) / 0.2, 0, 1);
      const billAmount = (300 + q * 90) * RATE;
      const fill = Math.min(1, billAmount / BUDGET);
      bill.scale.setScalar(cur[3] + 0.001);
      bill.rotation.y = -group.rotation.y;
      billFill.scale.y = fill + 0.001;
      billFill.position.y = -0.65 + fill * 0.5;

      // Step 4: warning ring
      warnRing.scale.setScalar(cur[4] * (1 + 0.06 * Math.sin(t * 6)) + 0.001);

      // Step 3 (solar): beam from the sun to the panels
      beam.visible = cur[2] > 0.5 && s > 0;
      if (beam.visible) {
        group.updateMatrixWorld(true);
        beamTarget.set(-0.53, 1.85, 0);
        group.localToWorld(beamTarget);
        beamPoints[0] = sun.position.x;
        beamPoints[1] = sun.position.y;
        beamPoints[2] = sun.position.z;
        beamPoints[3] = beamTarget.x;
        beamPoints[4] = beamTarget.y;
        beamPoints[5] = beamTarget.z;
        beamAttribute.needsUpdate = true;
      }

      renderer.render(scene, camera);

      /* ----- HUD (text only changes when the value changes) ----- */
      setText(clock, clockText(hour));

      const generated = Math.max(0, s) * 5;
      const use = 1.1 + (1 - day) * 0.9 + (step === 1 ? 0.8 : 0);
      const net = generated - use;

      setText(chSol, "Solar " + generated.toFixed(1) + " kW");
      setText(
        chUse,
        step === 4 ? "Home 0.0 kW" : "Home " + use.toFixed(1) + " kW",
      );

      if (step === 4) {
        setText(chNet, "Grid interrupted");
        chNet.className = "kw3-chip is-warn";
      } else {
        setText(
          chNet,
          net >= 0
            ? "Exporting " + net.toFixed(1) + " kW"
            : "Importing " + (-net).toFixed(1) + " kW",
        );
        chNet.className = "kw3-chip" + (net >= 0 ? "" : " is-warn");
      }

      setText(
        chBill,
        step === 3
          ? "Bill " + peso(billAmount) + " of " + peso(BUDGET) + " budget"
          : "",
      );

      if (adv) adv.classList.toggle("is-on", step === 4 && outage > 0.3);

      if (step !== lastStep) {
        if (storyControls) storyControls.sync(step);
        steps.forEach(function (el, i) {
          el.classList.toggle("is-on", i === step);
          el.setAttribute("aria-hidden", String(i !== step));
        });
        rail.forEach(function (button, i) {
          button.classList.toggle("is-on", i === step);
          if (i === step) button.setAttribute("aria-current", "step");
          else button.removeAttribute("aria-current");
        });
        if (audit) audit.classList.toggle("is-on", step === 1);
        if (hud) hud.classList.toggle("is-hidden", step === 1);
        lastStep = step;
      }
    }

    frame();
  }

  /* -------------------------------------------------------
     PHONE PREVIEW
  ------------------------------------------------------- */
  function initPhone() {
    const stage = $("#kw3PhoneStage");
    if (!stage) return;

    const tilt = $("#kw3PhoneTilt");
    const tabs = $$("#kw3Tabs button");
    const screens = $$(".kw3-screen-pane", stage);

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        tabs.forEach(function (other) {
          other.classList.toggle("is-on", other === tab);
          other.setAttribute("aria-selected", String(other === tab));
        });
        screens.forEach(function (pane, i) {
          pane.classList.toggle("is-on", i === index);
        });
      });
    });

    function fillBars(id, values) {
      const el = $(id);
      if (!el) return;
      el.innerHTML = values
        .map(function (v) {
          return '<span style="height:' + v * 100 + '%"></span>';
        })
        .join("");
    }

    fillBars(
      "#kw3UsageBars",
      [0.3, 0.4, 0.35, 0.5, 0.7, 0.9, 0.8, 0.6, 0.75, 1, 0.85, 0.55],
    );
    fillBars("#kw3HistoryBars", [0.6, 0.7, 0.55, 0.8, 0.75, 0.68]);
    fillBars(
      "#kw3SolarBars",
      [0.05, 0.2, 0.45, 0.7, 0.9, 1, 0.9, 0.7, 0.45, 0.2, 0.05],
    );

    // Live load bars
    const live = $("#kw3LiveBars");
    const out = $("#kw3LiveKw");
    const out2 = $("#kw3LiveKw2");
    if (live) {
      const history = [];
      for (let i = 0; i < 18; i++) history.push(0.4 + Math.random() * 0.5);
      live.innerHTML = history
        .map(function () {
          return "<span></span>";
        })
        .join("");

      let value = 0.8;
      let visible = true;

      if (window.IntersectionObserver) {
        new IntersectionObserver(function (entries) {
          visible = entries[0].isIntersecting;
        }).observe(stage);
      }

      const spans = $$("span", live);

      function tick() {
        value = clamp(value + (Math.random() - 0.5) * 0.3, 0.4, 1.7);
        history.push(value / 1.8);
        history.shift();
        spans.forEach(function (span, i) {
          span.style.height = history[i] * 100 + "%";
        });
        setText(out, value.toFixed(2));
        setText(out2, value.toFixed(1));
      }

      tick();
      window.setInterval(function () {
        if (!doc.hidden && visible && !RM) tick();
      }, 1200);
    }

    // Pointer tilt (desktop only)
    if (tilt && !RM && !MOB) {
      stage.addEventListener("pointermove", function (event) {
        const rect = stage.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        tilt.style.transform =
          "rotateY(" + x * 24 + "deg) rotateX(" + -y * 16 + "deg)";
      });
      stage.addEventListener("pointerleave", function () {
        tilt.style.transform = "";
      });
    }
  }

  /* -------------------------------------------------------
     HOME ENERGY CALCULATOR
  ------------------------------------------------------- */
  const SHARES = {
    apartment: [
      ["Air conditioner", 0.4],
      ["Refrigerator", 0.2],
      ["Electronics", 0.12],
      ["Lighting", 0.1],
      ["Washing machine", 0.08],
      ["Other", 0.1],
    ],
    house: [
      ["Air conditioner", 0.45],
      ["Refrigerator", 0.14],
      ["Electronics", 0.12],
      ["Lighting", 0.1],
      ["Washing machine", 0.06],
      ["Other", 0.13],
    ],
  };

  function initCalculator() {
    const kwhInput = $("#kw3CalcKwh");
    const rateInput = $("#kw3CalcRate");
    const solarInput = $("#kw3CalcSolar");
    const list = $("#kw3CalcList");
    if (!kwhInput || !rateInput || !solarInput || !list) return;

    const buttons = $$(".kw3-seg button");
    let home = "apartment";

    function calculate() {
      const kwh = Number(kwhInput.value);
      const rate = Number(rateInput.value);
      const netKwh = solarInput.checked ? kwh * 0.7 : kwh; // solar offsets about 30%
      const bill = netKwh * rate;

      setText($("#kw3CalcKwhOut"), String(kwh));
      setText($("#kw3CalcRateOut"), "\u20b1" + rate.toFixed(2));
      setText($("#kw3CalcBill"), fmt(bill));

      const rows = SHARES[home].map(function (row) {
        return [row[0], bill * row[1]];
      });
      const top = rows[0];

      list.innerHTML = rows
        .map(function (row) {
          const width = top[1] > 0 ? (row[1] / top[1]) * 100 : 0;
          return (
            '<div class="kw3-calc-row"><span>' +
            row[0] +
            "</span>" +
            '<div class="kw3-track"><div style="width:' +
            width +
            '%"></div></div>' +
            "<strong>" +
            peso(row[1]) +
            "</strong></div>"
          );
        })
        .join("");

      const saving = top[1] * 0.2;
      setText($("#kw3CalcSave"), "Save about " + peso(saving) + " a month");
      setText(
        $("#kw3CalcSave2"),
        "Using your " +
          top[0].toLowerCase() +
          " 20% less is about " +
          peso(saving * 12) +
          " a year.",
      );
    }

    [kwhInput, rateInput, solarInput].forEach(function (input) {
      input.addEventListener("input", calculate);
    });

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        home =
          button.getAttribute("data-home") === "house" ? "house" : "apartment";
        buttons.forEach(function (other) {
          other.classList.toggle("is-on", other === button);
          other.setAttribute("aria-pressed", String(other === button));
        });
        calculate();
      });
    });

    calculate();
  }

  /* -------------------------------------------------------
     START
  ------------------------------------------------------- */
  function start() {
    safe("navbar", initNavbar);
    safe("phone", initPhone);
    safe("calculator", initCalculator);
    safe("story controls", initStoryControls);

    const T = window.THREE;
    if (!T) {
      console.warn(
        "KiloWatch landing: three.js not loaded, using static content.",
      );
      return;
    }

    safe("hero", function () {
      initHero(T);
    });
    safe("story", function () {
      try {
        initStory(T);
      } catch (error) {
        const section = $("#kw3Story");
        if (section) section.classList.remove("is-3d");
        if (storyControls) storyControls.disconnect();
        throw error;
      }
    });
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/* v4: independent feature demonstrations; no API or persistence. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const set = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };
  const peso = (n) =>
    "₱" +
    n.toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const number = (id) => Number($(id).value);
  const hour = (h) =>
    String(Math.floor(h)).padStart(2, "0") + ":" + (h % 1 ? "30" : "00");
  function init() {
    const menu = $("kw4NavFeatures");
    if (menu) {
      menu.addEventListener("click", (e) => {
        if (e.target.closest("a")) menu.open = false;
      });
      document.addEventListener("click", (e) => {
        if (!menu.contains(e.target)) menu.open = false;
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && menu.open) {
          menu.open = false;
          if (innerWidth >= 1024) menu.querySelector("summary").focus();
        }
      });
      matchMedia("(min-width: 1024px)").addEventListener("change", () => {
        menu.open = false;
      });
    }
    if (!$("kw4UsageChart")) return;
    const profiles = {
      weekday: [
        0.35, 0.3, 0.28, 0.28, 0.32, 0.45, 0.8, 1.1, 0.7, 0.55, 0.5, 0.6, 0.8,
        0.75, 0.65, 0.55, 0.7, 0.9, 1.2, 1.5, 1.3, 0.9, 0.65, 0.45,
      ],
      weekend: [
        0.35, 0.32, 0.3, 0.29, 0.3, 0.36, 0.48, 0.64, 0.85, 1.05, 1.15, 1.2,
        1.3, 1.15, 1.05, 0.95, 0.9, 1.05, 1.3, 1.45, 1.4, 1.1, 0.8, 0.5,
      ],
    };
    function renderUsage() {
      const a = profiles[$("kw4Profile").value],
        max = Math.max(...a);
      set("kw4UsageTotal", a.reduce((x, y) => x + y, 0).toFixed(2) + " kWh");
      set("kw4UsagePeak", hour(a.indexOf(max)));
      const chart = $("kw4UsageChart");
      chart.replaceChildren();
      a.forEach((v, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "kw4-bar";
        b.style.setProperty("--bar", (v / 1.6) * 100 + "%");
        b.setAttribute("aria-label", hour(i) + ": " + v.toFixed(2) + " kWh");
        b.setAttribute("aria-pressed", "false");
        b.title = hour(i) + " · " + v.toFixed(2) + " kWh";
        b.addEventListener("click", () => {
          chart
            .querySelectorAll("button")
            .forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
          set(
            "kw4UsageDetail",
            hour(i) + "–" + hour((i + 1) % 24) + " · " + v.toFixed(2) + " kWh",
          );
        });
        chart.append(b);
      });
      set("kw4UsageDetail", "Select an hour to inspect its consumption.");
    }
    $("kw4Profile").addEventListener("change", renderUsage);
    renderUsage();
    const appliances = [
      ["Air conditioner", 1200, 8],
      ["Refrigerator", 150, 12],
      ["Electric fan", 60, 8],
      ["Television", 100, 5],
      ["LED lighting", 40, 6],
    ];
    const list = $("kw4Appliances");
    appliances.forEach(([name, w, h], i) => {
      const item = document.createElement("div");
      item.className = "kw4-appliance";
      item.innerHTML = `<input type="checkbox" checked id="kw4Enabled${i}" aria-label="Include ${name}"><label for="kw4Enabled${i}">${name}<small>${w} W · 1 unit</small></label><strong id="kw4Energy${i}"></strong><div class="kw4-hours"><label for="kw4Hours${i}">Hours/day</label><input type="range" id="kw4Hours${i}" min="0" max="24" step="0.5" value="${h}"><output id="kw4HoursOut${i}"></output></div>`;
      list.append(item);
    });
    function renderAppliances() {
      let sum = 0;
      appliances.forEach(([, w], i) => {
        const h = number("kw4Hours" + i),
          v = $("kw4Enabled" + i).checked ? (w * h) / 1000 : 0;
        sum += v;
        set("kw4HoursOut" + i, h + "h");
        set("kw4Energy" + i, v.toFixed(2) + " kWh");
      });
      set("kw4ApplianceEnergy", sum.toFixed(2) + " kWh");
      set("kw4ApplianceCost", peso(sum * 30 * 12));
    }
    list.addEventListener("input", renderAppliances);
    renderAppliances();
    function renderSolar() {
      const h = number("kw4Hour"),
        load = number("kw4Load"),
        generation =
          h > 6 && h < 18
            ? Math.max(0, 5 * Math.sin((Math.PI * (h - 6)) / 12))
            : 0,
        net = generation - load;
      set("kw4HourOut", hour(h));
      set("kw4LoadOut", load.toFixed(1) + " kW");
      set("kw4Generation", generation.toFixed(1) + " kW");
      set(
        "kw4Grid",
        Math.abs(net) < 0.05
          ? "Balanced"
          : (net > 0 ? "Export " : "Import ") +
              Math.abs(net).toFixed(1) +
              " kW",
      );
      const sun = $("kw4Sun");
      sun.setAttribute(
        "cx",
        String(42 + Math.max(0, Math.min(1, (h - 6) / 12)) * 280),
      );
      sun.setAttribute("cy", String(95 - generation * 12));
      sun.style.opacity = generation > 0 ? "1" : "0";
      $("kw4Flow").classList.toggle("is-import", net < 0);
      $("kw4Flow").style.visibility =
        Math.abs(net) < 0.05 ? "hidden" : "visible";
    }
    ["kw4Hour", "kw4Load"].forEach((id) =>
      $(id).addEventListener("input", renderSolar),
    );
    renderSolar();
    function renderBill() {
      const k = number("kw4BillKwh"),
        r = number("kw4BillRate"),
        budget = number("kw4Budget"),
        bill = k * r,
        percent = (bill / budget) * 100;
      set("kw4BillKwhOut", k + " kWh");
      set("kw4BillRateOut", peso(r));
      set("kw4BudgetOut", peso(budget));
      set("kw4BillResult", peso(bill));
      set("kw4BudgetPct", percent.toFixed(0) + "%");
      $("kw4BudgetFill").style.width = Math.min(percent, 100) + "%";
      $("kw4BudgetFill").classList.toggle("is-over", bill > budget);
      set(
        "kw4BudgetStatus",
        bill > budget
          ? "Over budget by " + peso(bill - budget)
          : peso(budget - bill) + " remaining in the sample budget",
      );
    }
    ["kw4BillKwh", "kw4BillRate", "kw4Budget"].forEach((id) =>
      $(id).addEventListener("input", renderBill),
    );
    renderBill();
    $("kw4AdvisoryToggle").addEventListener("click", function () {
      const show = this.getAttribute("aria-pressed") !== "true";
      this.setAttribute("aria-pressed", String(show));
      this.textContent = show
        ? "Hide example advisory"
        : "Show example advisory";
      set(
        "kw4AdvisoryTitle",
        show ? "Example: scheduled maintenance" : "Service status unavailable",
      );
      set(
        "kw4AdvisoryBody",
        show
          ? "Fictional maintenance window: 8 AM–12 PM. Not an actual Meralco advisory."
          : "No verified utility feed is connected to this preview.",
      );
    });
    let photoUrl = null;
    function clearPhoto() {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = null;
      const preview = $("kw4PhotoPreview");
      preview.hidden = true;
      preview.removeAttribute("src");
      $("kw4RemovePhoto").hidden = true;
      $("kw4Photo").value = "";
    }
    function attach(file) {
      clearPhoto();
      if (!file) return;
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024 ||
        !file.size
      ) {
        set(
          "kw4ReportStatus",
          "Choose a non-empty PNG, JPEG or WEBP image no larger than 5 MB.",
        );
        return;
      }
      photoUrl = URL.createObjectURL(file);
      const preview = $("kw4PhotoPreview");
      preview.src = photoUrl;
      preview.hidden = false;
      $("kw4RemovePhoto").hidden = false;
      set("kw4ReportStatus", "Image attached locally.");
    }
    $("kw4PhotoPreview").addEventListener("error", () => {
      clearPhoto();
      set("kw4ReportStatus", "This image could not be decoded.");
    });
    $("kw4Photo").addEventListener("change", (e) => attach(e.target.files[0]));
    $("kw4Description").addEventListener("paste", (e) => {
      const item = Array.from(e.clipboardData?.items || []).find(
        (i) => i.kind === "file" && i.type.startsWith("image/"),
      );
      if (item) {
        e.preventDefault();
        attach(item.getAsFile());
      }
    });
    $("kw4RemovePhoto").addEventListener("click", () => {
      clearPhoto();
      set("kw4ReportStatus", "Attachment removed.");
    });
    $("kw4ReportForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!$("kw4Description").value.trim()) {
        set("kw4ReportStatus", "Enter an example description first.");
        return;
      }
      set(
        "kw4ReportStatus",
        "Preview ready: " +
          $("kw4ReportType").value +
          (photoUrl ? " with an image." : ".") +
          " Nothing was sent or saved.",
      );
    });
    window.addEventListener("pagehide", clearPhoto);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
