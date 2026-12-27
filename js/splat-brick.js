/* Brickstreet Delicatessen — 3D Kiln-Brick, Mustard-Seed & Morning-Steam Gaussian Splatter
   Two-layer NormalBlending + AdditiveBlending Three.js splats · Zero head tracking */
import * as THREE from 'https://esm.sh/three@0.170.0';

(function () {
  const canvas = document.getElementById('splat-canvas');
  if (!canvas) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.matchMedia('(max-width: 767px)').matches;
  let paused = reduced;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isMobile,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 16;

  // 3 Shift-Driven Palettes: 06:30 Morning Coffee & Egg-Yolk, 11:30 Kiln-Brick & Pastrami, 12:00 Hot-Bar Ember
  const PALETTES = [
    [new THREE.Color('#e3a324'), new THREE.Color('#8c5327'), new THREE.Color('#c98a12')],
    [new THREE.Color('#942f1c'), new THREE.Color('#e3a324'), new THREE.Color('#475561')],
    [new THREE.Color('#b83c24'), new THREE.Color('#d97706'), new THREE.Color('#942f1c')]
  ];

  let activePalette = 1;
  let scrollProgress = 0;
  let burstEnergy = 0;

  function makeGaussianTexture() {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  const tex = makeGaussianTexture();

  function buildLayer(count, size, opacity, blending, spreadX, spreadY, zRange) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const basePos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const seeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * spreadX;
      const y = (Math.random() - 0.5) * spreadY;
      const z = (Math.random() - 0.5) * zRange;
      pos[i * 3] = basePos[i * 3] = x;
      pos[i * 3 + 1] = basePos[i * 3 + 1] = y;
      pos[i * 3 + 2] = basePos[i * 3 + 2] = z;
      seeds[i] = Math.random() * Math.PI * 2;
      const c = PALETTES[1][i % 3];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const mat = new THREE.PointsMaterial({
      size,
      map: tex,
      transparent: true,
      opacity,
      depthWrite: false,
      vertexColors: true,
      blending,
      sizeAttenuation: true
    });

    const points = new THREE.Points(geo, mat);
    scene.add(points);
    return { points, geo, basePos, seeds, count };
  }

  const baseLayer = buildLayer(
    isMobile ? 52 : 115,
    isMobile ? 4.3 : 5.3,
    0.92,
    THREE.NormalBlending,
    24,
    18,
    10
  );

  const glowLayer = buildLayer(
    isMobile ? 38 : 85,
    isMobile ? 3.1 : 3.9,
    0.90,
    THREE.AdditiveBlending,
    22,
    16,
    8
  );

  function recolorLayer(layer, palIndex, blendRate) {
    const cols = layer.geo.attributes.color.array;
    const pal = PALETTES[palIndex % PALETTES.length];
    for (let i = 0; i < layer.count; i++) {
      const target = pal[i % 3];
      cols[i * 3] += (target.r - cols[i * 3]) * blendRate;
      cols[i * 3 + 1] += (target.g - cols[i * 3 + 1]) * blendRate;
      cols[i * 3 + 2] += (target.b - cols[i * 3 + 2]) * blendRate;
    }
    layer.geo.attributes.color.needsUpdate = true;
  }

  let targetPointerX = 0;
  let targetPointerY = 0;
  let pointerX = 0;
  let pointerY = 0;

  if (!isMobile) {
    window.addEventListener('pointermove', (e) => {
      targetPointerX = (e.clientX / window.innerWidth - 0.5) * 1.3;
      targetPointerY = (e.clientY / window.innerHeight - 0.5) * -0.9;
    }, { passive: true });
  }

  window.addEventListener('brick:shift-change', (e) => {
    if (e.detail && typeof e.detail.palette === 'number') {
      activePalette = e.detail.palette;
    }
    burstEnergy = 1.0;
    if (paused) {
      recolorLayer(baseLayer, activePalette, 1);
      recolorLayer(glowLayer, activePalette, 1);
      renderer.render(scene, camera);
    }
  });

  window.addEventListener('brick:scroll-progress', (e) => {
    if (e.detail && typeof e.detail.progress === 'number') {
      scrollProgress = e.detail.progress;
    }
  });

  window.addEventListener('brick:motion-toggle', (e) => {
    paused = Boolean(e.detail && e.detail.paused);
    if (!paused) {
      lastTime = performance.now();
      requestAnimationFrame(tick);
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (paused) renderer.render(scene, camera);
  });

  let clock = 0;
  let lastTime = performance.now();

  function animateLayer(layer, t, speed, drift) {
    const pos = layer.geo.attributes.position.array;
    const base = layer.basePos;
    const seeds = layer.seeds;
    const boost = 1 + burstEnergy * 0.42;
    for (let i = 0; i < layer.count; i++) {
      const s = seeds[i];
      pos[i * 3] = base[i * 3] + Math.sin(t * speed + s) * drift * boost;
      pos[i * 3 + 1] = base[i * 3 + 1] + Math.cos(t * speed * 0.85 + s) * drift * boost;
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.sin(t * speed * 0.6 + s * 1.3) * (drift * 0.55);
    }
    layer.geo.attributes.position.needsUpdate = true;
  }

  function tick(now) {
    if (paused) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    clock += dt;
    burstEnergy = Math.max(0, burstEnergy - dt * 1.4);

    pointerX += (targetPointerX - pointerX) * 0.04;
    pointerY += (targetPointerY - pointerY) * 0.04;

    const scrollPal = Math.floor(scrollProgress * 2.99);
    const chosenPal = burstEnergy > 0.05 ? activePalette : (activePalette + scrollPal) % PALETTES.length;
    recolorLayer(baseLayer, chosenPal, 0.035);
    recolorLayer(glowLayer, chosenPal, 0.045);

    animateLayer(baseLayer, clock, 0.38, 0.82);
    animateLayer(glowLayer, clock, 0.58, 1.1);

    camera.position.x = pointerX;
    camera.position.y = pointerY - scrollProgress * 1.5;
    camera.lookAt(0, -scrollProgress * 0.75, 0);

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  renderer.render(scene, camera);
  if (!paused) {
    requestAnimationFrame(tick);
  }
})();
