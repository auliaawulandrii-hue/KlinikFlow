from abc import ABC, abstractmethod

class IReportGenerator(ABC):

    @abstractmethod
    def generate(self, logs) -> dict:
        pass


class IDataExporter(ABC):

    @abstractmethod
    def export(self, data: dict) -> str:
        pass