# Test Report

Status categories:

- **Verified development computer**
- **Verified mock mode**
- **Verified Raspberry Pi hardware**
- **Not yet tested**

## Initial Status

| Item | Status |
|---|---|
| Docker Compose configuration | Verified valid |
| ARM64 OpenCV camera image and V4L2 backend | Verified build/import smoke test |
| Raspberry Pi OS / Docker / Chromium install | Verified on Pi at 192.168.1.123 |
| Backend container and API health | Verified on Raspberry Pi |
| Wayland/labwc Chromium kiosk service | Verified running on Raspberry Pi |
| Camera connection | Not verified: no `/dev/video0` webcam was present |
| OpenCV visitor tracking | Not yet tested with physical webcam |
| SQLite schema and score submission | Verified development when tests pass locally |
| Portrait frontend | Development browser verification |
| GPIO/PIR/DHT22/buttons | Removed from the project |
| Boot recovery | Not yet tested |
| 24-hour stability | Not yet tested |
