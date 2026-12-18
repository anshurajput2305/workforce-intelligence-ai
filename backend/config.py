import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
BASE_DIR = BACKEND_DIR.parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BACKEND_DIR / ".env")

GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL: str = (
    os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    or "gemini-3.5-flash-lite"
)

IS_VERCEL: bool = bool(os.getenv("VERCEL"))

if IS_VERCEL:
    _raw_db_path = os.getenv("DATABASE_PATH", "/tmp/workforce.db")
    DATABASE_PATH: Path = Path(_raw_db_path)
else:
    _raw_db_path = os.getenv("DATABASE_PATH", "backend/data/workforce.db")
    DATABASE_PATH: Path = (
        Path(_raw_db_path)
        if Path(_raw_db_path).is_absolute()
        else (BASE_DIR / _raw_db_path)
    )

DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)

DEPARTMENTS = ["Engineering", "Human Resources", "Sales", "Marketing"]
TASK_STATUSES = ["pending", "in_progress", "completed", "overdue"]
TASK_PRIORITIES = ["Low", "Medium", "High", "Critical"]
