"""Canonical skill catalogue and alias normalisation (shared by the matcher, seed data and mock AI)."""
import re

# canonical name -> list of lowercase aliases
SKILL_CATALOG: dict[str, list[str]] = {
    "Python": ["python", "python3", "py"],
    "JavaScript": ["javascript", "js", "ecmascript"],
    "TypeScript": ["typescript", "ts"],
    "React": ["react", "reactjs", "react.js"],
    "Node.js": ["node.js", "nodejs", "node"],
    "Django": ["django"],
    "FastAPI": ["fastapi", "fast api"],
    "Flask": ["flask"],
    "Java": ["java"],
    "Spring Boot": ["spring boot", "springboot", "spring"],
    "C#": ["c#", "csharp"],
    ".NET": [".net", "dotnet", "asp.net"],
    "PHP": ["php"],
    "Laravel": ["laravel"],
    "Go": ["golang"],
    "SQL": ["sql"],
    "MySQL": ["mysql"],
    "PostgreSQL": ["postgresql", "postgres", "psql"],
    "MongoDB": ["mongodb", "mongo"],
    "Docker": ["docker"],
    "Kubernetes": ["kubernetes", "k8s"],
    "AWS": ["aws", "amazon web services"],
    "Azure": ["azure"],
    "DevOps": ["devops", "ci/cd", "cicd"],
    "Machine Learning": ["machine learning", "ml"],
    "Data Analysis": ["data analysis", "data analytics", "analytics"],
    "Power BI": ["power bi", "powerbi"],
    "Figma": ["figma"],
    "UI/UX Design": ["ui/ux", "ui ux", "ux design", "ui design", "ux", "ui"],
    "Flutter": ["flutter"],
    "React Native": ["react native", "react-native"],
    "Angular": ["angular", "angularjs"],
    "Vue.js": ["vue", "vue.js", "vuejs"],
    "QA Testing": ["qa", "qa testing", "selenium", "test automation"],
}

_ALIAS_TO_CANONICAL: dict[str, str] = {}
for _canonical, _aliases in SKILL_CATALOG.items():
    _ALIAS_TO_CANONICAL[_canonical.lower()] = _canonical
    for _alias in _aliases:
        _ALIAS_TO_CANONICAL[_alias] = _canonical


def normalize_skill(raw: str) -> str:
    """Map an alias such as 'reactjs' to its canonical name; unknown skills are tidied but kept."""
    cleaned = re.sub(r"\s+", " ", raw.strip())
    if not cleaned:
        return ""
    canonical = _ALIAS_TO_CANONICAL.get(cleaned.lower())
    if canonical:
        return canonical
    return cleaned if any(c.isupper() for c in cleaned) else cleaned.title()


def skill_key(name: str) -> str:
    """Case-insensitive comparison key."""
    return normalize_skill(name).lower()


# Aliases too ambiguous to detect in free text (they still normalise when typed as a skill)
_AMBIGUOUS_IN_TEXT = {"py", "ts", "js", "ui", "ux", "ml", "qa", "node", "spring", "analytics"}


def find_skills_in_text(text: str) -> list[str]:
    """Detect catalogue skills mentioned in free text (used by the mock AI parser)."""
    found: list[str] = []
    lowered = text.lower()
    candidates = sorted(_ALIAS_TO_CANONICAL.items(), key=lambda item: len(item[0]), reverse=True)
    consumed = lowered
    for alias, canonical in candidates:
        if alias in _AMBIGUOUS_IN_TEXT and alias not in ("ml", "qa", "node"):
            continue
        pattern = r"(?<![\w+#.])" + re.escape(alias) + r"(?![\w+#])"
        if re.search(pattern, consumed):
            if canonical not in found:
                found.append(canonical)
            # blank out matched text so 'react native' does not also yield 'react'
            consumed = re.sub(pattern, " " * len(alias), consumed)
    return found
