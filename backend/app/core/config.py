"""Central application settings, loaded from environment variables or a .env file."""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "CapacityPulse API"
    DATABASE_URL: str = "mysql+pymysql://root:password@localhost:3306/capacitypulse"

    # --- Auth ---
    SECRET_KEY: str = "change-me-in-.env-before-any-real-use"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12

    # --- CORS (comma separated list of allowed origins) ---
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # --- AI ---
    AI_MODE: str = "auto"  # auto | mock | openai   (auto = openai if a key exists, else mock)
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-5.4-mini"
    OPENAI_TIMEOUT_SECONDS: int = 30

    # --- Cost assumptions (documented and shown to managers) ---
    WORKING_DAYS_PER_MONTH: int = 22

    # --- Matching weights (normalised to sum to 1 at runtime) ---
    WEIGHT_SKILLS: float = 0.40
    WEIGHT_EXPERIENCE: float = 0.20
    WEIGHT_AVAILABILITY: float = 0.20
    WEIGHT_BUDGET: float = 0.10
    WEIGHT_HOURS: float = 0.10

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
