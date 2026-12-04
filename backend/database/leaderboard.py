from backend.database.db import Database


class Leaderboard:
    def __init__(self, database: Database):
        self.database = database

    def top(self, limit=10):
        with self.database.lock, self.database.connect() as connection:
            rows = connection.execute(
                """
                SELECT p.player_name, s.score, s.created_at
                FROM scores s
                JOIN players p ON p.id = s.player_id
                ORDER BY s.score DESC, s.created_at ASC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
            return [dict(row) for row in rows]

    def rank(self, score, created_at):
        with self.database.lock, self.database.connect() as connection:
            row = connection.execute(
                """
                SELECT COUNT(*) + 1 AS rank
                FROM scores
                WHERE score > ?
                   OR (score = ? AND created_at < ?)
                """,
                (score, score, created_at),
            ).fetchone()
            return row["rank"]
