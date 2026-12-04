export class Controls {
  constructor(onPress) {
    this.onPress = onPress;
    this.last = new Map();
    this.keyMap = {
      Enter: "A", ArrowLeft: "B", ArrowRight: "C", Escape: "D",
      a: "A", b: "B", c: "C", d: "D"
    };
    this.onKey = (event) => {
      const button = this.keyMap[event.key];
      if (button) {
        event.preventDefault();
        this.press(button);
      }
    };
    window.addEventListener("keydown", this.onKey);
  }
  press(button) {
    const now = performance.now();
    if (now - (this.last.get(button) || 0) < 220) return;
    this.last.set(button, now);
    this.onPress(button);
  }
  destroy() { window.removeEventListener("keydown", this.onKey); }
}
