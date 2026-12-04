# Local Face and Hand Detection

The kiosk detects faces and raised hands locally. Video frames are not sent to
the backend or stored.

- Browser camera mode uses MediaPipe Tasks Vision for face detection and hand
  landmarks. The runtime and model files are bundled under `frontend/vendor`
  and `frontend/models`, so inference does not require an external service.
- Raspberry Pi camera mode uses OpenCV DNN with YuNet face detection and the
  MediaPipe palm detector. Model files and their upstream licenses are under
  `backend/models`.
- Both pipelines improve low-light contrast before detection. Face center
  drives left/center/right selection; a detected hand above the face triggers
  the five-second confirmation.

These are feature detectors, not face recognition: they do not identify or
track a person's identity. Very low light, strong backlighting, occlusion, or a
small face far from the camera can still prevent detection.

The bundled MediaPipe Tasks Vision runtime is Apache-2.0 licensed; its
`LICENSE` and `NOTICE` are included beside the runtime. YuNet is MIT licensed
and the palm detector is Apache-2.0 licensed; the upstream license texts are
included in `backend/models`.
