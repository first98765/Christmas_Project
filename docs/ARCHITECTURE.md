# System Architecture

Christmas Station is a local interactive kiosk. A Flask application serves
the HTML/CSS/JavaScript frontend and REST API through Gunicorn. The frontend
uses Canvas for snow, wildlife, and gameplay. A local EventManager distributes
camera and state events to browser clients with Server-Sent Events (SSE).
SQLite stores players and game results.

## System Overview

```mermaid
flowchart LR
  subgraph Inputs
    PC["Mac/PC webcam"]
    JETSON["Jetson USB UVC camera"]
    KEYS["Keyboard fallback"]
  end
  subgraph LocalProcessing
    MP["Browser MediaPipe"]
    CV["Jetson OpenCV DNN"]
    UI["HTML/CSS/JavaScript UI"]
    CANVAS["Snow, wildlife, and game Canvas"]
  end
  API["Flask REST API"]
  SSE["EventManager / SSE"]
  STATE["StateManager"]
  DB[("SQLite data/christmas.db")]
  PC --> MP
  JETSON --> CV
  MP -->|"position, motion, hand events"| API
  CV -->|"position, motion, hand events"| SSE
  KEYS --> UI
  API <--> STATE
  API <--> DB
  SSE --> UI
  UI --> CANVAS
```

The browser and Jetson camera paths use local model files and do inference locally.
The application backend receives event metadata from Browser Mode, not video
frames. No cloud vision inference service is used.

## Camera Processing and Event Flow

```mermaid
flowchart TD
  A["Camera permission/device open"] --> B["Capture newest frame; resize and mirror to 320x240"]
  B --> C{"Mode"}
  C -->|"browser"| D["MediaPipe face + hand models, every 200 ms"]
  C -->|"camera"| E["OpenCV YuNet face + palm DNN, up to 8 face FPS"]
  D --> F["Normalize face position and hand state"]
  E --> F
  F --> G["motion_detected / body_position / hand_raised"]
  G --> H["REST event endpoint or EventManager"]
  H --> I["Frontend controls, Santa overlay, wildlife, game"]
```

In Jetson Camera Mode, a dedicated reader continuously captures MJPEG frames at
up to 25 FPS and replaces the shared frame with the newest image, avoiding
stale-frame backlogs. The mirrored 320×240 preview refreshes at up to 10 FPS.
Face detection uses 256×192 input and runs at up to 8 FPS by default; palm
detection runs every third processed frame, only when a face is present, and
is paused during gameplay. Face-position events are emitted no faster than
the configured processing interval; significant movement is reported at most
once every 1.5 seconds.

In Browser Mode, `getUserMedia` captures video in the browser without audio.
The browser crops/mirrors the frame to 320×240, runs the bundled MediaPipe face
and hand models every 200 ms, and sends normalized events to Flask. No image
bytes are sent to the backend.

Both detectors identify face/hand features, not personal identity. Low light,
backlighting, occlusion, or distance may reduce detection quality.

## Frontend

- `frontend/index.html` loads the kiosk and local styles/scripts.
- `frontend/js/app.js` renders application screens, calls REST endpoints, and
  consumes SSE events.
- `snow.js` and `wildlife.js` animate the standby scene. The wildlife Canvas
  currently draws a rabbit, deer, fox, and squirrel; animals wander when
  position tracking is unavailable.
- `santa-popup.js` renders an independent, timed overlay. It does not navigate
  away from standby or pause the scene.
- `browser-camera.js` owns the Browser Mode webcam stream and local detector
  instances.
- `game.js` owns the Catch Santa's Gift Canvas loop. Its live score callback
  updates the HUD when points are earned.

## Backend and Communication

`backend/app.py` creates the Flask app, database, score service, camera, event
manager, and state manager. `backend/api/routes.py` defines these HTTP
endpoints:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Service, mode, state, and camera status. |
| `GET` | `/api/state` | Current navigation state. |
| `POST` | `/api/state/activity` | Refresh inactivity timer. |
| `POST` | `/api/state/transition` | Request a valid state transition. |
| `POST` | `/api/mock/visitor` | Publish a mock visitor event in Mock Mode. |
| `POST` | `/api/mock/body-position` | Publish mock horizontal position in Mock Mode. |
| `POST` | `/api/camera/status` | Set Browser Mode camera status. |
| `POST` | `/api/camera/event` | Publish Browser Mode motion, position, or hand event. |
| `POST` | `/api/game/start` | Start a game session and return its session key. |
| `POST` | `/api/game/finish` | Validate and store a submitted game result. |
| `GET` | `/api/leaderboard` | Return the top ten scores. |
| `POST` | `/api/backup` | Copy the configured SQLite file to a sibling backup file. |
| `GET` | `/api/events` | Open an SSE event stream. |

SSE event names include `state_changed`, `camera_status`, `motion_detected`,
`body_position`, `hand_raised`, and `game_finished`. `EventManager` fans each
event out to subscribed clients; the event payloads contain metadata, not
camera frames.

## Application State and Gestures

