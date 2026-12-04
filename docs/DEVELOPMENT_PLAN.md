# Development Plan

## Completed Foundation

1. Dockerized Flask backend and offline frontend.
2. USB camera motion-tracking adapter with mock mode.
3. State management and SSE event stream.
4. SQLite players and scores.
5. Body-position navigation and Canvas game controls.
6. RPi Docker and labwc kiosk startup configuration.

## Camera Validation

- Connect a USB UVC camera and identify its `/dev/videoN` device.
- Run the camera test script.
- Verify wake-on-motion, body-position control, dwell selection, and standby.
- Confirm camera frames are never saved or transmitted.

## Exhibition Validation

- Test continuous operation and lighting changes.
- Monitor Raspberry Pi 3 CPU/RAM at configured 320×240, 5 FPS.
- Test database persistence and browser/backend recovery.
