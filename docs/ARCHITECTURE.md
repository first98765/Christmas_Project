# System Architecture

```text
USB UVC webcam (/dev/video0)
        │
        ▼
OpenCV motion segmentation (320 × 240, 5 FPS, local-only)
        │ motion_detected / body_position
        ▼
EventManager ─ StateManager ─ Flask REST/SSE ─ Chromium kiosk
                                      │
                                      ├─ Canvas game controlled by body position
                                      ├─ Dwell selection for menu and result actions
                                      └─ SQLite scores and leaderboard
```

Video frames are processed in memory on the Raspberry Pi. The application does not
save, stream, or upload camera frames.

# Data Flow

1. The camera adapter captures low-resolution frames and compares them with a
   locally learned background.
2. Large foreground contours update visitor activity and publish a normalized
   horizontal body position over SSE.
3. Camera motion displays a temporary Santa popup over the running standby UI;
   it does not change the main application state.
4. Remaining in the camera view keeps the visitor active; after 15 seconds with
   no detected body, the state machine returns to standby.
5. Body position selects a menu/result action by screen third and confirms it
   after a short dwell. During gameplay it moves the gift basket horizontally.
6. Game results remain local in SQLite.

# State Machine

```text
STANDBY -> MENU -> PLAYING -> RESULT
             |                  |
             +-> LEADERBOARD <--+
             +-> STANDBY

Santa greeting popup: independent overlay shown during STANDBY only.

No detected body/activity for 15 seconds -> STANDBY (except during gameplay)
```

Camera events cannot interrupt active gameplay. A keyboard fallback is retained
for development and troubleshooting.

# Database Schema

```sql
players(id, player_name, created_at)
scores(id, player_id, score, duration, missed_gifts, submission_key, created_at)
```

Scores sort by descending score, then ascending achievement time. Duplicate
submissions are prevented by a unique submission key and server-side session
validation.
