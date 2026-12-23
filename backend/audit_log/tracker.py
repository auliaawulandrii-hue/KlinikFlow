from collections import namedtuple, Counter, defaultdict
from abc import ABC, abstractmethod


# Immutable Data Structure
LogEntry = namedtuple(
    "LogEntry",
    ["ip_address", "endpoint", "status_code"]
)


# Abstract Interface
class ILogTracker(ABC):

    @abstractmethod
    def record_log(self, entry: LogEntry):
        pass

    @abstractmethod
    def get_frequency_by_status(self):
        pass


# Implementasi Audit Log
class MemoryLogTracker(ILogTracker):

    def __init__(self):
        self.status_frequency = Counter({
            200: 0,
            404: 0,
            500: 0
        })

        self.endpoints_by_status = defaultdict(list)
        self.unique_ips = set()
        self.history = []

    def record_log(self, entry: LogEntry):
        self.status_frequency[entry.status_code] += 1

        self.endpoints_by_status[
            entry.status_code
        ].append(entry.endpoint)

        self.unique_ips.add(entry.ip_address)

        self.history.append(entry)

    def get_frequency_by_status(self):
        return dict(self.status_frequency)

    def get_summary(self):
        return {
            "total_requests": len(self.history),
            "status_frequency": dict(
                self.status_frequency
            ),
            "endpoints_by_status": dict(
                self.endpoints_by_status
            ),
            "unique_ip_count": len(self.unique_ips),
            "history": [
                entry._asdict()
                for entry in self.history
            ]
        }
