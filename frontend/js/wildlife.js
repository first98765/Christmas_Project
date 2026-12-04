const POSITION_TIMEOUT_MS = 1600;
const MOVEMENT_THRESHOLD = 0.016;
const MAX_FRAME_MS = 50;
const MAX_DPR = 1.5;
const OUTLINE = "#513a2b";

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

function coat(ctx, dark, light) {
  const gradient = ctx.createLinearGradient(-25, -90, 28, 0);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  return gradient;
}

function drawEye(ctx, x, y, blink) {
  ctx.strokeStyle = "#342b26";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  if (blink > 0.7) {
    ctx.beginPath();
    ctx.moveTo(x - 2.4, y);
    ctx.quadraticCurveTo(x, y + 2.8, x + 2.4, y);
    ctx.stroke();
    return;
  }
  oval(ctx, x, y, 2.5, 3.3, "#2c2420", null);
  oval(ctx, x + 0.8, y - 1.1, 0.8, 1, "#fff8e9", null);
}

function drawLegs(ctx, color, phase, stride, length = 20) {
  const hips = [-14, 12];
  hips.forEach((hipX, pair) => {
    [-1, 1].forEach((side) => {
      const swing = Math.sin(phase + pair * Math.PI + (side < 0 ? Math.PI : 0)) * stride;
      ctx.save();
      ctx.translate(hipX + side * 2, -20);
      ctx.rotate(swing);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1, length * 0.74);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1, length * 0.74);
      ctx.lineTo(6, length * 0.76);
      ctx.stroke();
      ctx.restore();
    });
  });
}

