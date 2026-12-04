const OUTLINE = "#513a2b";
const FRAME_INTERVAL_MS = 1000 / 30;
const EXIT_DURATION_MS = 420;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function oval(ctx, x, y, rx, ry, fill, stroke = OUTLINE, lineWidth = 2.2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawEye(ctx, x, y, blink) {
  ctx.strokeStyle = "#342b26";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  if (blink > 0.72) {
    ctx.beginPath();
    ctx.moveTo(x - 2.5, y);
    ctx.quadraticCurveTo(x, y + 2.8, x + 2.5, y);
    ctx.stroke();
    return;
  }
  oval(ctx, x, y, 2.6, 3.3, "#2c2420", null);
  oval(ctx, x + 0.8, y - 1.1, 0.8, 1, "#fff8e9", null);
}

function drawArm(ctx, side, swing) {
  ctx.save();
  ctx.translate(side * 23, -52);
  ctx.rotate(side === 1 ? swing : -0.22);
  ctx.lineCap = "round";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(side * 7, -23);
  ctx.stroke();
  ctx.strokeStyle = "#b92c32";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(side * 7, -23);
  ctx.stroke();
  oval(ctx, side * 7, -23, 6, 4, "#fff8ed");
  oval(ctx, side * 8, -31, 5.2, 6, "#eeb18d");
  ctx.restore();
}

function drawSanta(ctx, width, height, timestamp, mood) {
  const scale = Math.min(width / 100, height / 142);
  const blinkCycle = timestamp % 3900;
  const blink = blinkCycle < 170 ? Math.sin(Math.PI * blinkCycle / 170) : 0;
  const breathe = Math.sin(timestamp * 0.003) * 1.2;
  const joyfulBounce = mood === "happy" ? Math.abs(Math.sin(timestamp * 0.012)) * 3 : 0;
  const wave = mood === "idle"
    ? Math.sin(timestamp * 0.003) * 0.12
    : Math.sin(timestamp * 0.012) * 0.42;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height - 3 - joyfulBounce);
  ctx.scale(scale, scale);

  drawArm(ctx, -1, 0);
  drawArm(ctx, 1, wave);

  const coat = ctx.createLinearGradient(-30, -60, 30, 0);
  coat.addColorStop(0, "#e65343");
  coat.addColorStop(1, "#a91f2d");
  ctx.fillStyle = coat;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-26, -55 + breathe);
  ctx.quadraticCurveTo(-31, -62 + breathe, -22, -66 + breathe);
  ctx.lineTo(22, -66 + breathe);
  ctx.quadraticCurveTo(31, -62 + breathe, 26, -55 + breathe);
  ctx.lineTo(30, -4);
  ctx.quadraticCurveTo(0, 5, -30, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  oval(ctx, -14, -2, 10, 5, "#3d3027");
  oval(ctx, 14, -2, 10, 5, "#3d3027");
  oval(ctx, -14, -2, 3, 2, "#c89749", null);
  oval(ctx, 14, -2, 3, 2, "#c89749", null);

  ctx.fillStyle = "#513a2b";
  ctx.fillRect(-28, -22, 56, 6);
  ctx.fillStyle = "#f4c75e";
  ctx.fillRect(-5, -24, 10, 10);
  ctx.fillStyle = "#513a2b";
  ctx.fillRect(-2, -21, 4, 4);
  oval(ctx, 0, -44, 3.2, 3.2, "#f4c75e");

  oval(ctx, 0, -88, 25, 27, "#f0bd95");
  oval(ctx, -22, -89, 5, 7, "#e6a980");
  oval(ctx, 22, -89, 5, 7, "#e6a980");

  ctx.fillStyle = "#fff8ed";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, -94);
  ctx.quadraticCurveTo(-27, -77, -22, -65);
  ctx.quadraticCurveTo(-18, -55, -10, -52);
  ctx.quadraticCurveTo(0, -47, 10, -52);
  ctx.quadraticCurveTo(21, -57, 23, -69);
  ctx.quadraticCurveTo(26, -81, 19, -94);
  ctx.quadraticCurveTo(0, -84, -20, -94);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  oval(ctx, -9, -96, 2.7, 3.4, "#fff8ed");
  oval(ctx, 9, -96, 2.7, 3.4, "#fff8ed");
  drawEye(ctx, -9, -95, blink);
  drawEye(ctx, 9, -95, blink);
  oval(ctx, -15, -87, 4, 2.4, "rgba(224, 120, 114, .55)", null);
  oval(ctx, 15, -87, 4, 2.4, "rgba(224, 120, 114, .55)", null);
  oval(ctx, 0, -84, 4.2, 3.2, "#e9a47e");
  oval(ctx, -5, -79, 7, 4.7, "#fff8ed");
  oval(ctx, 5, -79, 7, 4.7, "#fff8ed");
  ctx.strokeStyle = "#a36b62";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-3, -73);
  ctx.quadraticCurveTo(0, -70, 3, -73);
  ctx.stroke();

  ctx.fillStyle = "#b72b32";
  ctx.beginPath();
  ctx.moveTo(-24, -108);
  ctx.quadraticCurveTo(-19, -127, -3, -135);
  ctx.quadraticCurveTo(18, -133, 27, -111);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  oval(ctx, 24, -128, 7, 7, "#fff8ed");
  oval(ctx, 0, -108, 27, 8, "#fff8ed");
  ctx.restore();
}

