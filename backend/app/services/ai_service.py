"""Replaceable AI service layer.

The AI is ONLY used for: understanding natural language, extracting structured requirements (JSON),
suggesting clarification questions, and writing a plain-language explanation of results that the
Python engine already computed. It never touches the database and never calculates costs.

Providers:
  * MockAIProvider   - deterministic rule-based parser, works offline with no API key.
  * OpenAIProvider   - calls the OpenAI API and asks for JSON, which is validated with Pydantic.
To add another model/vendor, implement `AIProvider` and return it from `get_ai_service()`.
"""
import json
import logging
import re
from typing import Protocol

from pydantic import ValidationError

from app.core.config import settings
from app.schemas.planner import AnalyzeResponse, ExtractedRequirements
from app.utils.skills import find_skills_in_text

logger = logging.getLogger("capacitypulse.ai")


class AIProviderError(RuntimeError):
    pass


class AIProvider(Protocol):
    name: str

    def extract_requirements(self, text: str) -> dict: ...
    def explain(self, payload: dict) -> str: ...


# --------------------------------------------------------------------------- mock provider
_WORD_NUMBERS = {"a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
                 "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12}
_NUM = r"(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)"
_ROLE = r"(?:developers?|devs?|engineers?|designers?|freelancers?|professionals?|people|members?|testers?|analysts?|programmers?|specialists?|experts?|consultants?)"
_STOP = r"(?:(?!months?\b|weeks?\b|days?\b|hours?\b|years?\b|hrs?\b)[\w.+#/-]+\s+)"


def _to_number(token: str) -> float:
    token = token.lower()
    return float(_WORD_NUMBERS[token]) if token in _WORD_NUMBERS else float(token)


class MockAIProvider:
    name = "mock"

    def extract_requirements(self, text: str) -> dict:
        lowered = text.lower()
        data: dict = {"required_skills": find_skills_in_text(text), "additional_requirements": []}

        team = re.search(rf"\bteam of {_NUM}\b", lowered) or re.search(rf"\b{_NUM}\s+{_STOP}{{0,3}}?{_ROLE}\b", lowered)
        if team:
            data["team_size"] = int(_to_number(team.group(1)))

        experience, duration = None, None
        for m in re.finditer(rf"{_NUM}\+?[\s-]*(years?|yrs?)\b", lowered):
            context = lowered[max(0, m.start() - 30): m.end() + 30]
            if re.search(r"experience|\bexp\b|at least|minimum|\bmin\b|senior", context):
                experience = experience or _to_number(m.group(1))
            elif duration is None and m.group(1) not in ("a", "an"):
                duration = _to_number(m.group(1)) * 12
        for m in re.finditer(rf"{_NUM}[\s-]*(months?|weeks?|days?)\b", lowered):
            number, unit = m.group(1), m.group(2)
            before = lowered[max(0, m.start() - 10): m.start()]
            if unit.startswith("day") and (number in ("a", "an") or re.search(r"hours?|hrs?|per\s*$", before)):
                continue  # "5 hours a day" is working hours, not duration
            value = _to_number(number)
            duration = value if unit.startswith("month") else value / 4.345 if unit.startswith("week") else value / 30.44
            break
        if duration:
            data["duration_months"] = round(duration, 2)
        if experience is not None:
            data["minimum_experience"] = experience

        hours = (re.search(rf"{_NUM}\s*(?:hours?|hrs?)\s*(?:per|a|/|each|every)\s*day", lowered)
                 or re.search(rf"{_NUM}\s*(?:hours?|hrs?)\s*(?:daily|a day)", lowered)
                 or re.search(rf"daily\s*{_NUM}\s*(?:hours?|hrs?)", lowered))
        if hours:
            data["hours_per_day"] = _to_number(hours.group(1))

        budget = self._find_budget(lowered)
        if budget:
            data["budget"] = budget

        for keyword, phrase in (("remote", "Remote work"), ("on-site", "On-site work"), ("onsite", "On-site work"),
                                ("immediate", "Immediate start"), ("urgent", "Urgent timeline")):
            if keyword in lowered and phrase not in data["additional_requirements"]:
                data["additional_requirements"].append(phrase)

        if data["required_skills"]:
            size = data.get("team_size", 1)
            data["project_title"] = f"{size} x {' / '.join(data['required_skills'][:2])} freelancer{'s' if size > 1 else ''}"
        return data

    @staticmethod
    def _find_budget(lowered: str) -> float | None:
        multipliers = {"lakh": 1e5, "lac": 1e5, "crore": 1e7, "k": 1e3, "thousand": 1e3}

        def scale(number: str, unit: str | None) -> float:
            value = float(number.replace(",", ""))
            if unit:
                value *= next(v for key, v in multipliers.items() if unit.startswith(key))
            return value

        patterns = (
            r"(?:₹|rs\.?|inr|rupees?)\s*([\d,]+(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|k\b|thousand)?",
            r"([\d,]+(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|k\b|thousand)",
            r"budget[^\d₹]{0,25}([\d,]+(?:\.\d+)?)()",
        )
        for pattern in patterns:
            m = re.search(pattern, lowered)
            if m:
                return scale(m.group(1), m.group(2) or None)
        return None

    def explain(self, payload: dict) -> str:
        return _template_summary(payload)


# --------------------------------------------------------------------------- OpenAI provider
_EXTRACT_SYSTEM_PROMPT = (
    "You extract structured project requirements for a freelance team-formation tool. "
    "Return ONLY a JSON object with exactly these keys: "
    "project_title (string|null), required_skills (array of strings), team_size (integer|null), "
    "duration_months (number|null), hours_per_day (number|null), minimum_experience (years, number|null), "
    "budget (number in INR, total for the whole project, null if not stated), "
    "additional_requirements (array of strings), clarification_questions (array of strings). "
    "Convert weeks/days to months, and lakh (100000) / crore (10000000) / k (1000) to plain numbers. "
    "Use null for anything the user did not state - never guess or invent values. "
    "Add a clarification question only when something important is missing or ambiguous."
)

_EXPLAIN_SYSTEM_PROMPT = (
    "You are explaining freelancer-matching results to a project manager. Use ONLY the facts in the JSON "
    "provided; do not invent skills, experience, availability or costs and do not do any new arithmetic. "
    "Write 3-5 short sentences in plain English. Mention the top recommendation, the team cost versus the budget "
    "and any unmet requirement."
)


class OpenAIProvider:
    def __init__(self, api_key: str, model: str, timeout: int):
        try:
            from openai import OpenAI
        except ImportError as exc:  # pragma: no cover
            raise AIProviderError("The 'openai' package is not installed.") from exc
        self._client = OpenAI(api_key=api_key, timeout=timeout)
        self._model = model
        self.name = f"openai:{model}"

    def _chat(self, system: str, user: str, json_mode: bool) -> str:
        kwargs = {"response_format": {"type": "json_object"}} if json_mode else {}
        try:
            response = self._client.chat.completions.create(
                model=self._model,
                messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
                **kwargs,
            )
        except Exception as exc:  # network, auth, rate limit, unknown model ...
            raise AIProviderError(f"OpenAI request failed: {exc}") from exc
        return response.choices[0].message.content or ""

    def extract_requirements(self, text: str) -> dict:
        raw = self._chat(_EXTRACT_SYSTEM_PROMPT, text, json_mode=True)
        try:
            return json.loads(raw)
        except json.JSONDecodeError as exc:
            raise AIProviderError("OpenAI returned invalid JSON.") from exc

    def explain(self, payload: dict) -> str:
        return self._chat(_EXPLAIN_SYSTEM_PROMPT, json.dumps(payload, default=str), json_mode=False).strip()


# --------------------------------------------------------------------------- service facade
def _template_summary(payload: dict) -> str:
    top = payload.get("top_freelancer")
    team = payload.get("best_team")
    parts = []
    if top:
        parts.append(f"{top['name']} is the strongest individual match with a score of {top['score']}/100 "
                     f"({top['years_experience']:g} yrs experience, ₹{top['hourly_rate']:,.0f}/hour).")
    if team:
        text = (f"The recommended team ({team['label']}) has {len(team['members'])} member(s) and an estimated cost of "
                f"₹{team['total_cost']:,.0f}")
        if team.get("budget"):
            if team.get("within_budget"):
                text += f", leaving ₹{team['budget_remaining']:,.0f} of the ₹{team['budget']:,.0f} budget."
            else:
                text += f", which is ₹{team['budget_exceeded_by']:,.0f} over the ₹{team['budget']:,.0f} budget."
        else:
            text += "."
        parts.append(text)
        parts.append("This is an ideal match." if team["match_type"] == "ideal"
                     else "This is a partial match: " + " ".join(team["unmet_requirements"][:2]))
    if not parts:
        parts.append("No freelancers in the database match the requested skills.")
    return " ".join(parts)


class AIService:
    def __init__(self, provider: AIProvider, fallback: AIProvider | None = None):
        self.provider = provider
        self.fallback = fallback

    def analyze(self, text: str) -> AnalyzeResponse:
        warnings: list[str] = []
        provider_name = self.provider.name
        try:
            extracted = self._validated(self.provider.extract_requirements(text))
        except (AIProviderError, ValidationError) as exc:
            if not self.fallback:
                raise AIProviderError(str(exc)) from exc
            logger.warning("AI provider failed, using mock parser: %s", exc)
            warnings.append("The AI model could not be used, so the offline parser was used instead. Please double-check the values.")
            provider_name = f"{self.fallback.name} (fallback)"
            extracted = self._validated(self.fallback.extract_requirements(text))

        questions = self._clarifications(extracted)
        if extracted.budget is None:
            warnings.append("No budget was detected, so costs cannot be compared against a budget.")
        extracted.clarification_questions = questions
        return AnalyzeResponse(requirements=extracted, clarification_questions=questions,
                               is_complete=not questions, provider=provider_name, warnings=warnings)

    @staticmethod
    def _validated(raw: dict) -> ExtractedRequirements:
        # Drop unusable values (e.g. nulls for lists) before strict Pydantic validation.
        cleaned = {k: v for k, v in raw.items() if v is not None}
        return ExtractedRequirements.model_validate(cleaned)

    @staticmethod
    def _clarifications(req: ExtractedRequirements) -> list[str]:
        """Missing-information checks are done in Python so they are consistent regardless of the model."""
        questions = list(dict.fromkeys(q.strip() for q in req.clarification_questions if q.strip()))[:3]
        required = [
            (not req.required_skills, "Which technical skills or technologies do you need?"),
            (req.team_size is None, "How many freelancers do you need on the team?"),
            (req.duration_months is None, "How long will the project run (in months or weeks)?"),
            (req.hours_per_day is None, "How many hours per day should each freelancer work?"),
        ]
        for missing, question in required:
            if missing and question not in questions:
                questions.append(question)
        return questions

    def explain(self, payload: dict) -> tuple[str, str]:
        """Returns (summary, source). Falls back to a deterministic template if the model fails."""
        try:
            return self.provider.explain(payload), self.provider.name
        except AIProviderError as exc:
            logger.warning("AI explanation failed: %s", exc)
            return _template_summary(payload), "template (AI unavailable)"


def get_ai_service() -> AIService:
    mode = settings.AI_MODE.lower()
    mock = MockAIProvider()
    if mode == "mock" or (mode == "auto" and not settings.OPENAI_API_KEY):
        return AIService(mock)
    if not settings.OPENAI_API_KEY:
        logger.warning("AI_MODE=openai but OPENAI_API_KEY is empty; using mock AI.")
        return AIService(mock)
    try:
        return AIService(OpenAIProvider(settings.OPENAI_API_KEY, settings.OPENAI_MODEL, settings.OPENAI_TIMEOUT_SECONDS), fallback=mock)
    except AIProviderError as exc:
        logger.warning("%s Using mock AI.", exc)
        return AIService(mock)
