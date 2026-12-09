# Christmas Station

Christmas Station is a locally operated, camera-controlled Christmas kiosk
designed for NVIDIA Jetson Nano and development on a Mac or PC. A Flask backend
serves the web interface from Docker. Camera inference, game state, and scores
are processed or stored on the local device. Browser Mode's bundled MediaPipe
runtime includes an unverified logging endpoint; see the network limitation
below before treating that mode as strictly offline.

For camera-based interaction, a USB UVC webcam is the only required physical
input. Keyboard controls are available for development.

## Visitor Experience

- The standby screen shows a snowy Christmas scene, falling snow, and animated
  woodland characters.
- Background scenes rotate locally. The animals follow detected horizontal
  movement when available and wander gently as a fallback.
- Visitor movement can show an animated Santa popup over the home scene. The
  popup does not replace the scene or block navigation.
- Raising a hand on the home screen starts Catch Santa's Gift immediately in
  Browser and Jetson Camera modes. Mock Mode retains keyboard/menu
  navigation.
- On the result screen, the Top 5 players and the current score are shown for
  five seconds before the kiosk returns to standby for the next player.
- The menu uses horizontal position to preselect an option; holding a raised
  hand for five seconds confirms it.
- The Canvas wildlife scene currently draws a rabbit, deer, fox, and squirrel;
  other animal types are not currently rendered.
- Catch Santa's Gift is a 30-second Canvas game. Horizontal body position moves
  the basket. Normal, special, and bonus gifts are worth 10, 30, and 50 points.
- Results and the top-ten leaderboard use scores stored in local SQLite.

The live score and final result use one game session. Duplicate renders from
the server event stream and API response are ignored so a second game instance
cannot submit a competing score.

## Camera Modes

Set `MODE` in `.env`:

| Mode | Camera processing | Use |
|---|---|---|
| `mock` | None | Development without a camera; keyboard fallback is available. |
| `browser` | Browser runs bundled MediaPipe face and hand models locally. | Mac/PC webcam testing. |
| `camera` | Backend keeps the newest UVC frame, detects faces at up to 8 FPS, and samples palm detection less often to limit CPU load. | Jetson Nano with a USB UVC webcam. |

Both camera paths process frames locally and discard them. Browser mode sends
only normalized position, motion, and hand-raised events to the backend; video
frames are not uploaded or stored. The models detect faces and hands but do not
identify people. See [Local Face and Hand Detection](./docs/OBJECT_DETECTION.md)
for model details.

### Configuration Note

Compose passes `MODE`, `CAMERA_DEVICE`, `CAMERA_FPS`, `INACTIVITY_TIMEOUT`,
`GIFT_GAME_DURATION`, and `LOG_LEVEL` from `.env`. `HOST_BIND` and `HOST_PORT`
control the host address and port; the default host port is 5001 to avoid
conflicts with macOS services such as AirPlay Receiver. `INSTALL_CAMERA` is a
build argument. The container port remains 5000 and the database path is
`/app/data/christmas.db`.
Camera processing defaults to 8 FPS. The startup script adds missing
`.env` defaults without replacing existing settings, including for the older
Docker Compose release shipped with some JetPack 4 images.

## Run on a Mac or PC

1. Create a local environment file if one does not already exist:

   ```bash
   test -f .env || cp .env.example .env
   ```

2. Set `MODE=mock` for keyboard-only development, or `MODE=browser` to test a
   webcam.
3. Build and start the app:

   ```bash
   docker compose up -d --build
   ```

