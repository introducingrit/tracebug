
"""
TraceBug — AI Engine
Developed by Ritaja
"""

import os
import json
import logging

from dotenv import load_dotenv

from groq import (
    Groq,
    AuthenticationError,
    RateLimitError,
    APIConnectionError,
    APITimeoutError,
    APIStatusError
)

from prompts import (
    SYSTEM_PROMPT,
    build_analysis_prompt,
    get_depth_settings
)

from code_utils import normalize_analysis


load_dotenv()


MODEL = os.getenv(

    "GROQ_MODEL",

    "openai/gpt-oss-120b"

)


logger = logging.getLogger(__name__)


class AnalysisEngineError(Exception):

    def __init__(self, message, status=500):

        super().__init__(message)

        self.status = status


def get_client():

    api_key = os.getenv(
        "GROQ_API_KEY", ""
    ).strip()

    placeholders = {

        "your_actual_groq_api_key_here",

        "your_groq_api_key_here"

    }

    if not api_key or api_key in placeholders:

        raise AnalysisEngineError(

            "The AI engine is not configured.",

            503

        )

    return Groq(

        api_key=api_key,

        timeout=90.0,

        max_retries=0

    )


def parse_response(content):

    if not isinstance(content, str):

        raise AnalysisEngineError(

            "The AI returned an empty response.",

            502

        )

    content = content.strip()

    if content.startswith("```"):

        lines = content.splitlines()

        if lines and lines[0].startswith("```"):

            lines = lines[1:]

        if lines and lines[-1].strip() == "```":

            lines = lines[:-1]

        content = "\n".join(lines).strip()

    try:

        result = json.loads(content)

    except json.JSONDecodeError:

        raise AnalysisEngineError(

            "The AI returned an invalid report. "
            "Please try again.",

            502

        )

    if not isinstance(result, dict):

        raise AnalysisEngineError(

            "The AI returned an unexpected report.",

            502

        )

    return result


def analyze_code(data):

    client = get_client()

    settings = get_depth_settings(

        data.get("depth", "standard")

    )

    prompt = build_analysis_prompt(data)

    try:

        completion = client.chat.completions.create(

            model=MODEL,

            messages=[

                {
                    "role": "system",
                    "content": SYSTEM_PROMPT
                },

                {
                    "role": "user",
                    "content": prompt
                }

            ],

            temperature=0.3,

            max_completion_tokens=settings["tokens"],

            response_format={

                "type": "json_object"

            }

        )

        if not completion.choices:

            raise AnalysisEngineError(

                "No analysis was returned.",

                502

            )

        choice = completion.choices[0]

        if choice.finish_reason == "length":

            raise AnalysisEngineError(

                "The analysis exceeded the response limit. "
                "Try a smaller code snippet.",

                502

            )

        result = parse_response(

            choice.message.content

        )

        normalized = normalize_analysis(

            result,

            data["code"],

            data["language"]

        )

        normalized["model"] = MODEL

        normalized["depth"] = data["depth"]

        return normalized

    except AnalysisEngineError:

        raise

    except AuthenticationError:

        logger.warning("Groq authentication failed.")

        raise AnalysisEngineError(

            "AI authentication failed. "
            "Check the server configuration.",

            503

        )

    except RateLimitError:

        raise AnalysisEngineError(

            "The AI provider's usage limit has been reached. "
            "Please try again later.",

            429

        )

    except APITimeoutError:

        raise AnalysisEngineError(

            "The AI analysis timed out. "
            "Try a smaller code snippet.",

            504

        )

    except APIConnectionError:

        raise AnalysisEngineError(

            "Unable to connect to the AI provider.",

            503

        )

    except APIStatusError as error:

        logger.warning(

            "Groq API status error: %s",

            error.status_code

        )

        raise AnalysisEngineError(

            "The AI provider could not complete the analysis.",

            502

        )

    except ValueError:

        raise AnalysisEngineError(

            "The AI returned an incomplete diagnostic report.",

            502

        )

    except Exception as error:

        logger.error(

            "Unexpected AI engine error: %s",

            type(error).__name__

        )

        raise AnalysisEngineError(

            "An unexpected analysis error occurred.",

            500

        )
