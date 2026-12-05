# Test and Verification Report

This report distinguishes observed checks from features that are implemented
but have not been verified on the target hardware.

## Verified During Development

| Check | Result |
|---|---|
| Browser game start instrumentation | One game Canvas was created per start; duplicate render was not observed. |
| One 30-second browser game run | Final stored score was 100, matching the last observed live score. |
| Backend container health | Health endpoint reported healthy during the score verification run. |
| JavaScript diagnostics | No diagnostics were reported during that browser check. |

These are focused observations, not a complete automated or long-duration test
suite. The 100-point game run is a single sample and does not prove every
collision or scoring edge case.

## Raspberry Pi Setup Evidence

Previous setup work reported Raspberry Pi OS, Docker, the backend health
endpoint, and the Wayland/labwc Chromium kiosk service working on the Pi. This
documents setup evidence, not a fresh verification in this documentation
update.

| Check | Status |
|---|---|
| Pi OS, Docker, backend, and kiosk services | Previously reported running on the Pi. |
| ARM64 OpenCV camera image/import smoke test | Previously reported successful. |
| Physical webcam detection/tracking | Not verified; a webcam was not connected during the reported Pi setup. |
| Raspberry Pi 3 camera performance | Not measured with the target camera. |
| Reboot recovery and extended stability | Not tested. |

## Not Verified in This Audit

- Full backend unit-test suite.
- Physical camera gesture accuracy across lighting and visitor distances.
- 24-hour stability or CPU/memory profiling on Raspberry Pi 3.
- Strict no-outbound-network operation in Browser Mode. The bundled MediaPipe
  runtime contains a logging endpoint; invocation and payload are unverified.
- Camera behavior after repeated device disconnect/reconnect cycles.

For the implemented setup and known limitations, see
[Camera Setup](./CAMERA_SETUP.md) and [Architecture](./ARCHITECTURE.md).
