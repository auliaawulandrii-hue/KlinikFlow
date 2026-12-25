from backend.business_logic.ai_evaluator import MockAIEvaluator


def test_evaluator_all_fields_complete():
    result = MockAIEvaluator().evaluate({
        "diagnosis": "Keluhan dicatat oleh dokter",
        "treatment": "Tindakan dicatat oleh dokter",
        "notes": "Catatan tambahan"
    })

    assert result["score"] == 100
    assert result["status"] == "Lengkap"
    assert all(item["complete"] for item in result["checks"])


def test_evaluator_optional_notes():
    result = MockAIEvaluator().evaluate({
        "diagnosis": "Keluhan dicatat",
        "treatment": "Tindakan dicatat",
        "notes": None
    })

    assert result["score"] == 90
    assert result["status"] == "Lengkap"
    assert result["checks"][2]["complete"] is False


def test_evaluator_missing_required_fields():
    result = MockAIEvaluator().evaluate({
        "diagnosis": "",
        "treatment": "",
        "notes": None
    })

    assert result["score"] == 0
    assert result["status"] == "Perlu dilengkapi"
