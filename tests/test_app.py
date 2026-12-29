
"""
TraceBug — Automated Backend Tests
Developed by Ritaja
"""

import pytest

from app import app, limiter
from ai_engine import AnalysisEngineError
from code_utils import (
    detect_language,
    normalize_analysis,
    get_code_statistics
)


@pytest.fixture
def client():

    app.config.update(TESTING=True)

    previous = limiter.enabled

    limiter.enabled = False

    with app.test_client() as test_client:

        yield test_client

    limiter.enabled = previous


@pytest.fixture
def sample_payload():

    return {
        "code": "def divide(a, b):\n    return a / b",
        "language": "Python",
        "depth": "standard",
        "focus": ["bugs", "logic"],
        "error": "",
        "context": ""
    }


# ==========================================
# APPLICATION TESTS
# ==========================================

def test_homepage(client):

    response = client.get("/")

    assert response.status_code == 200

    assert b"TraceBug" in response.data


def test_health_endpoint(client):

    response = client.get("/api/health")

    data = response.get_json()

    assert response.status_code == 200

    assert data["success"] is True

    assert data["application"] == "TraceBug"

    assert data["status"] == "online"


def test_security_headers(client):

    response = client.get("/")

    assert response.headers[
        "X-Content-Type-Options"
    ] == "nosniff"

    assert response.headers[
        "X-Frame-Options"
    ] == "DENY"

    assert "Content-Security-Policy" in response.headers


def test_api_cache_control(client):

    response = client.get("/api/health")

    assert response.headers[
        "Cache-Control"
    ] == "no-store"


# ==========================================
# INPUT VALIDATION TESTS
# ==========================================

def test_empty_code(client):

    response = client.post(
        "/api/analyze",
        json={"code": ""}
    )

    assert response.status_code == 400

    assert response.get_json()["success"] is False


def test_whitespace_code(client):

    response = client.post(
        "/api/analyze",
        json={"code": "   \n  "}
    )

    assert response.status_code == 400


def test_invalid_code_type(client):

    response = client.post(
        "/api/analyze",
        json={"code": 123}
    )

    assert response.status_code == 400


def test_oversized_code(client):

    response = client.post(
        "/api/analyze",
        json={"code": "x" * 30001}
    )

    assert response.status_code == 400


def test_invalid_language(client):

    response = client.post(
        "/api/analyze",
        json={
            "code": "print(123)",
            "language": "InvalidLanguage"
        }
    )

    assert response.status_code == 400


def test_invalid_depth(client):

    response = client.post(
        "/api/analyze",
        json={
            "code": "print(123)",
            "depth": "invalid"
        }
    )

    assert response.status_code == 400


def test_invalid_focus(client):

    response = client.post(
        "/api/analyze",
        json={
            "code": "print(123)",
            "focus": ["invalid"]
        }
    )

    assert response.status_code == 400


def test_empty_focus(client):

    response = client.post(
        "/api/analyze",
        json={
            "code": "print(123)",
            "focus": []
        }
    )

    assert response.status_code == 400


def test_invalid_content_type(client):

    response = client.post(
        "/api/analyze",
        data="print(123)",
        content_type="text/plain"
    )

    assert response.status_code == 415


def test_invalid_json(client):

    response = client.post(
        "/api/analyze",
        data="{invalid json",
        content_type="application/json"
    )

    assert response.status_code == 400


def test_null_character(client):

    response = client.post(
        "/api/analyze",
        json={"code": "print(123)\x00"}
    )

    assert response.status_code == 400


# ==========================================
# MOCKED AI ENGINE TESTS
# ==========================================

def test_successful_analysis(
    client,
    sample_payload,
    monkeypatch
):

    mock_result = {
        "language": "Python",
        "summary": "Potential division by zero.",
        "quality_score": 75,
        "issues": [
            {
                "title": "Division by zero",
                "severity": "high",
                "category": "Runtime error",
                "line": 2,
                "description": "The divisor may be zero.",
                "suggestion": "Validate the divisor."
            }
        ],
        "issue_count": 1,
        "fix_count": 1,
        "severity_counts": {
            "critical": 0,
            "high": 1,
            "medium": 0,
            "low": 0
        },
        "complexity": {
            "time": "O(1)",
            "space": "O(1)",
            "explanation": "Constant number of operations."
        },
        "recommendations": [
            "Add input validation."
        ],
        "corrected_code": (
            "def divide(a, b):\n"
            "    if b == 0:\n"
            "        raise ValueError('Invalid divisor')\n"
            "    return a / b"
        )
    }

    monkeypatch.setattr(
        "app.analyze_code",
        lambda data: mock_result
    )

    response = client.post(
        "/api/analyze",
        json=sample_payload
    )

    data = response.get_json()

    assert response.status_code == 200

    assert data["success"] is True

    assert data["data"]["issue_count"] == 1

    assert data["data"]["quality_score"] == 75


def test_ai_provider_failure(
    client,
    sample_payload,
    monkeypatch
):

    def mock_failure(data):

        raise AnalysisEngineError(
            "AI provider unavailable.",
            503
        )

    monkeypatch.setattr(
        "app.analyze_code",
        mock_failure
    )

    response = client.post(
        "/api/analyze",
        json=sample_payload
    )

    assert response.status_code == 503

    assert response.get_json()["success"] is False


def test_ai_rate_limit(
    client,
    sample_payload,
    monkeypatch
):

    def mock_rate_limit(data):

        raise AnalysisEngineError(
            "Usage limit reached.",
            429
        )

    monkeypatch.setattr(
        "app.analyze_code",
        mock_rate_limit
    )

    response = client.post(
        "/api/analyze",
        json=sample_payload
    )

    assert response.status_code == 429


# ==========================================
# CODE UTILITY TESTS
# ==========================================

def test_python_detection():

    code = "def hello():\n    print('Hello')"

    assert detect_language(code) == "Python"


def test_javascript_detection():

    code = "function hello() { console.log('Hello'); }"

    assert detect_language(code) == "JavaScript"


def test_code_statistics():

    code = "print(1)\n\nprint(2)"

    result = get_code_statistics(code)

    assert result["lines"] == 3

    assert result["non_empty_lines"] == 2

    assert result["characters"] == len(code)


def test_normalize_analysis():

    result = normalize_analysis(
        {
            "language": "Python",
            "summary": "Potential runtime issue.",
            "quality_score": 150,
            "issues": [
                {
                    "title": "Test issue",
                    "severity": "high",
                    "line": 999,
                    "description": "Example diagnostic.",
                    "suggestion": "Review the code."
                }
            ]
        },
        "print(123)",
        "Python"
    )

    assert result["quality_score"] == 100

    assert result["issue_count"] == 1

    assert result["issues"][0]["line"] is None

    assert result["severity_counts"]["high"] == 1


def test_invalid_ai_response():

    with pytest.raises(ValueError):

        normalize_analysis(
            {},
            "print(123)",
            "Python"
        )
