from pathlib import Path


MODEL_DIR = Path(__file__).resolve().parents[1] / "models"
PALM_INPUT_SIZE = 192
PALM_SCORE_THRESHOLD = 0.55
PALM_NMS_THRESHOLD = 0.3
FACE_INPUT_SIZE = (256, 192)


def is_hand_raised(face_box, hand_boxes):
    if face_box is None:
        return False
    _, face_y, _, face_height = face_box
    head_line = face_y + face_height * 0.08
    return any(y + height <= head_line for _, y, _, height in hand_boxes)


class OpenCvObjectDetector:
    def __init__(self, cv2):
        import numpy as np

        self.cv2 = cv2
        self.np = np
        face_model = MODEL_DIR / "face_detection_yunet_2023mar.onnx"
        palm_model = MODEL_DIR / "palm_detection_mediapipe_2023feb.onnx"
        if not face_model.is_file() or not palm_model.is_file():
            raise FileNotFoundError(f"Object detection models missing in {MODEL_DIR}")

        self.face_detector = cv2.FaceDetectorYN.create(
            str(face_model), "", FACE_INPUT_SIZE, 0.6, 0.3, 5000
        )
        self.palm_detector = cv2.dnn.readNet(str(palm_model))
        self.palm_detector.setPreferableBackend(cv2.dnn.DNN_BACKEND_OPENCV)
        self.palm_detector.setPreferableTarget(cv2.dnn.DNN_TARGET_CPU)
        self.anchors = self._make_anchors()
        self.clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))

    def detect(self, frame, detect_hands=True):
        cv2 = self.cv2
        image = self._enhance_lighting(frame)
        face_image = cv2.resize(
            image,
            FACE_INPUT_SIZE,
            interpolation=cv2.INTER_AREA,
        )
        _, faces = self.face_detector.detect(face_image)
        face_box = None
        if faces is not None and len(faces):
            face = max(faces, key=lambda row: row[2] * row[3])
            scale_x = frame.shape[1] / FACE_INPUT_SIZE[0]
            scale_y = frame.shape[0] / FACE_INPUT_SIZE[1]
            face_box = (
                float(face[0] * scale_x),
                float(face[1] * scale_y),
                float(face[2] * scale_x),
                float(face[3] * scale_y),
            )
        hand_boxes = (
            self._detect_palms(image)
            if detect_hands and face_box is not None
            else []
        )
        return face_box, hand_boxes

    def _enhance_lighting(self, frame):
        cv2 = self.cv2
        ycrcb = cv2.cvtColor(frame, cv2.COLOR_BGR2YCrCb)
        luminance, red_difference, blue_difference = cv2.split(ycrcb)
        luminance = self.clahe.apply(luminance)
        return cv2.cvtColor(
            cv2.merge((luminance, red_difference, blue_difference)),
            cv2.COLOR_YCrCb2BGR,
        )

    def _detect_palms(self, frame):
        cv2 = self.cv2
        np = self.np
        height, width = frame.shape[:2]
        ratio = min(PALM_INPUT_SIZE / width, PALM_INPUT_SIZE / height)
        resized_width = int(width * ratio)
        resized_height = int(height * ratio)
        resized = cv2.resize(frame, (resized_width, resized_height))
        pad_width = PALM_INPUT_SIZE - resized_width
        pad_height = PALM_INPUT_SIZE - resized_height
        pad_left, pad_top = pad_width // 2, pad_height // 2
        padded = cv2.copyMakeBorder(
            resized,
            pad_top,
            pad_height - pad_top,
            pad_left,
            pad_width - pad_left,
            cv2.BORDER_CONSTANT,
            value=(0, 0, 0),
        )
        rgb = cv2.cvtColor(padded, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        self.palm_detector.setInput(rgb[np.newaxis, ...])
        outputs = self.palm_detector.forward(
            self.palm_detector.getUnconnectedOutLayersNames()
        )

        scores = outputs[1][0, :, 0].astype(np.float64)
        scores = 1.0 / (1.0 + np.exp(-np.clip(scores, -80, 80)))
        deltas = outputs[0][0, :, :4]
        scale = max(width, height)
        centers = (deltas[:, :2] / PALM_INPUT_SIZE + self.anchors) * scale
        sizes = deltas[:, 2:] / PALM_INPUT_SIZE * scale
        offset_x, offset_y = pad_left / ratio, pad_top / ratio
        x1 = centers[:, 0] - sizes[:, 0] / 2 - offset_x
        y1 = centers[:, 1] - sizes[:, 1] / 2 - offset_y
        x2 = centers[:, 0] + sizes[:, 0] / 2 - offset_x
        y2 = centers[:, 1] + sizes[:, 1] / 2 - offset_y

        candidates = np.flatnonzero(
            (scores >= PALM_SCORE_THRESHOLD)
            & (x2 > x1)
            & (y2 > y1)
            & (x2 > 0)
            & (y2 > 0)
            & (x1 < width)
            & (y1 < height)
        )
        if not len(candidates):
            return []
        boxes = np.column_stack((x1, y1, x2 - x1, y2 - y1))
        candidate_boxes = [
            [float(value) for value in boxes[index]] for index in candidates
        ]
        candidate_scores = [float(scores[index]) for index in candidates]
        selected = cv2.dnn.NMSBoxes(
            candidate_boxes,
            candidate_scores,
            PALM_SCORE_THRESHOLD,
            PALM_NMS_THRESHOLD,
        )
        if len(selected) == 0:
            return []

        return [
            (
                max(0.0, float(x1[index])),
                max(0.0, float(y1[index])),
                min(float(width), float(x2[index])) - max(0.0, float(x1[index])),
                min(float(height), float(y2[index])) - max(0.0, float(y1[index])),
            )
            for index in candidates[np.asarray(selected).reshape(-1)]
        ]

    def _make_anchors(self):
        anchors = []
        for grid_size, anchors_per_cell in ((24, 2), (12, 6)):
            for y in range(grid_size):
                for x in range(grid_size):
                    center = ((x + 0.5) / grid_size, (y + 0.5) / grid_size)
                    anchors.extend([center] * anchors_per_cell)
        return self.np.asarray(anchors, dtype=self.np.float32)
