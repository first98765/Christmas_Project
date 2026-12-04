#!/usr/bin/env python3
import os
from backend.hardware.camera import MotionCamera

device = os.getenv("CAMERA_DEVICE", "/dev/video0")
if not os.path.exists(device):
    raise SystemExit(f"Camera device not found: {device}")

try:
    import cv2
except ImportError as exc:
    raise SystemExit(f"OpenCV is unavailable; start in camera mode first: {exc}")

try:
    device_index = MotionCamera.device_index(device)
except ValueError as exc:
    raise SystemExit(str(exc))

capture = cv2.VideoCapture(device_index, cv2.CAP_V4L2)
try:
    if not capture.isOpened():
        raise SystemExit(f"Unable to open camera: {device}")
    ok, frame = capture.read()
    if not ok or frame is None:
        raise SystemExit("Camera opened but did not return a frame")
    height, width = frame.shape[:2]
    print(f"Camera ready: {device} ({width}x{height})")
finally:
    capture.release()
