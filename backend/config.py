import os


class Config:
    MODE = os.getenv("MODE", "mock").strip().lower()
    PORT = int(os.getenv("PORT", "5000"))
    DATABASE_PATH = os.getenv("DATABASE_PATH", "/app/data/christmas.db")
    INACTIVITY_TIMEOUT = float(os.getenv("INACTIVITY_TIMEOUT", "15"))
    CAMERA_DEVICE = os.getenv("CAMERA_DEVICE", "/dev/video0")
    CAMERA_FPS = float(os.getenv("CAMERA_FPS", "5"))
    GIFT_GAME_DURATION = int(os.getenv("GIFT_GAME_DURATION", "30"))
