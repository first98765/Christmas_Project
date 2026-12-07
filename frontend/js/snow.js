export function startSnow(canvas) {
  if (!canvas) return () => {};
  const FRAME_INTERVAL_MS = 1000 / 30;
  const ctx = canvas.getContext("2d");
  let particles = [];
  let running = true;
  let lastWidth = 0;
  let lastFrameAt = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    particles = Array.from({ length: innerWidth < 600 ? 55 : 80 }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      r: 1 + Math.random() * 3,
      speed: 18 + Math.random() * 28,
      drift: (Math.random() - .5) * 12
    }));
  }
  function frame(now) {
    if (!running) return;
    if (now - lastFrameAt < FRAME_INTERVAL_MS) {
      requestAnimationFrame(frame);
      return;
    }
    if (innerWidth !== lastWidth) {
      lastWidth = innerWidth;
      resize();
    }
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const dt = Math.min(.05, (lastFrameAt ? now - lastFrameAt : 16) / 1000);
    lastFrameAt = now;
    ctx.fillStyle = "rgba(255,255,255,.82)";
    for (const p of particles) {
      p.y += p.speed * dt;
      p.x += p.drift * dt;
      if (p.y > innerHeight + 5) { p.y = -5; p.x = Math.random() * innerWidth; }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
  return () => {
    running = false;
    window.removeEventListener("resize", resize);
  };
}
