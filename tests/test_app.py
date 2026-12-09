import unittest
import time

from unittest.mock import Mock, patch

from backend.app import _handle_camera_event, app, camera, events, scores, state
from backend.core.event_manager import EventManager
from backend.core.state_manager import StateManager


class ChristmasStationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        app.config["TESTING"] = True
        cls.client = app.test_client()

    def test_health(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["status"], "ok")
        self.assertIn("camera", response.json)

    def test_index_is_served(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Christmas Station", response.data)

    def test_mock_visitor_endpoint(self):
        response = self.client.post("/api/mock/visitor")
        self.assertEqual(response.status_code, 200)

    def test_mock_body_position_validation(self):
        response = self.client.post("/api/mock/body-position", json={"x": 0.5})
        self.assertEqual(response.status_code, 200)
        response = self.client.post("/api/mock/body-position", json={"x": 1.5})
        self.assertEqual(response.status_code, 400)

    def test_browser_camera_endpoints_are_disabled_outside_browser_mode(self):
        self.assertEqual(
            self.client.post("/api/camera/status", json={"status": "ready"}).status_code,
            403,
        )
        self.assertEqual(
            self.client.get("/api/camera/preview.jpg").status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/camera/event",
                json={"type": "motion_detected", "x": 0.5},
            ).status_code,
            403,
        )

    def test_browser_camera_reports_status_and_validates_events(self):
        with (
            patch.dict(app.config, {"MODE": "browser"}),
            patch.object(camera, "mode", "browser"),
            patch.object(camera, "_status", "permission_required"),
        ):
            status = self.client.post(
                "/api/camera/status", json={"status": "ready"}
            )
            self.assertEqual(status.status_code, 200)
            self.assertEqual(status.json["camera"], "ready")
            for invalid_status in ([], "invalid"):
                with self.subTest(status=invalid_status):
                    response = self.client.post(
                        "/api/camera/status",
                        json={"status": invalid_status},
                    )
                    self.assertEqual(response.status_code, 400)

            listener = events.subscribe()
            try:
                response = self.client.post(
                    "/api/camera/event",
                    json={"type": "body_position", "x": 0.5},
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(listener.get(timeout=1)["type"], "body_position")
                response = self.client.post(
                    "/api/camera/event",
                    json={"type": "hand_raised", "raised": True},
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(listener.get(timeout=1)["data"], {"raised": True})
            finally:
                events.unsubscribe(listener)

            for invalid in (
                {"type": "unknown", "x": 0.5},
                {"type": "motion_detected", "x": float("nan")},
                {"type": "body_position", "x": True},
                {"type": "hand_raised", "raised": "yes"},
                [],
            ):
                with self.subTest(payload=invalid):
                    response = self.client.post("/api/camera/event", json=invalid)
                    self.assertEqual(response.status_code, 400)

    def test_only_motion_events_refresh_camera_inactivity(self):
        state = Mock()
        state.state = "MENU"
        _handle_camera_event(state, "body_position")
        state.user_activity.assert_not_called()

        _handle_camera_event(state, "motion_detected")
        state.user_activity.assert_called_once_with()

    def test_stationary_body_position_does_not_prevent_standby_timeout(self):
        state = StateManager(EventManager(), inactivity_timeout=1)
        state.state = "MENU"
        state.last_activity = time.monotonic() - 2
        _handle_camera_event(state, "body_position")
        self.assertTrue(state.check_timeout())
        self.assertEqual(state.state, "STANDBY")

    def test_motion_event_does_not_change_navigation_state(self):
        state = Mock()
        state.state = "STANDBY"
        _handle_camera_event(state, "motion_detected")
        state.transition.assert_not_called()
        state.user_activity.assert_called_once_with()

    def test_standby_can_transition_directly_to_menu(self):
        state = StateManager(EventManager())
        self.assertNotIn("GREETING", state.STATES)
        self.assertFalse(state.transition("GREETING", "legacy_greeting"))
        self.assertTrue(state.transition("MENU", "start_button"))
        self.assertEqual(state.state, "MENU")

    def test_game_can_start_directly_from_standby(self):
        with patch.object(state, "state", "STANDBY"):
            response = self.client.post("/api/game/start")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(state.state, "PLAYING")
            self.assertTrue(response.json["session_key"])
            scores.sessions.pop(response.json["session_key"], None)

    def test_score_session_and_duplicate_prevention(self):
        self.client.post("/api/state/transition", json={"to": "MENU"})
        start = self.client.post("/api/game/start")
        if start.status_code == 409:
            self.client.post("/api/state/transition", json={"to": "MENU"})
            start = self.client.post("/api/game/start")
        self.assertEqual(start.status_code, 200)
        key = start.json["session_key"]
        scores.sessions[key]["started"] = time.monotonic() - 26
        finish = self.client.post("/api/game/finish", json={
            "session_key": key,
            "player_name": "TESTPLAYER",
            "score": 120,
            "missed_gifts": 3,
        })
        self.assertEqual(finish.status_code, 200)
        duplicate = self.client.post("/api/game/finish", json={
            "session_key": key,
            "player_name": "TESTPLAYER",
            "score": 120,
            "missed_gifts": 3,
        })
        self.assertEqual(duplicate.status_code, 400)

    def test_leaderboard_shape(self):
        response = self.client.get("/api/leaderboard")
        self.assertEqual(response.status_code, 200)
        self.assertIn("scores", response.json)
        self.assertLessEqual(len(response.json["scores"]), 10)


if __name__ == "__main__":
    unittest.main()
