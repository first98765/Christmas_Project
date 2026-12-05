# Project Structure

```text
christmas_station/
├── backend/
│   ├── api/routes.py                 REST endpoints and SSE stream
│   ├── core/                         Event manager and navigation state
│   ├── database/                     SQLite and leaderboard
│   ├── hardware/                     Camera capture and OpenCV detector
│   ├── models/                       YuNet/palm models and licenses
│   ├── services/                     Score session validation/storage
│   ├── app.py                        Flask application factory
│   └── config.py                     Runtime configuration
├── data/                             Local SQLite database and backups
├── docs/                             Architecture and operating docs
├── frontend/
│   ├── assets/                       Local visual asset manifest
│   ├── css/                          Kiosk, game, and animation styles
│   ├── js/                           UI, camera, Canvas scenes, and game
│   ├── models/                       Browser MediaPipe models
│   ├── vendor/mediapipe/             Local MediaPipe runtime and WASM
│   └── index.html                    Kiosk entry point
├── scripts/                          Pi install/start/stop, backup, diagnostics
├── systemd/                          Backend and kiosk service units
├── tests/                             Backend and camera unit tests
├── Dockerfile
├── docker-compose.yml
├── docker-compose.camera.yml
├── requirements.txt
└── requirements-camera.txt
```

The SQLite file is `data/christmas.db`; keep it on the persistent host data
mount. See [Architecture](./ARCHITECTURE.md) for runtime relationships and
[Camera Setup](./CAMERA_SETUP.md) for deployment steps.
