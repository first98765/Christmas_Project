# Camera Setup and Troubleshooting

The kiosk supports an optional USB UVC webcam. Camera-based interaction uses
the camera as its physical input; Mock Mode remains available without a camera.

## Operating Modes

| Mode | Camera source | Detection location |
|---|---|---|
| `mock` | None | No detector; keyboard fallback is available. |
| `browser` | Browser-accessible webcam | Local MediaPipe face and hand models in the browser. |
| `camera` | USB UVC device, normally `/dev/video0` | OpenCV DNN face and palm models in the backend. |

### Mock Mode

Set `MODE=mock` in `.env`, then run:

```bash
docker compose up -d --build
```

Open `http://127.0.0.1:5001`. This mode is for UI, navigation, and game
development without camera hardware.

### Browser Mode on Mac/PC

1. Set `MODE=browser` in `.env`.
2. Run `docker compose up -d --build`.
3. Open `http://127.0.0.1:5001`, choose **Enable PC camera**, and grant
   permission when the browser prompts.
4. Choose **Stop PC Camera** to stop capture and release the stream.

The browser samples 320×240 frames every 200 ms and runs locally bundled
MediaPipe face and hand models. If permission is denied, allow camera access
for `127.0.0.1` in browser settings and retry. The preview shows locally drawn
detection boxes and face position.

### Camera Mode on NVIDIA Jetson Nano

Use a USB UVC webcam and a 64-bit Ubuntu-based NVIDIA JetPack image (JetPack
4.6.x for Nano uses Ubuntu 18.04). The project expects `/dev/video0` by
default; find the actual path with:

```bash
v4l2-ctl --list-devices
ls -l /dev/video*
```

Set `MODE=camera` and, if necessary, `CAMERA_DEVICE=/dev/videoN` in `.env`.
Then run the Jetson installer and startup script:

```bash
./scripts/install-jetson.sh
./scripts/start.sh
```

The installer adds Docker, Compose, Chromium, and camera tools, then installs
the backend service, configures GDM automatic login for the current user, and
sets up desktop-session autostart for the kiosk.
Run it as the intended kiosk user and approve its administrator prompts once;
it does not configure passwordless `sudo`.
The kiosk launcher reapplies GNOME idle/lock settings and disables X11 screen
blanking and DPMS each time it starts.
It only creates a camera-mode `.env` when one does not already exist; an
existing `.env` is preserved, so check its `MODE` before installation. The
startup script maps the selected video device when it exists and builds
camera dependencies. The Compose overlay maps only that video device and does
not enable privileged mode. OpenCV DNN inference remains CPU-based; CUDA and
the NVIDIA container runtime are not currently used.

The startup script adds missing `.env` defaults without changing existing
values, which supports the older Docker Compose release on some JetPack 4
images.
Automatic login means anyone with physical access can use the logged-in
desktop session; use a dedicated kiosk account and restrict physical access.

After connecting a camera that was absent at startup, restart the backend to
add the device mapping:

```bash
sudo systemctl restart christmas-backend.service
```

The backend retries camera initialization if the device is missing or capture
reads fail. Health reports the camera status at:

```bash
curl http://127.0.0.1:5001/api/health
```

For one-frame diagnostics from the running camera container:

```bash
docker compose exec christmas-backend python /app/scripts/test_camera.py
```

The diagnostic opens the selected device, reads one frame in memory, and
releases it without saving the frame.

## Resolution, Rate, and Gestures

- Camera capture reads MJPEG at up to 25 FPS on a dedicated thread, keeping
  only the newest frame so slow inference cannot build a queue of stale frames.
  The mirrored 320×240 preview refreshes at up to 10 FPS.
- Face detection runs on a 256×192 image at up to 8 FPS by default. Palm
  detection runs every third processed frame when a face is present and
  pauses during gameplay, where only face tracking is needed.
- Browser processing uses 320×240 frames, sampled every 200 ms, with locally
  bundled MediaPipe models.
- On standby, raising a hand starts Catch Santa's Gift immediately in Browser
  and Jetson Camera modes.
- In the menu, horizontal position preselects; holding a raised hand above the
  detected face for five seconds confirms.
- After a game, the result screen shows the Top 5 and returns to standby after
  five seconds.
- Santa appears as a temporary overlay on the standby scene. It does not
  replace the scene or block starting the game.
- During Catch Santa's Gift, horizontal position moves the basket.

The backend default game duration is 30 seconds; the frontend also uses a
30-second game duration. The frontend measures elapsed time against a
monotonic clock rather than accumulating capped animation-frame deltas, so
slow rendering does not lengthen the game; pausing excludes the paused time.

## Privacy and Known Limitations

Application camera frames are processed locally. The frontend sends normalized
position, motion, and hand-raised events to the backend, not video frames.
Frames are not stored by the application, and detectors do not identify
people. The backend does not save camera images.

The inference models are local, but the bundled MediaPipe runtime contains
logging code for a Google endpoint. Whether it executes in this app or what its
payload contains has not been verified. Therefore a strict no-outbound-network
guarantee for Browser Mode is not established.

Face and hand detection can fail with very low light, backlighting, occlusion,
or a small/distant face. Earlier isolated inference timings and thermal
observations came from a Raspberry Pi and do not predict Jetson Nano
performance. Measure camera accuracy, CPU/memory load, frame rate, and thermal
behavior on the actual Jetson setup.

## Configuration Caveat

Compose forwards `MODE`, `CAMERA_DEVICE`, `CAMERA_FPS`, `INACTIVITY_TIMEOUT`,
`GIFT_GAME_DURATION`, and `LOG_LEVEL` from `.env`. `HOST_BIND` and `HOST_PORT`
set the host address and port; the default host port is 5001. `INSTALL_CAMERA`
is a build argument. The container `PORT` remains 5000 and
`DATABASE_PATH` is fixed by the Compose file. Defaults are 8 FPS, a
15-second inactivity timeout, a 30-second game duration, and INFO logging.

For model details and licenses, see [camera models](../backend/models/README.md),
[browser models](../frontend/models/README.md), and
[Local Face and Hand Detection](./OBJECT_DETECTION.md).
