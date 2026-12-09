# Local Face and Hand Detection

The kiosk has two local camera pipelines. Neither performs face recognition or
identifies people.

## Browser Mode

- `frontend/js/browser-camera.js` obtains a webcam stream without audio.
- Frames are cropped/mirrored and processed at 320×240 every 200 ms.
- Bundled MediaPipe Tasks Vision models detect faces and hand landmarks using
  the CPU delegate.
- Model and WASM files are served locally from `frontend/models` and
  `frontend/vendor/mediapipe`.
- The frontend sends normalized position, motion, and raised/lowered events to
  the local backend. It does not send frame bytes.

## Jetson Nano Camera Mode

- `backend/hardware/camera.py` captures a configured V4L2 device.
- Frames are mirrored and resized to 320×240, then contrast enhanced.
- OpenCV FaceDetectorYN uses the bundled YuNet model; OpenCV DNN runs the
  bundled MediaPipe palm detector.
- Face processing is configured for up to 8 FPS by default; palm inference is
  sampled less frequently and paused during gameplay to limit CPU load.
- Face position and hand state are published as events; frames are discarded.

On standby, a detected raised hand starts Catch Santa's Gift directly in
Browser and Jetson Camera modes. In the menu, a raised hand held above
the face for five seconds confirms a preselected option. After a game, the
result screen shows the Top 5 and returns to standby after five seconds. Face
position selects the left, center, or right screen region. See
[Camera Setup](./CAMERA_SETUP.md) for user flow and diagnostics.

Low light, backlighting, occlusion, or a small/distant face can reduce
detection reliability. Jetson Nano camera accuracy and CPU/memory usage have
not yet been measured with the target webcam. The current OpenCV DNN pipeline
uses CPU inference; Jetson GPU acceleration is not configured.

## Privacy and Runtime Notes

The project code does not write or send camera frames. Browser Mode sends
position/motion/gesture metadata to the local Flask backend, not images.

The bundled MediaPipe runtime contains code for sending logs to
`https://odml.pa.googleapis.com/v1/log`. Whether this logging code is invoked
by the configured detectors and what its payload contains have not been
verified. Consequently, strict no-outbound-network behavior has not been
certified for Browser Mode. This logging code is separate from face/hand
inference.

The bundled MediaPipe Tasks Vision runtime is Apache-2.0 licensed; its
`LICENSE` and `NOTICE` are included beside the runtime. YuNet is MIT licensed
and the palm detector is Apache-2.0 licensed; license files are in
`backend/models`.
