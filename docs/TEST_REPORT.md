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

## Jetson Nano Setup Status

On 2026-12-09, the Jetson Nano was inspected over SSH and the camera backend
was built and started on the target. Previous Raspberry Pi setup records are
historical only and do not establish Jetson performance.

| Check | Status |
|---|---|
| Target OS | NVIDIA L4T R32.7.6, Ubuntu 18.04, aarch64. |
| Docker Compose | Camera configuration validated with Compose 1.17.1. |
| ARM64 OpenCV camera image | Built successfully on the Jetson. |
| Backend health | `/api/health` returned `status=ok`, `mode=camera`. |
| Camera device/status | `/dev/video0` present; API reported camera `ready`. |
| Physical webcam capture | One in-memory diagnostic frame read at 640×480; frame not saved. |
| GDM automatic login and kiosk autostart | Not verified after reboot; duplicate `[daemon]` sections were found and need normalization. |
| Jetson Nano camera performance | Not measured with the target camera. |
| Gesture accuracy, reboot recovery, and extended stability | Not tested. |

## Not Verified in This Audit

- Full backend unit-test suite.
- Physical camera gesture accuracy across lighting and visitor distances.
- 24-hour stability or CPU/memory profiling on Jetson Nano.
- Strict no-outbound-network operation in Browser Mode. The bundled MediaPipe
  runtime contains a logging endpoint; invocation and payload are unverified.
- Camera behavior after repeated device disconnect/reconnect cycles.

For the implemented setup and known limitations, see
[Camera Setup](./CAMERA_SETUP.md) and [Architecture](./ARCHITECTURE.md).
