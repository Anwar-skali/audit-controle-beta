import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    GEMINI_FALLBACK_MODELS: list[str] = [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-flash-latest",
    ]
    AI_SERVICE_PORT: int = int(os.getenv("AI_SERVICE_PORT", "8086"))
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql://postgres:postgrespassword@localhost:5434/ai_db",
    )
    USE_IN_MEMORY_DB: bool = os.getenv("USE_IN_MEMORY_DB", "false").lower() == "true"
    GATEWAY_URL: str = os.getenv("GATEWAY_URL", "http://localhost:8085")
    FINDING_SERVICE_URL: str = os.getenv("FINDING_SERVICE_URL", "http://localhost:8083")
    TRANSACTION_SERVICE_URL: str = os.getenv("TRANSACTION_SERVICE_URL", "http://localhost:8082")
    SUPPLIER_SERVICE_URL: str = os.getenv("SUPPLIER_SERVICE_URL", "http://localhost:8081")
    EUREKA_SERVER_URL: str = os.getenv("EUREKA_SERVER_URL", "http://localhost:8761/eureka/")
    KNOWLEDGE_BASE_DIR: Path = BASE_DIR / "knowledge_base"


settings = Settings()
