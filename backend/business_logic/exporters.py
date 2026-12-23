import csv
import io

from backend.business_logic.interfaces import (
    IDataExporter
)

class CSVExporter(IDataExporter):

    def export(self, data: dict) -> str:
        output = io.StringIO()
        writer = csv.writer(output)

        writer.writerow(["metric", "value"])

        for key, value in data.items():
            writer.writerow([key, value])

        return output.getvalue()