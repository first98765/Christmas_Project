# Christmas Station

Christmas Station is a locally operated, camera-controlled Christmas kiosk
designed for Raspberry Pi 3 and development on a Mac or PC. A Flask backend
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
  Browser and Raspberry Pi Camera modes. Mock Mode retains keyboard/menu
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
| `camera` | Backend keeps the newest UVC frame, detects faces at up to 8 FPS, and samples palm detection less often to protect Pi performance. | Raspberry Pi with a USB UVC webcam. |

Both camera paths process frames locally and discard them. Browser mode sends
only normalized position, motion, and hand-raised events to the backend; video
frames are not uploaded or stored. The models detect faces and hands but do not
identify people. See [Local Face and Hand Detection](./docs/OBJECT_DETECTION.md)
for model details.

### Configuration Note

Compose passes `MODE`, `CAMERA_DEVICE`, `CAMERA_FPS`, `INACTIVITY_TIMEOUT`,
`GIFT_GAME_DURATION`, and `LOG_LEVEL` from `.env`. `HOST_BIND` controls the
host bind address, and `INSTALL_CAMERA` is a build argument. The container
port and database path are fixed at 5000 and `/app/data/christmas.db`.
Camera processing defaults to 8 FPS.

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

4. Open [http://127.0.0.1:5000](http://127.0.0.1:5000).

In browser mode, click **Enable PC camera** and grant camera permission.
Click **Stop Mac Camera** when finished. To stop the service, run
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

## Raspberry Pi Setup

1. Connect a USB UVC webcam and identify it with `v4l2-ctl --list-devices`.
2. Copy the project to `/home/pi/christmas_station`.
3. Set `MODE=camera` and, if needed, set `CAMERA_DEVICE` in `.env`.
4. Run `./scripts/install-rpi.sh`. It installs Docker, Compose, Chromium, and
   camera tools and configures the backend and kiosk services.
5. Reboot after installation. If you connect the camera later, restart the
   backend so Docker can map its device:

   ```bash
   sudo systemctl restart christmas-backend.service
   ```

The kiosk starts Chromium with its basic password store so it does not request
the desktop keyring password at startup. Do not save website passwords in this
kiosk browser; this mode does not protect saved browser passwords with the
desktop keyring.

Check the backend with `curl http://127.0.0.1:5000/api/health` and the kiosk
with `systemctl --user status christmas-kiosk.service` from the Pi desktop.

Raspberry Pi OS, Docker, and kiosk startup have been set up previously, but
camera tracking and performance still need verification with the actual webcam
on the target Pi.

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
- Health check: `curl http://127.0.0.1:5000/api/health`
- Container logs: `docker compose logs --tail=100`
- Camera devices: `v4l2-ctl --list-devices` and `ls -l /dev/video*`
- Pi backend logs: `journalctl -u christmas-backend.service`
- Pi kiosk logs: `journalctl --user -u christmas-kiosk.service`

If the camera is absent at startup, the backend can still run, but health
reports it as unavailable. Connect the webcam and restart the backend. If the
page is blank, check the kiosk service and backend health endpoint.

## Project Layout

```text
backend/       Flask API, app state, camera, score service, SQLite
frontend/      Kiosk UI, Canvas scenes/game, camera pipeline, local assets/models
tests/         Backend and camera unit tests
scripts/       Raspberry Pi setup, start/stop, camera test, backup
systemd/       Backend and kiosk service definitions
docs/          Architecture, camera setup, folder structure, test notes
data/          Local SQLite database and backups
```

See [Camera Setup](./docs/CAMERA_SETUP.md), [Architecture](./docs/ARCHITECTURE.md),
and [Test Report](./docs/TEST_REPORT.md) for more details.
