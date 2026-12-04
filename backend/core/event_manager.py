import queue
import threading


class EventManager:
    def __init__(self):
        self.listeners = set()
        self.lock = threading.Lock()

    def subscribe(self):
        listener = queue.Queue(maxsize=200)
        with self.lock:
            self.listeners.add(listener)
        return listener

    def unsubscribe(self, listener):
        with self.lock:
            self.listeners.discard(listener)

    def publish(self, event_type, data=None):
        payload = {"type": event_type, "data": data or {}}
        with self.lock:
            listeners = list(self.listeners)
        for listener in listeners:
            try:
                listener.put_nowait(payload)
            except queue.Full:
                try:
                    listener.get_nowait()
                    listener.put_nowait(payload)
                except queue.Empty:
                    pass