```mermaid
stateDiagram-v2
  [*] --> STANDBY
  STANDBY --> PLAYING: raised hand (camera modes)
  STANDBY --> MENU: A/Enter
  MENU --> PLAYING: Catch Santa's Gift
  MENU --> LEADERBOARD: Top 10
  MENU --> STANDBY: Back to home
  PLAYING --> RESULT: game completed
  PLAYING --> STANDBY: explicit transition
  RESULT --> STANDBY: after five seconds
  LEADERBOARD --> MENU: back
  LEADERBOARD --> STANDBY: home
```

Santa visibility is an overlay state, separate from the main navigation state.
In Browser and Jetson Camera modes, the home raised-hand gesture starts
the game directly. Mock Mode's A/Enter control opens the menu. On the menu
screen, horizontal position selects a screen region and holding a raised hand
for five seconds confirms. The result screen shows the Top 5 players and
automatically returns to standby after five seconds. The backend also lists
`PLAYER_INPUT` as a state, but the current frontend has no separate
`PLAYER_INPUT` screen and the normal flow does not use it.

The backend defaults to a 15-second inactivity timeout outside gameplay.
Timeout handling is implemented in `StateManager`; gameplay is excluded from
the automatic timeout.

## Game Lifecycle and Score Integrity

```mermaid
sequenceDiagram
  participant UI as Frontend
  participant API as Flask API
  participant SSE as EventManager/SSE
  participant DB as SQLite
  UI->>API: POST /api/game/start
  API->>SSE: state_changed(PLAYING)
  API-->>UI: session_key, duration
  Note over UI: Ignore duplicate PLAYING render; keep one game instance
  UI->>UI: Catch gifts; update live score
  UI->>API: POST /api/game/finish(score, missed_gifts, session_key)
  API->>DB: Validate session and persist submitted score
  API->>SSE: state_changed(RESULT), game_finished
  API-->>UI: final result
  UI->>UI: Render the returned score
```

`app.js` avoids rendering the same backend state twice when a state-change SSE
event and the API response race. A replaced game is stopped and its HUD timer
is cleared; the HUD timer also checks that it belongs to the active game. The
live and final scores therefore come from one `CatchSantaGift` instance and one
session key.

Normal, special, and bonus gifts are worth 10, 30, and 50 points. Missed gifts
add zero points and increment the missed count. The backend validates session
age, player name, score range (0–5000), and missed count; it stores the
client-submitted total rather than replaying collisions itself. Session keys
are removed on submission and unique in the database, preventing duplicate
submissions. Sessions are held in memory, so a backend restart interrupts an
active game session.

## SQLite and Backups

`Database.initialize()` creates tables and an index when they do not exist; no
schema migration framework is implemented.

```sql
players(id, player_name, created_at)
scores(id, player_id, score, duration, missed_gifts, submission_key, created_at)
```

The leaderboard orders by score descending, then creation time ascending.
Compose mounts `./data` at `/app/data`, so scores survive container recreation
as long as the host data directory is preserved. `scripts/backup.sh` creates a
timestamped copy in `data/backups/`. The API backup endpoint instead creates or
replaces `christmas.db.backup` beside the configured database.

## Docker and Kiosk Deployment

The base Compose service runs the Python 3.11-slim image with Flask/Gunicorn,
serves the frontend on container port 5000, binds the host port to
`127.0.0.1:5001` by default, and mounts `./data`. It is not privileged.
`docker-compose.camera.yml` adds OpenCV dependencies and maps the configured
video device. The Jetson installer adds system packages, installs a
system-level backend unit and a user-level Chromium kiosk unit, and configures
desktop-session autostart.

## Security, Privacy, and Limitations

- Camera frames are held in memory for inference and are not written to disk by
  application code or included in REST/SSE payloads.
- Local models perform detection; the application does not implement face
  recognition or identity lookup.
- There is no API authentication. Compose binds to loopback by default; do not
  expose the service to an untrusted network by changing `HOST_BIND`.
- The MediaPipe vendor bundle contains code for logging to
  `https://odml.pa.googleapis.com/v1/log`. Whether it is invoked by this app
  and what its payload contains have not been verified. Strict offline/no
  outbound network behavior is therefore not certified for Browser Mode.
- Camera detection is configured at low frame rates to limit work. Actual
  Jetson Nano CPU/memory performance and camera accuracy have not been
  measured with the target webcam. The current OpenCV DNN path does not use
  Jetson GPU acceleration.
- Missing/unavailable Jetson camera devices are retried by the capture loop.

## Configuration Caveat

The base Compose service passes `MODE`, `CAMERA_DEVICE`, `CAMERA_FPS`,
`INACTIVITY_TIMEOUT`, `GIFT_GAME_DURATION`, and `LOG_LEVEL` from `.env`.
`HOST_BIND` and `HOST_PORT` configure the published host address and port;
`INSTALL_CAMERA` is a build argument. Compose fixes the container `PORT=5000`
and `DATABASE_PATH=/app/data/christmas.db`. The default published port is 5001
to avoid conflicts with macOS services that may occupy port 5000.
Defaults are 8 FPS, 15 seconds, 30 seconds, and INFO logging.
