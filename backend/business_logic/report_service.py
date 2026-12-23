from backend.business_logic.interfaces import (
    IReportGenerator
)

class ReportService:

    def __init__(
        self,
        generator: IReportGenerator
    ):
        self.generator = generator

    def generate_report(self, logs):
        return self.generator.generate(logs)