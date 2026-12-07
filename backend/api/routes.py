import queue
import shutil
from flask import Blueprint, jsonify, request, Response
from backend.database.db import Database
from backend.database.leaderboard import Leaderboard
from backend.services.score_service import ScoreService
from backend.core.state_manager import StateManager
from backend.core.event_manager import EventManager

api = Blueprint("api", __name__)


def configure_api(app, database: Database, events: EventManager, state: StateManager, scores: ScoreService, camera):
    leaderboard = Leaderboard(database)

    @app.get("/api/health")
    def health():
        return jsonify({
            "status": "ok",
            "state": state.snapshot(),
            "mode": app.config["MODE"],
            "camera": camera.status,
        })

    @app.get("/api/state")
    def get_state():
        return jsonify(state.snapshot())

    @app.get("/api/camera/preview")
    def camera_preview():
        if app.config["MODE"] != "camera":
            return jsonify({"status": "error", "message": "Camera preview disabled"}), 403

        def generate():
            boundary = "christmascamera"
            import time
            last_preview = None
            while True:
                jpeg = camera.preview_jpeg()
                if jpeg is None:
                    time.sleep(0.1)
                    continue
                if jpeg == last_preview:
                    time.sleep(0.1)
                    continue
                last_preview = jpeg
                yield (
                    f"--{boundary}\r\n"
                    "Content-Type: image/jpeg\r\n"
                    f"Content-Length: {len(jpeg)}\r\n\r\n"
                ).encode("ascii") + jpeg + b"\r\n"

        return Response(
            generate(),
            mimetype="multipart/x-mixed-replace; boundary=christmascamera",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )

    @app.get("/api/camera/preview.jpg")
    def camera_preview_snapshot():
        if app.config["MODE"] != "camera":
            return jsonify({"status": "error", "message": "Camera preview disabled"}), 403
        jpeg = camera.preview_jpeg()
        if jpeg is None:
            return jsonify({"status": "error", "message": "No camera frame available"}), 503
        return Response(
            jpeg,
            mimetype="image/jpeg",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )

    @app.post("/api/state/activity")
    def activity():
        state.user_activity()
        return jsonify({"status": "ok"})

    @app.post("/api/state/transition")
    def transition():
        data = request.get_json(silent=True) or {}
        destination = str(data.get("to", "")).upper()
        if state.transition(destination, "api_request"):
            return jsonify({"status": "ok", "state": state.snapshot()})
        return jsonify({"status": "error", "message": "Invalid state transition"}), 409

    @app.post("/api/mock/visitor")
    def mock_visitor():
        if app.config["MODE"] != "mock":
            return jsonify({"status": "error", "message": "Mock endpoint disabled"}), 403
        events.publish("motion_detected", {"x": 0.5})
        return jsonify({"status": "ok"})

    @app.post("/api/mock/body-position")
    def mock_body_position():
        if app.config["MODE"] != "mock":
            return jsonify({"status": "error", "message": "Mock endpoint disabled"}), 403
        data = request.get_json(silent=True) or {}
        position = data.get("x")
        if (
            isinstance(position, bool)
            or not isinstance(position, (int, float))
            or not 0 <= position <= 1
        ):
            return jsonify({"status": "error", "message": "x must be between 0 and 1"}), 400
        events.publish("body_position", {"x": position})
        return jsonify({"status": "ok"})

    @app.post("/api/camera/status")
    def browser_camera_status():
        if app.config["MODE"] != "browser":
            return jsonify({"status": "error", "message": "Browser camera mode disabled"}), 403
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"status": "error", "message": "Expected a JSON object"}), 400
        camera_status = data.get("status")
        if not camera.set_browser_status(camera_status):
            return jsonify({"status": "error", "message": "Invalid camera status"}), 400
        return jsonify({"status": "ok", "camera": camera.status})

    @app.post("/api/camera/event")
    def browser_camera_event():
        if app.config["MODE"] != "browser":
            return jsonify({"status": "error", "message": "Browser camera mode disabled"}), 403
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"status": "error", "message": "Expected a JSON object"}), 400
        event_type = data.get("type")
        if event_type == "hand_raised":
            raised = data.get("raised")
            if not isinstance(raised, bool):
                return jsonify({"status": "error", "message": "raised must be a boolean"}), 400
            events.publish("hand_raised", {"raised": raised})
            return jsonify({"status": "ok"})

        position = data.get("x")
        if (
            not isinstance(event_type, str)
            or event_type not in {"motion_detected", "body_position"}
        ):
            return jsonify({"status": "error", "message": "Invalid camera event"}), 400
        if (
            isinstance(position, bool)
            or not isinstance(position, (int, float))
            or not 0 <= position <= 1
        ):
            return jsonify({"status": "error", "message": "x must be between 0 and 1"}), 400
        events.publish(event_type, {"x": position})
        return jsonify({"status": "ok"})

    @app.post("/api/game/start")
    def game_start():
        if state.state != "PLAYING":
            if not state.transition("PLAYING", "game_request"):
                return jsonify({"status": "error", "message": "Cannot start game"}), 409
        return jsonify({"status": "ok", **scores.start_session()})

    @app.post("/api/game/finish")
    def game_finish():
        data = request.get_json(silent=True) or {}
        result, error = scores.submit(
            str(data.get("session_key", "")),
            str(data.get("player_name", "PLAYER")),
            data.get("score"),
            data.get("missed_gifts"),
        )
        if error:
            return jsonify({"status": "error", "message": error}), 400
        state.transition("RESULT", "game_finished")
        events.publish("game_finished", result)
        return jsonify({"status": "ok", "result": result})

    @app.get("/api/leaderboard")
    def get_leaderboard():
        return jsonify({"status": "ok", "scores": leaderboard.top(10)})

    @app.post("/api/backup")
    def backup():
        from pathlib import Path
        destination = Path(app.config["DATABASE_PATH"]).with_name("christmas.db.backup")
        with database.lock:
            shutil.copy2(app.config["DATABASE_PATH"], destination)
        return jsonify({"status": "ok", "path": str(destination)})

    @app.get("/api/events")
    def events_stream():
        listener = events.subscribe()

        def generate():
            try:
                yield "retry: 3000\n\n"
                while True:
                    try:
                        payload = listener.get(timeout=15)
                        yield "event: " + payload["type"] + "\n"
                        import json
                        yield "data: " + json.dumps(payload["data"]) + "\n\n"
                    except queue.Empty:
                        yield ": keepalive\n\n"
            finally:
                events.unsubscribe(listener)

        return Response(generate(), mimetype="text/event-stream",
                        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
