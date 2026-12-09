import threading
import time
from backend.core.event_manager import EventManager


class StateManager:
    STATES = {"STANDBY", "MENU", "PLAYER_INPUT", "PLAYING", "RESULT", "LEADERBOARD"}
    TRANSITIONS = {
        "STANDBY": {"MENU", "PLAYING"},
        "MENU": {"PLAYER_INPUT", "PLAYING", "LEADERBOARD", "STANDBY"},
        "PLAYER_INPUT": {"PLAYING", "MENU", "STANDBY"},
        "PLAYING": {"RESULT", "STANDBY"},
        "RESULT": {"PLAYING", "LEADERBOARD", "MENU", "STANDBY"},
        "LEADERBOARD": {"MENU", "STANDBY"},
    }

    def __init__(self, events: EventManager, inactivity_timeout=15):
        self.events = events
        self.inactivity_timeout = inactivity_timeout
        self.state = "STANDBY"
        self.last_activity = time.monotonic()
        self._lock = threading.Lock()

    def snapshot(self):
        with self._lock:
            return {"state": self.state, "last_activity": self.last_activity}

    def transition(self, destination, reason=""):
        if destination not in self.STATES:
            return False
        with self._lock:
            if destination == self.state:
                self.last_activity = time.monotonic()
                return True
            if destination not in self.TRANSITIONS.get(self.state, set()):
                return False
            previous = self.state
            self.state = destination
            self.last_activity = time.monotonic()
        self.events.publish("state_changed", {"from": previous, "to": destination, "reason": reason})
        return True

    def user_activity(self):
        with self._lock:
            self.last_activity = time.monotonic()

    def expired(self):
        with self._lock:
            elapsed = time.monotonic() - self.last_activity
        return elapsed >= self.inactivity_timeout

    def check_timeout(self):
        if self.state != "PLAYING" and self.expired():
            return self.transition("STANDBY", "inactivity")
        return False
