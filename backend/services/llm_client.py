import os
from pathlib import Path

import requests


def _load_local_env() -> None:
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.exists():
        return

    for line in env_path.read_text(encoding="utf-8").splitlines():
        cleaned = line.strip()
        if not cleaned or cleaned.startswith("#") or "=" not in cleaned:
            continue
        key, value = cleaned.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


_load_local_env()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant")
GROQ_TIMEOUT_SECONDS = float(os.getenv("GROQ_TIMEOUT_SECONDS", "2.8"))
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
GEMINI_TIMEOUT_SECONDS = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "3.5"))

last_plan_mode = "fallback"
last_plan_model = "deterministic-playbook"


def _request_timeout(seconds: float) -> tuple[float, float]:
    return (min(2.0, seconds), seconds)


def _invoke_groq(prompt: str) -> str:
    if not GROQ_API_KEY:
        raise RuntimeError("Groq key unavailable")

    response = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "model": GROQ_MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.1,
        },
        timeout=_request_timeout(GROQ_TIMEOUT_SECONDS),
    )
    response.raise_for_status()
    payload = response.json()
    return payload["choices"][0]["message"]["content"]


def _invoke_gemini(prompt: str) -> str:
    if not GEMINI_API_KEY:
        raise RuntimeError("Gemini key unavailable")

    response = requests.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}",
        headers={"Content-Type": "application/json"},
        json={
            "contents": [
                {
                    "parts": [{"text": prompt}],
                }
            ]
        },
        timeout=_request_timeout(GEMINI_TIMEOUT_SECONDS),
    )
    response.raise_for_status()
    payload = response.json()
    return payload["candidates"][0]["content"]["parts"][0]["text"]


def _fallback_plan(task: str) -> list[str]:
    normalized = task.strip().lower()
    if not normalized:
        return ["Clarify the task"]

    if "vendor" in normalized and "approval" in normalized:
        return [
            "Identify vendor",
            "Initiate onboarding package",
            "Prepare compliance dossier",
            "Review compliance requirements",
            "Submit for compliance approval",
            "Finalize onboarding activation",
        ]

    if "project" in normalized:
        return [
            "Define project scope",
            "Prepare delivery plan",
            "Review stakeholder approvals",
            "Launch execution workflow",
            "Confirm milestone readiness",
        ]

    return [
        "Review task requirements",
        "Prepare required inputs",
        "Coordinate approvals",
        "Execute the workflow",
        "Confirm final completion",
    ]


def generate_plan(task: str) -> list[str]:
    global last_plan_mode, last_plan_model

    prompt = f"""
You are an enterprise workflow planner.

Break this task into clear ordered steps:
Task: {task}

Rules:
* Return ONLY a numbered list
* No explanation
"""

    for mode, model_name, invoker in (
        ("live", f"groq:{GROQ_MODEL}", _invoke_groq),
        ("fallback-live", f"gemini:{GEMINI_MODEL}", _invoke_gemini),
    ):
        try:
            text = invoker(prompt)
            steps: list[str] = []
            for line in text.splitlines():
                cleaned = line.strip()
                if not cleaned:
                    continue
                if "." in cleaned:
                    cleaned = cleaned.split(".", 1)[-1].strip()
                steps.append(cleaned)

            if steps:
                last_plan_mode = mode
                last_plan_model = model_name
                return steps
        except Exception:
            continue

    last_plan_mode = "fallback"
    last_plan_model = "deterministic-playbook"
    return _fallback_plan(task)


def validate_step(step: str) -> dict[str, str | bool]:
    normalized = step.lower()

    if "share credentials" in normalized or "skip compliance" in normalized:
        return {
            "step": step,
            "passed": False,
            "reason": "Step violates enterprise security policy",
        }

    return {
        "step": step,
        "passed": True,
        "reason": "Validation passed",
    }


def get_planning_status() -> dict[str, str]:
    return {
        "mode": last_plan_mode,
        "model": last_plan_model,
    }
