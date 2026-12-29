
<div align="center">

<img src="static/assets/logo.svg" width="110" alt="TraceBug Logo">

# TraceBug.

### AI CODE INTELLIGENCE

**Find the flaw. Understand the fix.**

An intelligent AI-powered debugging workspace for
detecting bugs, understanding errors and improving
source code.

![Version](https://img.shields.io/badge/version-1.0.0-83A6CD?style=for-the-badge)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-101722?style=for-the-badge&logo=flask)
![License](https://img.shields.io/badge/License-MIT-65C9A3?style=for-the-badge)

Designed and developed by **Ritaja**

</div>

---

## Overview

TraceBug is a full-stack AI-powered code debugging
and analysis application built with Python, Flask,
Groq and vanilla JavaScript.

It helps developers identify potential bugs,
understand runtime errors, discover logical
problems, review security concerns and explore
possible performance improvements.

TraceBug analyzes source code as text without
executing it.

## Features

### Intelligent Code Analysis

- AI-powered bug detection
- Syntax and runtime error analysis
- Logical error identification
- Security vulnerability review
- Performance recommendations
- Error message and traceback analysis
- Automatic language detection
- Quick, standard and deep analysis modes

### Diagnostic Dashboard

- Estimated code quality score
- Critical, high, medium and low severity levels
- Detailed issue descriptions
- Suggested fixes
- Source line references
- Severity filtering
- Time and space complexity estimates

### Code Workspace

- Source code editor
- Dynamic line numbering
- Character and line counters
- File uploads
- Example code snippets
- Suggested corrected code
- Syntax-highlighted output
- Side-by-side code comparison
- Clipboard support
- Corrected source code downloads

### History and Reports

- Browser-based analysis history
- Save and reopen diagnostic reports
- Search and sort saved analyses
- Delete saved analyses
- Plain text report export
- Markdown report export
- PDF export through browser printing

### Security

- Server-side API credentials
- Input validation
- Request size limits
- API rate limiting
- Content Security Policy
- Safe DOM rendering
- No execution of submitted source code

## Supported Languages

Python, JavaScript, TypeScript, Java, C, C++,
C#, Go, Rust, PHP, Ruby, HTML, CSS, SQL,
Kotlin, Swift and other text-based languages.

Analysis quality may vary by language and
the available source context.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python, Flask |
| AI Provider | Groq |
| AI Model | GPT-OSS 120B |
| Rate Limiting | Flask-Limiter |
| Testing | Pytest |
| Production Server | Gunicorn |
| Local Storage | Browser localStorage |
| Deployment Target | Render |

## Design System

TraceBug features a midnight navy and steel-blue
interface designed for a focused debugging experience.

| Color | Hex |
|---|---|
| Midnight Navy | #101722 |
| Deep Slate | #1B2838 |
| Steel Shadow | #2B3D50 |
| Steel Blue | #83A6CD |
| Ice White | #E2EAF4 |
| Critical | #EF7777 |
| Warning | #E6B66D |
| Success | #65C9A3 |

## Project Structure

```text
tracebug/
|
|-- app.py
|-- ai_engine.py
|-- prompts.py
|-- code_utils.py
|-- requirements.txt
|-- render.yaml
|-- .env.example
|-- .gitignore
|-- README.md
|-- LICENSE
|-- THIRD_PARTY_NOTICES.md
|
|-- templates/
|   `-- index.html
|
|-- static/
|   |-- assets/
|   |   `-- logo.svg
|   |-- css/
|   |   `-- style.css
|   `-- js/
|       `-- script.js
|
`-- tests/
    `-- test_app.py
```

## Local Installation

### 1. Clone the repository

```bash
git clone https://github.com/introducingrit/tracebug.git
cd tracebug
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

Windows CMD:

```cmd
venv\Scripts\activate.bat
```

macOS or Linux:

```bash
source venv/bin/activate
```

### 3. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file using `.env.example`
as a reference.

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
PORT=8004
TRUST_PROXY=0
RATELIMIT_STORAGE_URI=memory://
```

Get an API key from:

https://console.groq.com/keys

Never commit your actual API key to GitHub.

### 5. Run the application

```bash
python app.py
```

Open:

http://127.0.0.1:8004

## How to Use

1. Paste source code or upload a supported file.
2. Select a programming language.
3. Add an error message or traceback if available.
4. Choose your analysis focus and depth.
5. Click Analyze source code.
6. Review the diagnostic report.
7. Inspect and independently test suggested fixes.
8. Save or export the analysis if required.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | / | Main application |
| GET | /api/health | Configuration status |
| POST | /api/analyze | Source code analysis |

### Example Request

```json
{
  "code": "print(10 / 0)",
  "language": "Python",
  "depth": "standard",
  "focus": ["bugs", "logic"],
  "error": "",
  "context": ""
}
```

## Rate Limits

The default application limits are:

- 5 analysis requests per minute per IP
- 20 analysis requests per day per IP
- 100 analysis requests per day globally

The default in-memory rate-limit storage is intended
for small demonstration deployments.

Counters reset when the application restarts.
These limits are not guaranteed spending caps.

## Testing

Run the automated test suite:

```bash
python -m pytest tests -v
```

The tests cover application routes, input validation,
security headers, code utilities and mocked AI
responses without making live Groq requests.

## Privacy

Source code and optional debugging context are sent
to Groq for AI analysis.

Do not submit passwords, API keys, private credentials
or confidential source code.

Saved analyses are stored in browser localStorage
when the user explicitly chooses to save them.

## Limitations

- AI-generated diagnostics may be incorrect.
- Quality scores are qualitative estimates.
- Complexity estimates may require additional context.
- Language detection is heuristic.
- Suggested code is not executed or verified.
- Cancelling a request in the browser may not stop
  server-side AI processing.
- Provider usage limits may affect availability.

TraceBug is a debugging assistant, not a replacement
for compilers, automated tests, professional security
audits or manual code review.

## Future Improvements

- Advanced source editor with live syntax highlighting
- Line-by-line code diff
- Multi-file project analysis
- Persistent distributed rate limiting
- Additional automated frontend tests
- Optional user authentication

## License

This project is licensed under the MIT License.

See the LICENSE file for details.

## Developer

**Ritaja**

GitHub: https://github.com/introducingrit

---

<div align="center">

**TraceBug v1.0.0**

Find the flaw. Understand the fix.

Designed and developed by Ritaja.

</div>
