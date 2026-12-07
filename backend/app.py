import logging
import os
import queue
import threading
import time

from flask import Flask, send_from_directory

from backend.config import Config
from backend.core.event_manager import EventManager
from backend.core.state_manager import StateManager
from backend.database.db import Database
from backend.hardware.camera import MotionCamera
from backend.services.score_service import ScoreService


logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)

app = Flask(__name__, static_folder="../frontend", static_url_path="")
app.config.update(
    MODE=Config.MODE,
    DATABASE_PATH=Config.DATABASE_PATH,
)

events = EventManager()
database = Database(Config.DATABASE_PATH)
state = StateManager(events, Config.INACTIVITY_TIMEOUT)
scores = ScoreService(database, Config.GIFT_GAME_DURATION)
camera = MotionCamera(
    events,
    Config.MODE,
    Config.CAMERA_DEVICE,
    Config.CAMERA_FPS,
    hand_detection_enabled=lambda: state.state != "PLAYING",
)
camera.start()


def _wire_camera_events():
    listener = events.subscribe()
    while True:
        try:
            payload = listener.get(timeout=1)
            _handle_camera_event(state, payload["type"])
        except queue.Empty:
            continue
        except Exception:
            logging.exception("Camera event handling failed")


def _handle_camera_event(state_manager, event_type):
    if event_type != "motion_detected":
        return
    state_manager.user_activity()


threading.Thread(target=_wire_camera_events, daemon=True).start()


def _timeout_loop():
    while True:
        state.check_timeout()
        time.sleep(1)


threading.Thread(target=_timeout_loop, daemon=True).start()

from backend.api.routes import configure_api
configure_api(app, database, events, state, scores, camera)


@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")