export class SantaPopup {
  constructor(root, onDismiss, onStart) {
    this.root = root;
    this.canvas = root.querySelector("#santa-art");
    this.context = this.canvas.getContext("2d");
    this.closeButton = root.querySelector("#santa-dismiss");
    this.startButton = root.querySelector("#santa-start");
    this.onDismiss = onDismiss;
    this.onStart = onStart;
    this.state = "hidden";
    this.stateStartedAt = 0;
    this.stateDuration = 0;
    this.lastFrameAt = 0;
    this.frameId = null;
    this.entryFrameId = null;
    this.exitTimer = null;
    this.onResize = () => this.resize();
    this.onCloseClick = () => this.onDismiss();
    this.onStartClick = () => this.onStart();
    this.onFrame = (timestamp) => this.renderFrame(timestamp);
    this.closeButton.addEventListener("click", this.onCloseClick);
    this.startButton.addEventListener("click", this.onStartClick);
    window.addEventListener("resize", this.onResize);
  }

  get isVisible() {
    return !this.root.hidden;
  }

  show() {
    if (this.exitTimer !== null) clearTimeout(this.exitTimer);
    this.exitTimer = null;
    if (this.state !== "hidden" && this.state !== "goodbye") return false;

    this.state = "happy";
    this.stateStartedAt = performance.now();
    this.stateDuration = 900;
    this.root.hidden = false;
    this.root.setAttribute("aria-hidden", "false");
    this.root.classList.remove("is-leaving");
    this.resize();
    this.startAnimation();
    this.entryFrameId = requestAnimationFrame(() => {
      this.entryFrameId = null;
      if (this.isVisible) this.root.classList.add("is-visible");
    });
    return true;
  }

  hide(immediate = false) {
    if (!this.isVisible) return;
    if (immediate) {
      this.finishHide();
      return;
    }

    this.state = "goodbye";
    this.root.classList.remove("is-visible");
    this.root.classList.add("is-leaving");
    if (this.exitTimer !== null) clearTimeout(this.exitTimer);
    this.exitTimer = setTimeout(() => this.finishHide(), EXIT_DURATION_MS);
  }

  startAnimation() {
    if (this.frameId !== null) return;
    this.lastFrameAt = 0;
    this.frameId = requestAnimationFrame(this.onFrame);
  }

  renderFrame(timestamp) {
    if (!this.isVisible) {
      this.frameId = null;
      return;
    }
    if (!this.lastFrameAt || timestamp - this.lastFrameAt >= FRAME_INTERVAL_MS) {
      const elapsed = timestamp - this.stateStartedAt;
      if (this.state === "happy" && elapsed >= this.stateDuration) {
        this.state = "greeting";
        this.stateStartedAt = timestamp;
        this.stateDuration = 2800;
      } else if (this.state === "greeting" && elapsed >= this.stateDuration) {
        this.state = "idle";
      }
      this.lastFrameAt = timestamp;
      drawSanta(this.context, this.canvas.clientWidth, this.canvas.clientHeight, timestamp, this.state);
    }
    this.frameId = requestAnimationFrame(this.onFrame);
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  finishHide() {
    if (this.exitTimer !== null) clearTimeout(this.exitTimer);
    this.exitTimer = null;
    this.root.hidden = true;
    this.root.setAttribute("aria-hidden", "true");
    this.root.classList.remove("is-visible", "is-leaving");
    this.state = "hidden";
    if (this.entryFrameId !== null) cancelAnimationFrame(this.entryFrameId);
    this.entryFrameId = null;
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
  }

  destroy() {
    this.finishHide();
    this.closeButton.removeEventListener("click", this.onCloseClick);
    this.startButton.removeEventListener("click", this.onStartClick);
    window.removeEventListener("resize", this.onResize);
  }
}
