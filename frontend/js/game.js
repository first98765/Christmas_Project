export class CatchSantaGift {
  static FRAME_INTERVAL_MS = 1000 / 30;

  constructor(canvas, onFinish, onScoreChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onFinish = onFinish;
    this.onScoreChange = onScoreChange;
    this.running = true;
    this.paused = false;
    this.score = 0;
    this.missed = 0;
    this.duration = 30;
    this.remaining = this.duration;
    this.startedAt = performance.now();
    this.lastFrame = this.startedAt;
    this.gifts = [];
    this.particles = [];
    this.basket = { x: 0, y: 0, w: 110, h: 36 };
    this.move = 0;
    this.targetX = null;
    this.elapsed = 0;
    this.spawnAcc = 0;
    this.pausedAt = null;
    this.resize();
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
    this.basket.y = this.height - 72;
    this.basket.x = Math.min(Math.max(this.basket.x, 0), this.width - this.basket.w);
  }
  setMove(direction) { this.move = direction; }
  setPosition(normalizedX) {
    this.targetX = Math.min(1, Math.max(0, normalizedX));
  }
  stopMove() { this.move = 0; }
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.pausedAt = performance.now();
    this.move = 0;
  }
  resume() {
    const now = performance.now();
    if (this.paused && this.pausedAt !== null) {
      this.startedAt += now - this.pausedAt;
    }
    this.pausedAt = null;
    this.paused = false;
    this.lastFrame = now;
  }
  stop() { this.running = false; this.move = 0; }
  spawn() {
    const roll = Math.random();
    const type = roll > .93 ? "bonus" : roll > .78 ? "special" : "normal";
    const points = type === "bonus" ? 50 : type === "special" ? 30 : 10;
    this.gifts.push({
      x: 20 + Math.random() * Math.max(20, this.width - 60),
      y: -40,
      r: type === "bonus" ? 20 : 17,
      type, points,
      vy: 110 + Math.min(150, this.elapsed * 3)
    });
  }
  finish() {
    if (!this.running) return;
    this.running = false;
    this.onFinish({ score: this.score, missed_gifts: this.missed });
  }
  frame(now) {
    if (!this.running) return;
    if (now - this.lastFrame < CatchSantaGift.FRAME_INTERVAL_MS) {
      requestAnimationFrame((time) => this.frame(time));
      return;
    }
    const dt = Math.min(.1, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    if (this.paused) {
      this.ctx.fillStyle = "rgba(4, 20, 16, .78)";
      this.ctx.fillRect(0, 0, this.width, this.height);
      this.ctx.fillStyle = "#fffdf7";
      this.ctx.font = "bold 32px Georgia";
      this.ctx.textAlign = "center";
      this.ctx.fillText("PAUSED", this.width / 2, this.height / 2);
      this.ctx.font = "20px Georgia";
      this.ctx.fillText("A / RESUME", this.width / 2, this.height / 2 + 38);
      requestAnimationFrame((time) => this.frame(time));
      return;
    }
    this.elapsed = Math.max(0, (now - this.startedAt) / 1000);
    this.remaining = Math.max(0, this.duration - this.elapsed);
    if (this.move) {
      this.basket.x += this.move * 260 * dt;
    } else if (this.targetX !== null) {
      const target = this.targetX * this.width - this.basket.w / 2;
      this.basket.x += (target - this.basket.x) * Math.min(1, dt * 8);
    }
    this.basket.x = Math.max(0, Math.min(this.width - this.basket.w, this.basket.x));

    const interval = Math.max(.28, .85 - this.elapsed * .008);
    this.spawnAcc += dt;
    if (this.spawnAcc >= interval) {
      this.spawnAcc = 0;
      this.spawn();
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = "#173d55";
    ctx.fillRect(0, 0, this.width, this.height);

    for (const gift of this.gifts) {
      gift.y += gift.vy * dt;
      ctx.fillStyle = gift.type === "bonus" ? "#ffd66b" : gift.type === "special" ? "#f0a9c0" : "#d94b52";
      ctx.fillRect(gift.x - gift.r, gift.y - gift.r, gift.r * 2, gift.r * 1.7);
      ctx.fillStyle = "#fff4c7";
      ctx.fillRect(gift.x - 3, gift.y - gift.r, 6, gift.r * 1.7);
    }

    for (let i = this.gifts.length - 1; i >= 0; i--) {
      const gift = this.gifts[i];
      const giftLeft = gift.x - gift.r;
      const giftRight = gift.x + gift.r;
      const giftTop = gift.y - gift.r;
      const giftBottom = gift.y + gift.r * 0.7;
      const basketLeft = this.basket.x - 8;
      const basketRight = this.basket.x + this.basket.w + 8;
      if (
        giftRight >= basketLeft &&
        giftLeft <= basketRight &&
        giftBottom >= this.basket.y - 8 &&
        giftTop <= this.basket.y + this.basket.h
      ) {
        this.score += gift.points;
        this.onScoreChange?.(this.score);
        this.gifts.splice(i, 1);
      } else if (gift.y > this.height + 30) {
        this.missed++;
        this.gifts.splice(i, 1);
      }
    }

    ctx.fillStyle = "#7a3a20";
    ctx.fillRect(this.basket.x, this.basket.y, this.basket.w, this.basket.h);
    ctx.fillStyle = "#ffd66b";
    ctx.fillRect(this.basket.x - 8, this.basket.y - 8, this.basket.w + 16, 12);

    if (this.remaining <= 0) this.finish();
    else requestAnimationFrame((time) => this.frame(time));
  }
  start() {
    this.basket.x = (this.width - this.basket.w) / 2;
    requestAnimationFrame((time) => this.frame(time));
  }
}
