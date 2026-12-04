# USB Camera Setup

## Hardware

- Connect a USB UVC webcam directly to a Raspberry Pi USB port.
- Camera video is expected at `/dev/video0` by default.
- Find the actual device with `v4l2-ctl --list-devices`.
- Set `CAMERA_DEVICE=/dev/videoN` in `.env` if needed, then restart
  `christmas-backend.service`.

The Docker camera overlay maps only the configured video device. It does not
grant privileged access to the Pi or expose unrelated GPIO devices.

## Mac Browser Test

For a local test using the Mac's built-in camera, set `MODE=browser` in `.env`
and run `docker compose up -d --build`. Open `http://127.0.0.1:5000`, click
**Enable Mac Camera**, and grant permission in the browser. The browser performs
motion analysis locally and sends only normalized position, motion, and
raised/lowered events; video frames are not sent to the backend. Local face and
hand detectors draw boxes in the preview; an animated left/center/right marker
shows face position.
Click **Stop Mac Camera** to release the camera.

## Interaction

- A newly detected face or significant horizontal face movement shows Santa's
  temporary greeting popup over the running standby screen.
- Raise a hand to open the main menu immediately, even while the popup is
  visible; the A/Enter control remains an alternative. Other directional
  controls dismiss the popup without changing screens.
- The popup automatically closes after 6.5 seconds and uses a 20-second
  cooldown to avoid repeating during continuous motion.
- No significant face movement for 15 seconds returns to standby.
- In the menu/results, move to the left, center, or right third of the camera
  view to preselect.
- On the standby screen, illustrated animals follow detected horizontal face
  movement and wander gently when no position data is available.
- Raise one hand above your head and hold for 5 seconds to confirm.
- In Catch Santa's Gift, horizontal body position moves the basket.
- The camera image is mirrored so left/right movement feels natural.

Face and palm positions are detected with local computer-vision models rather
than background subtraction, so changes in ambient light should have less
effect. The camera also applies local contrast enhancement. Detection still
needs a visible face and hand; very dark scenes, backlighting, occlusion, or a
small face far from the camera can reduce accuracy. Raise the hand above the
detected face and keep it visible.

See [Local Face and Hand Detection](./OBJECT_DETECTION.md) for model and
license details.

## Privacy

- Frames are processed on the Pi or locally in the Mac test browser.
- Frames are not recorded, written to disk, sent over the network, or included
  in SSE messages.
- Events send normalized face position, hand-raised state, and camera status;
  no image data is included.

## Verification

```bash
v4l2-ctl --list-devices
./scripts/test_camera.py
curl http://127.0.0.1:5000/api/health
```

Health reports `camera: "ready"` when the capture device opens and supplies
frames. A missing camera is shown as unavailable; connect the webcam and restart
the backend to add its device node to the container.
