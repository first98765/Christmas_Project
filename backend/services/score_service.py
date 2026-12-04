import secrets
import time
from datetime import datetime
from backend.database.db import Database
from backend.database.leaderboard import Leaderboard


class ScoreService:
    def __init__(self, database: Database, game_duration=30):
        self.database = database
        self.leaderboard = Leaderboard(database)
        self.game_duration = game_duration
        self.sessions = {}

    def start_session(self):
        key = secrets.token_urlsafe(24)
        self.sessions[key] = {"started": time.monotonic(), "expires": time.monotonic() + self.game_duration + 15}
        return {"session_key": key, "duration": self.game_duration}

    def submit(self, session_key, player_name, score, missed_gifts):
        session = self.sessions.pop(session_key, None)
        if not session:
            return None, "Invalid or duplicate game session"
        if time.monotonic() < session["started"] + max(3, self.game_duration - 5):
            return None, "Game finished too early"
        if time.monotonic() > session["expires"]:
            return None, "Game session expired"
        if not isinstance(player_name, str):
            return None, "Invalid player name"
        player_name = player_name.strip().upper()
        if not 1 <= len(player_name) <= 12 or not player_name.replace(" ", "").isalnum():
            return None, "Invalid player name"
        if not isinstance(score, int) or isinstance(score, bool) or score < 0 or score > 5000:
            return None, "Invalid score"
        if not isinstance(missed_gifts, int) or isinstance(missed_gifts, bool) or missed_gifts < 0:
            return None, "Invalid missed gift count"
        try:
            with self.database.lock, self.database.connect() as connection:
                player = connection.execute(
                    "SELECT id FROM players WHERE player_name = ?", (player_name,)
                ).fetchone()
                if player:
                    player_id = player["id"]
                else:
                    cursor = connection.execute(
                        "INSERT INTO players(player_name) VALUES (?)", (player_name,)
                    )
                    player_id = cursor.lastrowid
                cursor = connection.execute(
                    """
                    INSERT INTO scores(player_id, score, duration, missed_gifts, submission_key)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (player_id, score, self.game_duration, missed_gifts, session_key),
                )
                score_id = cursor.lastrowid
                created = connection.execute(
                    "SELECT created_at FROM scores WHERE id=?", (score_id,)
                ).fetchone()["created_at"]
            rank = self.leaderboard.rank(score, created)
            return {"player_name": player_name, "score": score, "rank": rank, "created_at": created}, None
        except Exception as exc:
            return None, f"Database error: {exc}"
