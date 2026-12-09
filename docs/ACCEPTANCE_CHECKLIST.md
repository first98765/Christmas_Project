# Acceptance Checklist

Status legend: **Implemented** means present in the current code/configuration;
**Verified** means directly exercised; **Unverified** means the required
hardware or test has not been available.

## Visitor Experience

- [x] Home screen, snow, wildlife, and Santa overlay are implemented.
- [x] Santa is an overlay; home scene remains the background.
- [x] Home gesture opens the menu directly; Santa is not a required step.
- [x] Menu choices use horizontal preselection and a five-second raised-hand confirmation.
- [x] Result screen shows the Top 5 and returns to standby after five seconds.
- [x] Keyboard fallback is available in Mock Mode.
- [x] Game uses a 30-second round and gift values of 10, 30, and 50 points.
- [x] Live score HUD updates when the game awards points.
- [x] Duplicate game rendering is guarded in the frontend.
- [ ] Physical-camera gesture accuracy verified on the target device — Unverified.

## Score and Persistence

- [x] Game results are submitted to the backend and stored in local SQLite.
- [x] Backend validates the session and prevents duplicate submission keys.
- [x] One browser run saved a score of 100, matching its last observed live score.
- [ ] Multiple scoring edge cases and the full automated suite — Not verified in this documentation audit.
- [ ] Leaderboard behavior independently exercised end-to-end — Not verified here.

## Deployment, Privacy, and Performance

- [x] Docker and Raspberry Pi systemd/labwc deployment configuration exists.
- [x] Prior setup work reported Pi OS, Docker, backend health, and kiosk service running.
- [ ] Fresh boot/reboot recovery test — Not verified.
- [x] Application code processes camera frames locally and sends no frame data to Flask.
- [ ] Strict zero-outbound-network guarantee for Browser Mode — Not certified; MediaPipe logging behavior is unverified.
- [ ] Raspberry Pi 3 camera accuracy, CPU/memory, and frame-rate targets — Not measured.
- [ ] 24-hour stability — Not tested.
