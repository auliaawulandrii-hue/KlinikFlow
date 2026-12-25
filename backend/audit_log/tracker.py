from collections import namedtuple, Counter, defaultdict
from abc import ABC, abstractmethod
from threading import RLock

# Exactly three immutable fields required in Materi 1.
LogEntry = namedtuple("LogEntry", ["ip_address", "endpoint", "status_code"])


class ILogTracker(ABC):
    @abstractmethod
    def record_log(self, entry: LogEntry):
        pass

    @abstractmethod
    def get_frequency_by_status(self):
        pass


class MemoryLogTracker(ILogTracker):
    def __init__(self):
        self.status_frequency = Counter({200: 0, 404: 0, 500: 0})
        self.endpoints_by_status = defaultdict(list)
        self.unique_ips = set()
        self.history = []
        self._lock = RLock()

    def record_log(self, entry: LogEntry):
        with self._lock:
            self.status_frequency[entry.status_code] += 1
            self.endpoints_by_status[entry.status_code].append(entry.endpoint)
            self.unique_ips.add(entry.ip_address)
            self.history.append(entry)

    def get_frequency_by_status(self):
        with self._lock:
            return dict(self.status_frequency)

    def get_summary(self):
        with self._lock:
            return {
                "total_requests": len(self.history),
                "status_frequency": dict(self.status_frequency),
                "endpoints_by_status": {k: list(v) for k, v in self.endpoints_by_status.items()},
                "unique_ip_count": len(self.unique_ips),
                "history": [entry._asdict() for entry in self.history],
            }