4. Open [http://127.0.0.1:5001](http://127.0.0.1:5001).

In browser mode, click **Enable PC camera** and grant camera permission.
Click **Stop PC Camera** when finished. To stop the service, run
`docker compose down`.

The project code uses local assets and local inference, but the bundled
MediaPipe runtime contains code for sending logs to a Google endpoint. Whether
that code runs in this configuration, or what its payload contains, has not
been verified. A strict no-outbound-network guarantee for browser mode is
therefore not established.

### Keyboard Fallback

| Key | Action |
|---|---|
| `Enter` / `A` | Start, select, or resume |
| `Left` / `B` | Move left / previous option |
| `Right` / `C` | Move right / next option |
| `Escape` / `D` | Pause or return, depending on the screen |

## NVIDIA Jetson Nano Setup

Use a 64-bit Ubuntu-based NVIDIA JetPack image for Jetson Nano (JetPack 4.6.x
uses Ubuntu 18.04). The installer uses CPU-based OpenCV DNN inference; it does
not require CUDA or the NVIDIA container runtime. JetPack/OS image
compatibility and actual camera performance must be checked on the target Nano.

1. Connect a USB UVC webcam and identify it with `v4l2-ctl --list-devices`.
2. Copy the project to a directory in your Jetson user's home directory.
3. Set `MODE=camera` and, if needed, set `CAMERA_DEVICE` in `.env`.
4. Run `./scripts/install-jetson.sh`. It installs Docker, Compose, Chromium,
   and camera tools and configures the backend, GDM auto-login, and
   desktop-session kiosk. The installer needs administrator approval once;
   it does not disable the user's password or enable passwordless `sudo`.
5. Reboot after installation. The installer configures GDM to log in as the
   current user automatically and launches Chromium when the desktop session
   starts. Chromium startup disables GNOME idle locking and X11 screen
   blanking for the kiosk session. If you connect the camera later, restart the
   backend so Docker can map its device:

   ```bash
   sudo systemctl restart christmas-backend.service
   ```

The kiosk starts Chromium with its basic password store so it does not request
the desktop keyring password at startup. Do not save website passwords in this
kiosk browser; this mode does not protect saved browser passwords with the
desktop keyring.

Check the backend with `curl http://127.0.0.1:5001/api/health` and the kiosk
with `systemctl --user status christmas-kiosk.service` from the Jetson desktop.

The Jetson camera container now builds and reports the connected camera ready.
Gesture accuracy, performance, clean-boot behavior, and reconnect recovery
have not yet been verified on the target hardware. GDM currently has duplicate
`[daemon]` sections, so automatic login needs to be normalized by rerunning
the installer with administrator authorization, then rebooting.
Automatic login removes the desktop password prompt after reboot; use a
dedicated kiosk account and restrict physical access to the device.

## Development Checks

With the project's Python dependencies installed, run the backend tests from
the project root:

```bash
python -m pip install -r requirements.txt
python -m unittest discover -s tests
```

For camera diagnostics on a running camera-mode container:

```bash
docker compose exec christmas-backend python /app/scripts/test_camera.py
```

The diagnostic captures a frame in memory and does not save it.

## Data, Backups, and Troubleshooting

- SQLite database: `data/christmas.db`
- Create a local backup: `./scripts/backup.sh`
- Health check: `curl http://127.0.0.1:5001/api/health`
- Container logs: `docker compose logs --tail=100`
- Camera devices: `v4l2-ctl --list-devices` and `ls -l /dev/video*`
- Jetson backend logs: `journalctl -u christmas-backend.service`
- Jetson kiosk logs: `journalctl --user -u christmas-kiosk.service`

If the camera is absent at startup, the backend can still run, but health
reports it as unavailable. Connect the webcam and restart the backend. If the
page is blank, check the kiosk service and backend health endpoint.

## Project Layout

```text
backend/       Flask API, app state, camera, score service, SQLite
frontend/      Kiosk UI, Canvas scenes/game, camera pipeline, local assets/models
tests/         Backend and camera unit tests
scripts/       Jetson setup, kiosk/start/stop, camera test, backup
systemd/       Backend and kiosk service definitions
docs/          Architecture, camera setup, folder structure, test notes
data/          Local SQLite database and backups
```

See [Camera Setup](./docs/CAMERA_SETUP.md), [Architecture](./docs/ARCHITECTURE.md),
and [Test Report](./docs/TEST_REPORT.md) for more details.
