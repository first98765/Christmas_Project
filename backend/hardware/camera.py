import logging
import os
import threading
import time

from backend.hardware.object_detector import OpenCvObjectDetector, is_hand_raised

logger = logging.getLogger(__name__)

HAND_RELEASE_FRAMES = 4
HAND_DETECTION_INTERVAL = 3
CAPTURE_FPS = 25
PREVIEW_FPS = 10


class MotionCamera:
    BROWSER_STATUSES = {
        "permission_required",
        "requesting",
        "ready",
        "permission_denied",
        "unavailable",
        "stopped",
    }

    def __init__(
        self,
        events,
        mode="mock",
        device="/dev/video0",
        fps: float = 8.0,
        hand_detection_enabled=None,
    ):
        self.events = events
        self.mode = mode
        self.device = device
        self.fps = max(1, fps)
        self.frame_interval = 1 / self.fps
        self.hand_detection_enabled = hand_detection_enabled or (lambda: True)
        self.running = False
        self.thread = None
        self._preview_lock = threading.Lock()
        self._preview_jpeg = None
        if mode == "mock":
            self._status = "mock"
        elif mode == "browser":
            self._status = "permission_required"
        else:
            self._status = "starting"
        self._status_lock = threading.Lock()

    @property
    def status(self):
        with self._status_lock:
            return self._status

    def _set_status(self, status):
        with self._status_lock:
            if self._status == status:
                return
            self._status = status
        logger.info("Camera status: %s", status)
        self.events.publish("camera_status", {"status": status})

    def preview_jpeg(self):
        with self._preview_lock:
            return self._preview_jpeg

    def _set_preview_frame(self, cv2, frame):
        ok, encoded = cv2.imencode(
            ".jpg",
            frame,
            [cv2.IMWRITE_JPEG_QUALITY, 70],
        )
        if ok:
            with self._preview_lock:
                self._preview_jpeg = encoded.tobytes()

    def set_browser_status(self, status):
        if (
            self.mode != "browser"
            or not isinstance(status, str)
            or status not in self.BROWSER_STATUSES
        ):
            return False
        self._set_status(status)
        return True

    def start(self):
        if self.mode != "camera":
            return
        self.running = True
        self.thread = threading.Thread(target=self._capture_loop, daemon=True)
        self.thread.start()

    def _capture_loop(self):
        try:
            import cv2
        except ImportError:
            logger.exception("OpenCV is required for camera mode")
            self._set_status("unavailable")
            return

        try:
            detector = OpenCvObjectDetector(cv2)
        except (ImportError, OSError, ValueError, cv2.error):
            logger.exception("Could not load local face and hand detection models")
            self._set_status("unavailable")
            return

        try:
            device_index = self.device_index(self.device)
        except ValueError:
            logger.error("Camera device must be a /dev/videoN path or numeric index")
            self._set_status("unavailable")
            return

        cv2.setNumThreads(1)
        while self.running:
            device_path = self.device
            if device_path.isdecimal():
                device_path = f"/dev/video{device_index}"
            if not os.path.exists(device_path):
                self._set_status("unavailable")
                time.sleep(3)
                continue
            capture = cv2.VideoCapture(device_index, cv2.CAP_V4L2)
            if not capture.isOpened():
                capture.release()
                self._set_status("unavailable")
                time.sleep(3)
                continue

            capture.set(
                cv2.CAP_PROP_FOURCC,
                cv2.VideoWriter_fourcc(*"MJPG"),
            )
            capture.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            capture.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            capture.set(cv2.CAP_PROP_FPS, CAPTURE_FPS)
            capture.set(cv2.CAP_PROP_BUFFERSIZE, 1)

            frame_lock = threading.Lock()
            latest_frame = None
            latest_frame_id = 0
            reader_failed = threading.Event()

            def read_frames():
                nonlocal latest_frame, latest_frame_id
                failed_reads = 0
                last_preview = 0.0
                preview_interval = 1 / PREVIEW_FPS
                ready = False
                while self.running:
                    ok, raw_frame = capture.read()
                    if not ok:
                        failed_reads += 1
                        if failed_reads >= 5:
                            logger.warning("Camera stopped returning frames")
                            self._set_status("unavailable")
                            reader_failed.set()
                            return
                        time.sleep(0.02)
                        continue

                    failed_reads = 0
                    frame = cv2.resize(
                        raw_frame,
                        (320, 240),
                        interpolation=cv2.INTER_AREA,
                    )
                    frame = cv2.flip(frame, 1)
                    with frame_lock:
                        latest_frame = frame
                        latest_frame_id += 1

                    now = time.monotonic()
                    if now - last_preview >= preview_interval:
                        self._set_preview_frame(cv2, frame)
                        last_preview = now
                    if not ready:
                        ready = True
                        self._set_status("ready")

            reader = threading.Thread(target=read_frames, daemon=True)
            reader.start()
            last_position_event = 0.0
            last_motion_event = 0.0
            hand_raised = False
            hand_release_frames = 0
            face_missing_frames = 0
            last_motion_position = None
            processed_frame_id = 0
            processed_frames = 0

            while self.running and not reader_failed.is_set():
                frame_started = time.monotonic()
                with frame_lock:
                    if latest_frame_id == processed_frame_id:
                        frame = None
                    else:
                        frame = latest_frame.copy()
                        processed_frame_id = latest_frame_id
                if frame is None:
                    time.sleep(0.01)
                    continue

                processed_frames += 1
                hands_enabled = self.hand_detection_enabled()
                detect_hands = (
                    processed_frames % HAND_DETECTION_INTERVAL == 0
                    and hands_enabled
                )
                face_box, hand_boxes = detector.detect(frame, detect_hands)
                now = time.monotonic()
                if face_box is not None:
                    face_missing_frames = 0
                    x, _, width, _ = face_box
                    position = min(1.0, max(0.0, (x + width / 2) / 320))
                    if (
                        last_motion_position is None
                        or abs(position - last_motion_position) >= 0.04
                    ) and now - last_motion_event >= 1.5:
                        self.events.publish(
                            "motion_detected", {"x": round(position, 3)}
                        )
                        last_motion_event = now
                        last_motion_position = position
                    if now - last_position_event >= self.frame_interval:
                        self.events.publish(
                            "body_position", {"x": round(position, 3)}
                        )
                        last_position_event = now
                else:
                    face_missing_frames += 1
                    if face_missing_frames >= HAND_RELEASE_FRAMES:
                        last_motion_position = None

                if detect_hands:
                    is_raised = is_hand_raised(face_box, hand_boxes)
                    if is_raised and not hand_raised:
                        hand_raised = True
                        hand_release_frames = 0
                        self.events.publish("hand_raised", {"raised": True})
                    elif hand_raised and not is_raised:
                        hand_release_frames += 1
                        if hand_release_frames >= HAND_RELEASE_FRAMES:
                            hand_raised = False
                            hand_release_frames = 0
                            self.events.publish("hand_raised", {"raised": False})
                    elif is_raised:
                        hand_release_frames = 0
                elif not hands_enabled and hand_raised:
                    hand_raised = False
                    hand_release_frames = 0
                    self.events.publish("hand_raised", {"raised": False})

                delay = self.frame_interval - (time.monotonic() - frame_started)
                if delay > 0:
                    time.sleep(delay)

            reader.join(timeout=1)
            capture.release()
            if self.running:
                time.sleep(1)

    @staticmethod
    def device_index(device):
        if device.isdecimal():
            return int(device)
        name = os.path.basename(os.path.realpath(device))
        if name.startswith("video") and name[5:].isdecimal():
            return int(name[5:])
        raise ValueError("Unsupported V4L2 device path")

    def stop(self):
        self.running = False
