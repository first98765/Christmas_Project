const WIDTH = 320;
const HEIGHT = 240;
const FRAME_INTERVAL_MS = 200;
const MOTION_EVENT_INTERVAL_MS = 1500;
const POSITION_EVENT_INTERVAL_MS = 250;
const HAND_RELEASE_FRAMES = 4;

export class BrowserMotionCamera {
  constructor(video, onStatus, onEvent, onDetection) {
    this.video = video;
    this.onStatus = onStatus;
    this.onEvent = onEvent;
    this.onDetection = onDetection;
    this.stream = null;
    this.canvas = null;
    this.context = null;
    this.detectionOverlay = null;
    this.detectionContext = null;
    this.faceDetector = null;
    this.handLandmarker = null;
    this.timer = null;
    this.handRaised = false;
    this.handReleaseFrames = 0;
    this.faceMissingFrames = 0;
    this.lastMotionPosition = null;
    this.lastMotionEvent = Number.NEGATIVE_INFINITY;
    this.lastPositionEvent = 0;
    this.lastTimestamp = 0;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("This browser does not support camera access.");
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      this.video.muted = true;
      this.video.playsInline = true;
      this.video.srcObject = this.stream;
      await this.video.play();

      this.canvas = document.createElement("canvas");
      this.canvas.width = WIDTH;
      this.canvas.height = HEIGHT;
      this.context = this.canvas.getContext("2d", { willReadFrequently: true });
      this.detectionOverlay = document.querySelector("#camera-detection-overlay");
      this.detectionOverlay.width = WIDTH;
      this.detectionOverlay.height = HEIGHT;
      this.detectionContext = this.detectionOverlay.getContext("2d");
      await this.initializeDetectors();

      this.timer = setInterval(() => this.processFrame(), FRAME_INTERVAL_MS);
      this.stream.getVideoTracks().forEach((track) => {
        track.addEventListener("ended", () => this.stop("unavailable"));
      });
      this.onStatus("ready");
    } catch (error) {
      this.stop(null);
      throw error;
    }
  }

  async initializeDetectors() {
    const {
      FaceDetector,
      FilesetResolver,
      HandLandmarker,
    } = await import("/vendor/mediapipe/vision_bundle.mjs");
    const vision = await FilesetResolver.forVisionTasks("/vendor/mediapipe/wasm");
    this.faceDetector = await FaceDetector.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "/models/blaze_face_short_range.tflite",
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      minDetectionConfidence: 0.55,
      minSuppressionThreshold: 0.3,
    });
    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: "/models/hand_landmarker.task",
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }

  processFrame() {
    if (
      !this.video
      || this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
      || !this.video.videoWidth
      || !this.video.videoHeight
      || !this.faceDetector
      || !this.handLandmarker
    ) return;

    try {
      this.drawEnhancedFrame();
      const timestamp = Math.max(Math.round(performance.now()), this.lastTimestamp + 1);
      this.lastTimestamp = timestamp;
      const faceResult = this.faceDetector.detectForVideo(this.canvas, timestamp);
      const handResult = this.handLandmarker.detectForVideo(this.canvas, timestamp);
      const face = this.largestFace(faceResult.detections || []);
      const hands = (handResult.landmarks || []).map((landmarks) => this.handBox(landmarks));
      const isRaised = face !== null && hands.some((hand) =>
        hand.y + hand.height <= face.y + face.height * 0.08
      );
      this.updateHandState(isRaised);
      this.updatePosition(face);
      this.onDetection?.({ face, hands, handRaised: this.handRaised });
    } catch (error) {
      console.error("Local face and hand detection failed", error);
      this.stop("unavailable");
    }
  }

  drawEnhancedFrame() {
    const sourceWidth = this.video.videoWidth;
    const sourceHeight = this.video.videoHeight;
    const sourceAspect = sourceWidth / sourceHeight;
    const targetAspect = WIDTH / HEIGHT;
    let sx = 0;
    let sy = 0;
    let sw = sourceWidth;
    let sh = sourceHeight;
    if (sourceAspect > targetAspect) {
      sw = sourceHeight * targetAspect;
      sx = (sourceWidth - sw) / 2;
    } else {
      sh = sourceWidth / targetAspect;
      sy = (sourceHeight - sh) / 2;
    }

    const context = this.context;
    context.save();
    context.translate(WIDTH, 0);
    context.scale(-1, 1);
    context.drawImage(this.video, sx, sy, sw, sh, 0, 0, WIDTH, HEIGHT);
    context.restore();

    const image = context.getImageData(0, 0, WIDTH, HEIGHT);
    const pixels = image.data;
    let luminanceSum = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      luminanceSum += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    }
    const meanLuminance = luminanceSum / (WIDTH * HEIGHT);
    const gain = meanLuminance < 95
      ? Math.min(1.8, 95 / Math.max(30, meanLuminance))
      : 1;
    if (gain > 1.01) {
      for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = Math.min(255, pixels[i] * gain);
        pixels[i + 1] = Math.min(255, pixels[i + 1] * gain);
        pixels[i + 2] = Math.min(255, pixels[i + 2] * gain);
      }
      context.putImageData(image, 0, 0);
    }
  }

  largestFace(detections) {
    const boxes = detections
      .map((detection) => {
        const box = detection.boundingBox;
        if (!box) return null;
        return {
          x: box.originX ?? box.x,
          y: box.originY ?? box.y,
          width: box.width,
          height: box.height,
        };
      })
      .filter((box) => box && box.width > 0 && box.height > 0);
    if (!boxes.length) return null;
    return boxes.reduce((largest, box) =>
      box.width * box.height > largest.width * largest.height ? box : largest
    );
  }

  handBox(landmarks) {
    const xs = landmarks.map((point) => point.x * WIDTH);
    const ys = landmarks.map((point) => point.y * HEIGHT);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    return {
      x: left,
      y: top,
      width: Math.max(...xs) - left,
      height: Math.max(...ys) - top,
    };
  }

  updateHandState(isRaised) {
    if (isRaised) {
      this.handReleaseFrames = 0;
      if (!this.handRaised) {
        this.handRaised = true;
        this.onEvent({ type: "hand_raised", raised: true });
      }
    } else if (this.handRaised) {
      this.handReleaseFrames += 1;
      if (this.handReleaseFrames >= HAND_RELEASE_FRAMES) {
        this.handRaised = false;
        this.handReleaseFrames = 0;
        this.onEvent({ type: "hand_raised", raised: false });
      }
    }
  }

  updatePosition(face) {
    if (!face) {
      this.faceMissingFrames += 1;
      if (this.faceMissingFrames >= HAND_RELEASE_FRAMES) {
        this.lastMotionPosition = null;
      }
      return;
    }

    this.faceMissingFrames = 0;
    const x = Math.max(0, Math.min(1, (face.x + face.width / 2) / WIDTH));
    const now = performance.now();
    if (
      (this.lastMotionPosition === null || Math.abs(x - this.lastMotionPosition) >= 0.04)
      && now - this.lastMotionEvent >= MOTION_EVENT_INTERVAL_MS
    ) {
      this.onEvent({ type: "motion_detected", x });
      this.lastMotionEvent = now;
      this.lastMotionPosition = x;
    }
    if (now - this.lastPositionEvent >= POSITION_EVENT_INTERVAL_MS) {
      this.onEvent({ type: "body_position", x });
      this.lastPositionEvent = now;
    }
  }

  stop(status = "stopped") {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.faceDetector?.close();
    this.handLandmarker?.close();
    this.faceDetector = null;
    this.handLandmarker = null;
    this.video.pause();
    this.video.srcObject = null;
    this.canvas = null;
    this.context = null;
    this.detectionOverlay = null;
    this.detectionContext = null;
    if (this.handRaised) this.onEvent({ type: "hand_raised", raised: false });
    this.handRaised = false;
    this.handReleaseFrames = 0;
    this.faceMissingFrames = 0;
    this.lastMotionPosition = null;
    this.onDetection?.({ face: null, hands: [], handRaised: false });
    if (status) this.onStatus(status);
  }
}
