# Development and Validation Plan

## Current Implementation

- Flask backend and locally served frontend run in Docker.
- Mock, Browser, and Jetson Camera modes are available.
- Browser Mode runs bundled MediaPipe face/hand models locally.
- Camera Mode uses OpenCV DNN face/palm models and a configurable V4L2 device.
- State changes and camera interaction events are distributed through SSE.
- The home scene includes snow, animated wildlife, and an independent Santa
  overlay.
- The Catch Santa's Gift game submits a session-bound score to local SQLite.
- Jetson Nano startup is configured with a systemd backend and desktop-session kiosk service.

## Remaining Validation

1. Connect the intended USB webcam to the target Jetson Nano and verify
   `/dev/videoN`, camera health, detection, and disconnect/reconnect recovery.
2. Test raised-hand entry and five-second confirmation under expected lighting,
   distance, portrait orientation, and visitor positions.
3. Measure CPU, memory, and frame rate on the Jetson Nano. Reduce processing
   load if the kiosk animation becomes unstable.
4. Run automated tests and targeted game-score cases on the current checkout.
5. Test a clean boot, service recovery, SQLite persistence, and an extended
   operating session.
6. Investigate the bundled MediaPipe logger before making a zero-outbound-
   network claim for Browser Mode; confirm whether it runs and what it sends.

Camera testing should be done locally on the intended device. Do not collect or
retain camera footage as part of the validation plan.
