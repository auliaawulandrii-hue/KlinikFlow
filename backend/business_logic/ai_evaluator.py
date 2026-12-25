from abc import ABC, abstractmethod


class IAIEvaluator(ABC):
    """Kontrak evaluator agar implementasi mock dapat diganti layanan AI."""

    @abstractmethod
    def evaluate(self, data: dict) -> dict:
        raise NotImplementedError


class MockAIEvaluator(IAIEvaluator):
    """
    Evaluator simulasi untuk memeriksa kelengkapan dokumentasi.
    Tidak menilai diagnosis, ketepatan terapi, atau memberi saran medis.
    """

    def evaluate(self, data: dict) -> dict:
        diagnosis = (data.get("diagnosis") or "").strip()
        treatment = (data.get("treatment") or "").strip()
        notes = (data.get("notes") or "").strip()

        checks = [
            {
                "field": "Diagnosis",
                "complete": len(diagnosis) >= 3,
                "weight": 50,
                "message": "Diagnosis sudah diisi." if len(diagnosis) >= 3
                else "Lengkapi kolom diagnosis."
            },
            {
                "field": "Tindakan/Pengobatan",
                "complete": len(treatment) >= 3,
                "weight": 40,
                "message": "Tindakan/pengobatan sudah diisi." if len(treatment) >= 3
                else "Lengkapi kolom tindakan/pengobatan."
            },
            {
                "field": "Catatan Tambahan",
                "complete": bool(notes),
                "weight": 10,
                "message": "Catatan tambahan tersedia." if notes
                else "Catatan tambahan belum diisi (opsional)."
            }
        ]

        score = sum(item["weight"] for item in checks if item["complete"])

        if score >= 90:
            status = "Lengkap"
        elif score >= 50:
            status = "Cukup"
        else:
            status = "Perlu dilengkapi"

        return {
            "score": score,
            "status": status,
            "checks": checks,
            "summary": (
                "Dokumentasi pemeriksaan sudah terisi dengan baik."
                if score >= 90 else
                "Masih ada bagian dokumentasi yang dapat dilengkapi."
            ),
            "disclaimer": (
                "Hasil ini hanya memeriksa kelengkapan isian administratif, "
                "bukan menilai kebenaran diagnosis atau keputusan medis."
            ),
            "evaluator": "MockAIEvaluator"
        }
