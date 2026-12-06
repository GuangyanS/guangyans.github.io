(() => {
  const canvas = document.getElementById('potential-field');
  const ctx = canvas.getContext('2d');
  const colorCanvas = document.getElementById('field-color');
  const colorCtx = colorCanvas.getContext('2d');
  if (!ctx || !colorCtx) return;

  const card = document.querySelector('.site-container');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, scaleX;
  let samples, colorImage;
  let frame = 0;

  // E(x,y) = (x² − 1)²/4 + (y − h(x))²/2. Its minima are at x = ±1, y = h(x).
  const h = x => 0.19 * x * (x * x - 3);
  const energy = (x, y) => (x * x - 1) ** 2 / 4 + (y - h(x)) ** 2 / 2;
  const screenX = x => width / 2 + x * scaleX;
  const screenY = y => height * (0.5 + 0.46 * y);

  function traceContour(path, level, left, right) {
    // Solve E(x,y) = level for the upper and lower halves of a closed contour.
    for (let k = 0; k <= 360; k++) {
      const angle = k * Math.PI / 180;
      const x = left + (right - left) * (1 - Math.cos(angle)) / 2;
      const offset = Math.sqrt(Math.max(0, 2 * level - (x * x - 1) ** 2 / 2));
      const y = h(x) + (k < 180 ? offset : -offset);
      if (k === 0) path.moveTo(screenX(x), screenY(y));
      else path.lineTo(screenX(x), screenY(y));
    }
    path.closePath();
  }

  function drawLandscape() {
    const contours = new Path2D();
    const indexContours = new Path2D();
    for (let i = 1; i <= 32; i++) {
      const level = i * 0.055;
      const path = i % 4 === 0 ? indexContours : contours;
      const outer = Math.sqrt(1 + 2 * Math.sqrt(level));
      if (level < 0.25) {
        const inner = Math.sqrt(1 - 2 * Math.sqrt(level));
        traceContour(path, level, -outer, -inner);
        traceContour(path, level, inner, outer);
      } else {
        traceContour(path, level, -outer, outer);
      }
    }
    ctx.strokeStyle = getComputedStyle(canvas).color;
    ctx.lineWidth = 0.65;
    ctx.globalAlpha = 0.11;
    ctx.stroke(contours);
    ctx.lineWidth = 0.85;
    ctx.globalAlpha = 0.18;
    ctx.stroke(indexContours);
  }

  function sampleEnergy() {
    // The color wash is smooth at low resolution. The contour overlay stays sharp.
    const step = Math.max(5, width / 320, height / 220);
    colorCanvas.width = Math.max(1, Math.round(width / step));
    colorCanvas.height = Math.max(1, Math.round(height / step));
    colorCtx.fillStyle = getComputedStyle(colorCanvas).color;
    colorCtx.fillRect(0, 0, colorCanvas.width, colorCanvas.height);
    colorImage = colorCtx.getImageData(0, 0, colorCanvas.width, colorCanvas.height);
    samples = new Float32Array(colorCanvas.width * colorCanvas.height);
    for (let row = 0; row < colorCanvas.height; row++) {
      const y = ((row + 0.5) / colorCanvas.height - 0.5) / 0.46;
      for (let col = 0; col < colorCanvas.width; col++) {
        const x = ((col + 0.5) / colorCanvas.width - 0.5) * width / scaleX;
        samples[row * colorCanvas.width + col] = energy(x, y);
      }
    }
  }

  function draw() {
    frame = 0;
    const page = document.scrollingElement;
    const range = page.scrollHeight - page.clientHeight;
    const progress = reducedMotion.matches || range <= 0 ? 1
      : Math.max(0, Math.min(1, page.scrollTop / range));
    const mix = progress * progress * (3 - 2 * progress);
    const inkOpacity = 0.10 + 0.26 * mix;

    // Boltzmann weight exp(−E/T) concentrates pigment in the wells as the page cools.
    const temperature = 0.65 * Math.pow(0.08 / 0.65, mix);
    const pixels = colorImage.data;
    for (let i = 0; i < samples.length; i++) {
      const weight = Math.exp(-samples[i] / temperature);
      pixels[4 * i + 3] = 255 * inkOpacity * weight;
    }
    colorCtx.putImageData(colorImage, 0, 0);
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const gutter = card.getBoundingClientRect().left;
    const wellInset = gutter * 0.42;
    scaleX = width / 2 - wellInset;
    drawLandscape();
    sampleEnergy();
    scheduleDraw();
  }

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', () => {
    if (!reducedMotion.matches) scheduleDraw();
  }, { passive: true });
  reducedMotion.addEventListener('change', scheduleDraw);
  // Loading or expanding the publications changes the scroll range.
  new ResizeObserver(scheduleDraw).observe(card);
  resize();
})();
