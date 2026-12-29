
"""
TraceBug — AI Code Bug Detective
Version 1.0.0
Designed and developed by Ritaja
"""

import os
import logging

from flask import (
    Flask,
    jsonify,
    render_template,
    request
)

from dotenv import load_dotenv

from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from werkzeug.middleware.proxy_fix import ProxyFix

from werkzeug.exceptions import (
    RequestEntityTooLarge
)

from ai_engine import (
    analyze_code,
    AnalysisEngineError,
    MODEL
)

from code_utils import LANGUAGES


# ==========================================
# APPLICATION CONFIGURATION
# ==========================================

load_dotenv()

logging.basicConfig(
    level=logging.INFO
)

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 1024 * 1024

app.json.ensure_ascii = False


# ==========================================
# PROXY CONFIGURATION
# ==========================================

if os.getenv("TRUST_PROXY") == "1":

    app.wsgi_app = ProxyFix(

        app.wsgi_app,

        x_for=1,

        x_proto=1

    )


# ==========================================
# RATE LIMITING
# ==========================================

limiter = Limiter(

    key_func=get_remote_address,

    app=app,

    default_limits=[],

    storage_uri=os.getenv(

        "RATELIMIT_STORAGE_URI",

        "memory://"

    )

)


# ==========================================
# VALIDATION CONSTANTS
# ==========================================

ALLOWED_FOCUS = {

    "bugs",

    "logic",

    "security",

    "performance"

}


ALLOWED_DEPTHS = {

    "quick",

    "standard",

    "deep"

}


# ==========================================
# RESPONSE UTILITIES
# ==========================================

def error_response(message, status=400):

    return jsonify({

        "success": False,

        "error": message

    }), status


# ==========================================
# INPUT VALIDATION
# ==========================================

def validate_text(

    data,

    key,

    limit,

    required=False,

    preserve_whitespace=False

):

    value = data.get(key, "")

    if not isinstance(value, str):

        raise ValueError(

            f"{key} must be a string."

        )

    if len(value) > limit:

        raise ValueError(

            f"{key} exceeds the maximum "
            f"length of {limit} characters."

        )

    if required and not value.strip():

        raise ValueError(

            f"{key} is required."

        )

    if "\x00" in value:

        raise ValueError(

            f"{key} contains invalid characters."

        )

    if preserve_whitespace:

        return value

    return value.strip()


def validate_analysis_request(data):

    if not isinstance(data, dict):

        raise ValueError(

            "A valid JSON object is required."

        )

    code = validate_text(

        data,

        "code",

        30000,

        required=True,

        preserve_whitespace=True

    )

    language = data.get(

        "language",

        "Auto"

    )

    if (

        not isinstance(language, str)

        or language not in LANGUAGES

    ):

        raise ValueError(

            "Unsupported programming language."

        )

    depth = data.get(

        "depth",

        "standard"

    )

    if (

        not isinstance(depth, str)

        or depth not in ALLOWED_DEPTHS

    ):

        raise ValueError(

            "Invalid analysis depth."

        )

    focus = data.get(

        "focus",

        ["bugs", "logic", "security", "performance"]

    )

    if not isinstance(focus, list):

        raise ValueError(

            "Analysis focus must be a list."

        )

    if not focus or len(focus) > 4:

        raise ValueError(

            "Select between one and four analysis categories."

        )

    if any(

        not isinstance(item, str)

        or item not in ALLOWED_FOCUS

        for item in focus

    ):

        raise ValueError(

            "Invalid analysis focus."

        )

    focus = list(dict.fromkeys(focus))

    error = validate_text(

        data,

        "error",

        5000

    )

    context = validate_text(

        data,

        "context",

        2000

    )

    return {

        "code": code,

        "language": language,

        "depth": depth,

        "focus": focus,

        "error": error,

        "context": context

    }


# ==========================================
# FRONTEND
# ==========================================

@app.get("/")
def index():

    return render_template(

        "index.html"

    )


# ==========================================
# HEALTH ENDPOINT
# ==========================================

@app.get("/api/health")
def health():

    api_key = os.getenv(

        "GROQ_API_KEY",

        ""

    ).strip()

    configured = bool(

        api_key

        and api_key not in {

            "your_actual_groq_api_key_here",

            "your_groq_api_key_here"

        }

    )

    return jsonify({

        "success": True,

        "application": "TraceBug",

        "version": "1.0.0",

        "status": "online",

        "ai_configured": configured,

        "model": MODEL

    })


# ==========================================
# CODE ANALYSIS API
# ==========================================

@app.post("/api/analyze")
@limiter.limit("5 per minute;20 per day")
@limiter.limit(
    "100 per day",
    key_func=lambda: "global"
)
def analyze():

    try:

        if not request.is_json:

            return error_response(

                "Content-Type must be application/json.",

                415

            )

        data = request.get_json(

            silent=True

        )

        validated_data = validate_analysis_request(

            data

        )

        result = analyze_code(

            validated_data

        )

        return jsonify({

            "success": True,

            "data": result

        })

    except ValueError as error:

        return error_response(

            str(error),

            400

        )

    except AnalysisEngineError as error:

        return error_response(

            str(error),

            error.status

        )

    except Exception as error:

        app.logger.error(

            "Unexpected analysis error: %s",

            type(error).__name__

        )

        return error_response(

            "Unable to complete the analysis.",

            500

        )


# ==========================================
# ERROR HANDLERS
# ==========================================

@app.errorhandler(429)
def rate_limit_exceeded(error):

    return error_response(

        "Analysis limit reached. "
        "Please try again later.",

        429

    )


@app.errorhandler(RequestEntityTooLarge)
def request_too_large(error):

    return error_response(

        "The submitted request is too large.",

        413

    )


# ==========================================
# SECURITY HEADERS
# ==========================================

@app.after_request
def add_security_headers(response):

    response.headers["X-Content-Type-Options"] = (

        "nosniff"

    )

    response.headers["X-Frame-Options"] = (

        "DENY"

    )

    response.headers["Referrer-Policy"] = (

        "strict-origin-when-cross-origin"

    )

    response.headers["Content-Security-Policy"] = (

        "default-src 'self'; "
        "script-src 'self'; "
        "style-src 'self'; "
        "img-src 'self' data:; "
        "connect-src 'self'; "
        "object-src 'none'; "
        "base-uri 'self'; "
        "frame-ancestors 'none'; "
        "form-action 'self'"

    )

    if request.path.startswith("/api/"):

        response.headers["Cache-Control"] = (

            "no-store"

        )

    return response


# ==========================================
# LOCAL DEVELOPMENT SERVER
# ==========================================

if __name__ == "__main__":

    app.run(

        host="127.0.0.1",

        port=int(

            os.getenv("PORT", "8004")

        ),

        debug=False

    )
