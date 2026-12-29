
"""
TraceBug — Code Utilities
Developed by Ritaja
"""

import re


LANGUAGES = {

    "Auto",
    "Python",
    "JavaScript",
    "TypeScript",
    "Java",
    "C",
    "C++",
    "C#",
    "Go",
    "Rust",
    "PHP",
    "Ruby",
    "HTML",
    "CSS",
    "SQL",
    "Kotlin",
    "Swift",
    "Other"

}


LANGUAGE_EXTENSIONS = {

    "Python": "py",
    "JavaScript": "js",
    "TypeScript": "ts",
    "Java": "java",
    "C": "c",
    "C++": "cpp",
    "C#": "cs",
    "Go": "go",
    "Rust": "rs",
    "PHP": "php",
    "Ruby": "rb",
    "HTML": "html",
    "CSS": "css",
    "SQL": "sql",
    "Kotlin": "kt",
    "Swift": "swift",
    "Other": "txt"

}


SEVERITIES = {

    "critical",
    "high",
    "medium",
    "low"

}


SEVERITY_ORDER = {

    "critical": 0,
    "high": 1,
    "medium": 2,
    "low": 3

}


def detect_language(code):

    patterns = [

        ("PHP", r"<\?php"),

        ("HTML", r"<!DOCTYPE html|<html[\s>]"),

        ("C++", r"#include\s*<iostream>|std::"),

        ("C", r"#include\s*<stdio\.h>"),

        ("Java", r"public\s+class\s+\w+|public\s+static\s+void\s+main"),

        ("C#", r"using\s+System\s*;|namespace\s+\w+\s*\{"),

        ("Go", r"package\s+main|func\s+main\s*\("),

        ("Rust", r"fn\s+main\s*\(|println!\s*\("),

        ("Kotlin", r"fun\s+main\s*\("),

        ("Swift", r"import\s+Foundation|import\s+SwiftUI"),

        ("TypeScript", r"\binterface\s+\w+\s*\{|:\s*(string|number|boolean)\b"),

        ("Python", r"^\s*def\s+\w+\s*\(|^\s*from\s+\w+\s+import"),

        ("JavaScript", r"\bfunction\s+\w+\s*\(|console\.log\s*\(|\bconst\s+\w+\s*="),

        ("Ruby", r"^\s*require\s+['\"]|^\s*puts\s+"),

        ("SQL", r"\bSELECT\b[\s\S]+\bFROM\b|\bCREATE\s+TABLE\b"),

        ("CSS", r"[.#][\w-]+\s*\{[\s\S]*?:[\s\S]*?\}")

    ]

    for language, pattern in patterns:

        if re.search(
            pattern,
            code,
            re.MULTILINE | re.IGNORECASE
        ):

            return language

    return "Other"


def get_code_statistics(code):

    lines = code.splitlines()

    return {

        "lines": len(lines) or 1,

        "characters": len(code),

        "non_empty_lines": sum(
            1 for line in lines if line.strip()
        )

    }


def clean_string(value, limit=5000):

    if not isinstance(value, str):

        return ""

    return value.strip()[:limit]


def normalize_score(value):

    if isinstance(value, bool):

        return None

    try:

        score = int(value)

        return max(0, min(100, score))

    except (ValueError, TypeError, OverflowError):

        return None


def normalize_line(value, total_lines):

    if isinstance(value, bool):

        return None

    try:

        line = int(value)

        if 1 <= line <= total_lines:

            return line

    except (ValueError, TypeError, OverflowError):

        pass

    return None


def normalize_issue(issue, total_lines):

    if not isinstance(issue, dict):

        return None

    title = clean_string(
        issue.get("title"),
        200
    )

    description = clean_string(
        issue.get("description"),
        4000
    )

    if not title or not description:

        return None

    severity = clean_string(
        issue.get("severity"),
        30
    ).lower()

    if severity not in SEVERITIES:

        severity = "medium"

    return {

        "title": title,

        "severity": severity,

        "category": clean_string(
            issue.get("category"),
            100
        ) or "General",

        "line": normalize_line(
            issue.get("line"),
            total_lines
        ),

        "description": description,

        "suggestion": clean_string(
            issue.get("suggestion"),
            4000
        )

    }


def normalize_analysis(result, source_code, language):

    if not isinstance(result, dict):

        raise ValueError("Invalid analysis response.")

    summary = clean_string(
        result.get("summary"),
        6000
    )

    if not summary:

        raise ValueError("Analysis summary is missing.")

    statistics = get_code_statistics(source_code)

    detected_language = clean_string(
        result.get("language"),
        50
    )

    if language != "Auto":

        detected_language = language

    elif (
        detected_language not in LANGUAGES
        or detected_language == "Auto"
    ):

        detected_language = detect_language(source_code)

    raw_issues = result.get("issues", [])

    if not isinstance(raw_issues, list):

        raise ValueError("Invalid diagnostic issues.")

    issues = []

    for item in raw_issues[:30]:

        issue = normalize_issue(
            item,
            statistics["lines"]
        )

        if issue:

            issues.append(issue)

    if raw_issues and not issues:

        raise ValueError("No valid diagnostic issues returned.")

    issues.sort(

        key=lambda item: (

            SEVERITY_ORDER[item["severity"]],

            item["line"] or 999999

        )

    )

    severity_counts = {

        "critical": 0,
        "high": 0,
        "medium": 0,
        "low": 0

    }

    for issue in issues:

        severity_counts[issue["severity"]] += 1

    complexity = result.get("complexity", {})

    if not isinstance(complexity, dict):

        complexity = {}

    recommendations = result.get(
        "recommendations",
        []
    )

    if not isinstance(recommendations, list):

        recommendations = []

    recommendations = [

        clean_string(item, 2000)

        for item in recommendations[:20]

        if isinstance(item, str) and item.strip()

    ]

    corrected_code = result.get(
        "corrected_code",
        ""
    )

    if not isinstance(corrected_code, str):

        corrected_code = ""

    if len(corrected_code) > 60000:

        raise ValueError("Suggested code is too large.")

    return {

        "language": detected_language,

        "summary": summary,

        "quality_score": normalize_score(
            result.get("quality_score")
        ),

        "issues": issues,

        "issue_count": len(issues),

        "fix_count": sum(
            1 for issue in issues
            if issue["suggestion"]
        ),

        "severity_counts": severity_counts,

        "complexity": {

            "time": clean_string(
                complexity.get("time"),
                100
            ) or "Unknown",

            "space": clean_string(
                complexity.get("space"),
                100
            ) or "Unknown",

            "explanation": clean_string(
                complexity.get("explanation"),
                4000
            )

        },

        "recommendations": recommendations,

        "corrected_code": corrected_code,

        "statistics": statistics,

        "file_extension": LANGUAGE_EXTENSIONS.get(
            detected_language,
            "txt"
        )

    }
