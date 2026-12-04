# Christmas Station

Offline Christmas kiosk for Raspberry Pi 3. Visitor detection and user input use
one USB UVC webcam; the project no longer uses PIR, DHT22, or physical buttons.

## What It Does

- Displays animated snow in standby.
- Detects a visitor locally and shows Santa in a temporary animated popup
  without replacing the standby screen.
- Returns to snow after 15 seconds without detected visitor activity.
- Uses the visitor's horizontal body position to select menu actions and move
  the game basket.
- Uses left/center/right movement to preselect and a five-second raised-hand hold
  to confirm menu/result choices.
- Lets visitors raise a hand to open the main menu directly; Santa's welcome is
  optional and never blocks navigation.
- Shows original animated woodland characters following horizontal face
  movement on the standby screen, with gentle wandering when tracking is absent.
- Rotates through ten supplied Christmas scenes every 30 seconds while idle;
  the image stays still during the game and menus.
- Stores game scores in a local SQLite database.
- Processes camera frames in memory on the Pi or locally in the Mac test
  browser. It does not record, upload, or stream them.

Camera processing is local. The Pi uses OpenCV DNN face and palm models at
320×240; the Mac browser test uses local MediaPipe face and hand models.
Contrast enhancement helps in uneven lighting. Face position drives
navigation; a detected hand above the face confirms a selection. The models
detect features only and do not identify people. See
[Local Face and Hand Detection](./docs/OBJECT_DETECTION.md) for model details.

## Development on a PC

```bash
cp .env.example .env
docker compose up --build
```

Open `http://127.0.0.1:5000`. Mock mode runs without a camera and retains
keyboard controls for development (Enter/A, Left/B, Right/C, Escape/D).

### Test with a Mac camera

Set `MODE=browser` in `.env`, then rebuild and start the app:

```bash
docker compose up -d --build
```

Open `http://127.0.0.1:5000` and click **Enable Mac Camera**. Allow camera
access when the browser asks. The browser processes frames locally and sends
only motion, position, and raised/lowered signals to the backend; video is
never sent or stored. A small preview and left/center/right indicator help
verify face tracking; face and hand boxes are drawn locally. Move or tap to
preselect, then raise one hand above your head and hold it for five seconds to
confirm. Click
**Stop Mac Camera** to end capture. Return `MODE` to `mock` when finished.

## Raspberry Pi Setup

1. Connect a USB UVC webcam to the Pi. Confirm its device with
   `v4l2-ctl --list-devices`; configure `CAMERA_DEVICE` if it is not `/dev/video0`.
2. Copy the project to `/home/pi/christmas_station`.
3. Run `./scripts/install-rpi.sh`. It installs Docker, Compose, Chromium, and
   camera tools, configures camera mode, and sets up the backend and labwc kiosk.
4. Reboot or restart the backend service after connecting a camera:
   `sudo systemctl restart christmas-backend.service`.
5. Check backend with `curl http://127.0.0.1:5000/api/health` and kiosk with
   `systemctl --user status christmas-kiosk.service` from the Pi desktop.

If no camera is connected during startup, the backend still runs and reports
`camera: "unavailable"`. Connect the webcam and restart the backend so Docker can
map the video device and build the OpenCV image.

## Camera Test

```bash
docker compose exec christmas-backend python /app/scripts/test_camera.py
```

Run after starting in camera mode. The test captures one frame in memory and
does not save it.

## Database and Backup

- Database: `data/christmas.db`
- Backup: `./scripts/backup.sh`
- API backup: `POST /api/backup`

## Troubleshooting

- Check device names: `v4l2-ctl --list-devices` and `ls -l /dev/video*`.
- Check health: `curl http://127.0.0.1:5000/api/health`.
- Camera should report `"ready"` when the container can open the selected device.
- Review logs with `docker compose logs --tail=100` and
  `journalctl -u christmas-backend.service`.
- If the page is blank, check `systemctl --user status christmas-kiosk.service`
  and `journalctl --user -u christmas-kiosk.service`.

See [Camera Setup](./docs/CAMERA_SETUP.md) for privacy, device access, and
interaction details.