function drawScarf(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 5);
  ctx.quadraticCurveTo(x, y + 1, x + 16, y - 5);
  ctx.lineTo(x + 13, y + 3);
  ctx.quadraticCurveTo(x, y + 9, x - 13, y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 3);
  ctx.lineTo(x + 13, y + 14);
  ctx.lineTo(x + 5, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawRabbit(ctx, phase, gait, blink) {
  drawLegs(ctx, "#d5c8b7", phase, gait * 0.55, 19);
  oval(ctx, -29, -29, 7, 7, "#f7eee1");
  oval(ctx, -5, -28, 25, 18, coat(ctx, "#bcae9c", "#fff8ed"));

  ctx.save();
  ctx.translate(-10, -72);
  ctx.rotate(-0.15 + Math.sin(phase * 0.6) * 0.035);
  oval(ctx, 0, -13, 6.5, 22, "#f7eee1");
  oval(ctx, 0, -13, 3.2, 15, "#efa8a5", null);
  ctx.restore();
  ctx.save();
  ctx.translate(6, -72);
  ctx.rotate(0.13 + Math.sin(phase * 0.6 + 0.8) * 0.04);
  oval(ctx, 0, -12, 6, 21, "#fff8ed");
  oval(ctx, 0, -12, 2.8, 14, "#efa8a5", null);
  ctx.restore();

  oval(ctx, 1, -59, 21, 20, coat(ctx, "#d2c4b1", "#fffaf2"));
  oval(ctx, 8, -53, 12, 8, "#fff9ee", null);
  oval(ctx, 15, -56, 3, 2.5, "#e7898c", null);
  drawEye(ctx, -5, -62, blink);
  drawEye(ctx, 5, -62, blink);
  oval(ctx, -10, -54, 4, 2.3, "rgba(231, 137, 140, .55)", null);
  oval(ctx, 9, -54, 4, 2.3, "rgba(231, 137, 140, .55)", null);
  ctx.strokeStyle = "#a36b62";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(15, -53);
  ctx.quadraticCurveTo(12, -48, 8, -50);
  ctx.stroke();
  drawScarf(ctx, 0, -42, "#b53336");
  oval(ctx, -12, -27, 8, 6, "#fff7eb", null);
}

function drawDeer(ctx, phase, gait, blink) {
  drawLegs(ctx, "#9d643e", phase + 0.5, gait * 0.62, 22);
  oval(ctx, -4, -28, 28, 18, coat(ctx, "#8f5735", "#c98a58"));
  oval(ctx, -23, -35, 2.2, 2.2, "#f5d6a1", null);
  oval(ctx, -13, -22, 2, 2, "#f5d6a1", null);

  ctx.fillStyle = "#b77749";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(3, -39);
  ctx.quadraticCurveTo(8, -55, 11, -66);
  ctx.lineTo(29, -56);
  ctx.quadraticCurveTo(20, -44, 18, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#815534";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(5, -74);
  ctx.lineTo(1, -88);
  ctx.lineTo(-4, -93);
  ctx.moveTo(1, -88);
  ctx.lineTo(8, -95);
  ctx.moveTo(25, -74);
  ctx.lineTo(29, -88);
  ctx.lineTo(35, -93);
  ctx.moveTo(29, -88);
  ctx.lineTo(23, -95);
  ctx.stroke();

  ctx.save();
  ctx.translate(4, -75);
  ctx.rotate(-0.42);
  oval(ctx, 0, 0, 5, 10, "#d99b69");
  oval(ctx, 0, 0, 2.1, 6, "#f1b3a5", null);
  ctx.restore();
  ctx.save();
  ctx.translate(26, -75);
  ctx.rotate(0.4);
  oval(ctx, 0, 0, 5, 10, "#c98a58");
  oval(ctx, 0, 0, 2, 6, "#f1b3a5", null);
  ctx.restore();

  oval(ctx, 17, -63, 16, 16, coat(ctx, "#a86a41", "#e0a572"));
  oval(ctx, 28, -56, 9, 6.5, "#f6dfbd", null);
  oval(ctx, 35, -57, 2.7, 2.4, "#3d3027", null);
  drawEye(ctx, 22, -66, blink);
  oval(ctx, 10, -55, 3.5, 2, "rgba(221, 130, 120, .5)", null);
  drawScarf(ctx, 8, -44, "#b52d34");
}

function drawFox(ctx, phase, gait, blink) {
  drawLegs(ctx, "#a94e25", phase + 1.1, gait * 0.65, 20);
  ctx.fillStyle = coat(ctx, "#a94320", "#ef9140");
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-21, -25);
  ctx.bezierCurveTo(-53, -20, -49, -55, -29, -59);
  ctx.bezierCurveTo(-13, -62, -10, -45, -25, -39);
  ctx.bezierCurveTo(-35, -35, -32, -27, -18, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  oval(ctx, -34, -54, 9, 7, "#fff3dc", null);

  oval(ctx, -5, -29, 25, 17, coat(ctx, "#b94d24", "#f28a39"));
  oval(ctx, -2, -26, 13, 14, "#fff0d6", null);

  ctx.fillStyle = "#e87930";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(1, -68);
  ctx.lineTo(-2, -88);
  ctx.quadraticCurveTo(9, -82, 13, -70);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(16, -69);
  ctx.lineTo(26, -86);
  ctx.quadraticCurveTo(32, -74, 30, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  oval(ctx, 7, -78, 2.6, 6.5, "#f4b7a0", null);
  oval(ctx, 25, -76, 2.4, 6, "#f4b7a0", null);

  oval(ctx, 16, -61, 19, 17, coat(ctx, "#c95627", "#f69a45"));
  ctx.fillStyle = "#fff1d8";
  ctx.strokeStyle = "none";
  ctx.beginPath();
  ctx.moveTo(18, -57);
  ctx.quadraticCurveTo(30, -59, 39, -53);
  ctx.quadraticCurveTo(31, -45, 18, -50);
  ctx.closePath();
  ctx.fill();
  drawEye(ctx, 22, -65, blink);
  oval(ctx, 39, -54, 3, 2.5, "#3b2b25", null);
  drawScarf(ctx, 5, -43, "#28724e");
}

function drawSquirrel(ctx, phase, gait, blink) {
  drawLegs(ctx, "#8d4e2f", phase + 0.8, gait * 0.58, 18);
  ctx.fillStyle = coat(ctx, "#8a482c", "#c47a48");
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-12, -18);
  ctx.bezierCurveTo(-47, -23, -46, -70, -26, -78);
  ctx.bezierCurveTo(-7, -86, 2, -68, -11, -57);
  ctx.bezierCurveTo(-21, -49, -25, -38, -11, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#f4c38e";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-29, -67);
  ctx.quadraticCurveTo(-14, -77, -12, -65);
  ctx.stroke();

  oval(ctx, -3, -25, 19, 24, coat(ctx, "#995333", "#cf8751"));
  oval(ctx, 1, -25, 10, 17, "#f4dfbf", null);
  ctx.save();
  ctx.translate(7, -70);
  ctx.rotate(-0.4);
  oval(ctx, 0, 0, 7, 8, "#b56a40");
  oval(ctx, 0, 0, 3, 4, "#f2b6a0", null);
  ctx.restore();
  oval(ctx, 17, -54, 16, 15, coat(ctx, "#a75b35", "#d68a51"));
  oval(ctx, 27, -49, 8, 6, "#f4dfbf", null);
  drawEye(ctx, 21, -58, blink);
  oval(ctx, 34, -50, 2.4, 2, "#4a3024", null);
  drawScarf(ctx, 1, -43, "#b52d34");
  oval(ctx, 8, -20, 6, 8, "#9d6732", "#73472d", 1.5);
  oval(ctx, 8, -20, 1.2, 2, "#f4d28d", null);
}

function drawSnowBase(ctx, width, height) {
  const ground = height - 4;
  ctx.fillStyle = "rgba(233, 247, 250, .72)";
  ctx.beginPath();
  ctx.moveTo(0, ground - 12);
  ctx.quadraticCurveTo(width * 0.24, ground - 25, width * 0.48, ground - 11);
  ctx.quadraticCurveTo(width * 0.76, ground + 1, width, ground - 15);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, .72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, ground - 12);
  ctx.quadraticCurveTo(width * 0.24, ground - 25, width * 0.48, ground - 11);
  ctx.quadraticCurveTo(width * 0.76, ground + 1, width, ground - 15);
  ctx.stroke();
}

export class ChristmasWildlife {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.active = false;
    this.frameId = null;
    this.lastFrameAt = 0;
    this.lastSeenAt = Number.NEGATIVE_INFINITY;
    this.lastMovementAt = Number.NEGATIVE_INFINITY;
    this.personX = null;
    this.directionAnchorX = null;
    this.directionAnchorAt = 0;
    this.personVelocity = 0;
    this.direction = 1;
    this.centerX = 0;
    this.velocity = 0;
    this.wanderTarget = 0.5;
    this.nextWanderAt = 0;
    this.phase = 0;
    this.characters = [
      { kind: "squirrel", offset: -1.25, scale: 0.72, phase: 1.4, facing: 1, blinkOffset: 750 },
      { kind: "rabbit", offset: -0.42, scale: 0.82, phase: 0.5, facing: 1, blinkOffset: 1900 },
      { kind: "deer", offset: 0.42, scale: 1, phase: 2.2, facing: 1, blinkOffset: 3000 },
      { kind: "fox", offset: 1.25, scale: 0.88, phase: 0, facing: 1, blinkOffset: 1100 },
    ];
    this.width = 0;
    this.height = 0;
    this.stageHeight = 0;
    this.size = 0;
    this.groupHalfWidth = 0;
    this.onResize = () => this.resize();
    this.onFrame = (timestamp) => this.renderFrame(timestamp);
    window.addEventListener("resize", this.onResize);
  }

  setActive(active) {
    if (this.active === active) return;
    this.active = active;
    this.canvas.hidden = !active;
    if (active) {
      this.resize();
      this.lastFrameAt = 0;
      this.frameId = requestAnimationFrame(this.onFrame);
    } else if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
  }

  updatePersonPosition(x) {
    const now = performance.now();
    const personWasVisible = now - this.lastSeenAt < POSITION_TIMEOUT_MS;
    if (!personWasVisible) {
      this.personX = x;
      this.directionAnchorX = x;
      this.directionAnchorAt = now;
      this.personVelocity = 0;
    } else {
      const delta = x - this.directionAnchorX;
      if (Math.abs(delta) >= MOVEMENT_THRESHOLD) {
        const elapsed = Math.max(120, now - this.directionAnchorAt);
        this.direction = Math.sign(delta);
        this.personVelocity = clamp(
          delta * this.width * 1000 / elapsed,
          -320,
          320,
        );
        this.directionAnchorX = x;
        this.directionAnchorAt = now;
        this.lastMovementAt = now;
      } else {
        this.personVelocity *= 0.55;
      }
      this.personX = x;
    }
    this.lastSeenAt = now;
  }

  resize() {
    this.width = window.innerWidth;
    this.stageHeight = Math.min(220, Math.max(130, window.innerHeight * 0.19));
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.stageHeight * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.height = this.stageHeight;
    this.size = Math.min(
      window.innerHeight * 0.17,
      this.width / 3.8,
      this.height * 0.82,
    );
    this.groupHalfWidth = this.size * 1.8;
    if (!this.centerX) this.centerX = this.width / 2;
    this.centerX = clamp(
      this.centerX,
      this.groupHalfWidth,
      this.width - this.groupHalfWidth,
    );
  }

  renderFrame(timestamp) {
    if (!this.active) return;
    const elapsed = this.lastFrameAt ? timestamp - this.lastFrameAt : 1000 / 30;
    if (elapsed < 1000 / 30) {
      this.frameId = requestAnimationFrame(this.onFrame);
      return;
    }
    const deltaTime = Math.min(elapsed, MAX_FRAME_MS) / 1000;
    this.lastFrameAt = timestamp;
    this.updateScene(timestamp, deltaTime);
    this.frameId = requestAnimationFrame(this.onFrame);
  }

  updateScene(timestamp, deltaTime) {
    const now = performance.now();
    const personVisible = now - this.lastSeenAt < POSITION_TIMEOUT_MS;
    let targetX;
    let targetSpeed;
    let movement;

    if (personVisible && this.personX !== null) {
      targetX = clamp(
        this.personX * this.width,
        this.groupHalfWidth,
        this.width - this.groupHalfWidth,
      );
      const movementAge = now - this.lastMovementAt;
      movement = clamp(1 - movementAge / 900, 0, 1);
      const followSpeed = clamp((targetX - this.centerX) * 1.8, -210, 210);
      const runSpeed = this.direction * (65 + Math.min(Math.abs(this.personVelocity) * 0.55, 150));
      targetSpeed = followSpeed * (1 - movement) + runSpeed * movement;
    } else {
      if (now >= this.nextWanderAt) {
        this.wanderTarget = 0.2 + Math.random() * 0.6;
        this.nextWanderAt = now + 2800 + Math.random() * 2600;
      }
      targetX = clamp(
        this.wanderTarget * this.width,
        this.groupHalfWidth,
        this.width - this.groupHalfWidth,
      );
      targetSpeed = clamp((targetX - this.centerX) * 0.7, -48, 48);
      movement = clamp(Math.abs(targetSpeed) / 55, 0, 0.32);
    }

    const acceleration = personVisible ? 4.5 : 1.6;
    this.velocity += (targetSpeed - this.velocity) * Math.min(1, acceleration * deltaTime);
    this.centerX += this.velocity * deltaTime;
    this.centerX = clamp(
      this.centerX,
      this.groupHalfWidth,
      this.width - this.groupHalfWidth,
    );
    if (Math.abs(this.velocity) > 5) this.direction = Math.sign(this.velocity);
    this.phase += deltaTime * (1.4 + movement * 12);
    this.draw(timestamp, movement);
  }

  draw(timestamp, movement) {
    const ctx = this.context;
    const groundY = this.height - 4;
    ctx.clearRect(0, 0, this.width, this.height);
    drawSnowBase(ctx, this.width, this.height);

    for (const character of this.characters) {
      const x = this.centerX + character.offset * this.size;
      const scale = this.size * character.scale;
      const facing = this.direction;
      character.facing += (facing - character.facing) * 0.22;
      character.phase += (0.8 + movement * 13) / 30;
      const blinkCycle = (timestamp + character.blinkOffset) % 4200;
      const blink = blinkCycle < 170 ? Math.sin(Math.PI * blinkCycle / 170) : 0;
      const bob = Math.sin(character.phase * 2) * (1 + movement * 4);

      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = "#1f2c27";
      ctx.beginPath();
      ctx.ellipse(x, groundY - 1, scale * 0.25, scale * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(x, groundY - bob);
      ctx.scale(scale / 100 * character.facing, scale / 100);
      if (character.kind === "rabbit") drawRabbit(ctx, character.phase, movement, blink);
      else if (character.kind === "deer") drawDeer(ctx, character.phase, movement, blink);
      else if (character.kind === "fox") drawFox(ctx, character.phase, movement, blink);
      else drawSquirrel(ctx, character.phase, movement, blink);
      ctx.restore();
    }
  }
}
