import sys
from pathlib import Path

# Ensure backend/ is on sys.path whether run from repo root (`backend.main:app`)
# or directly inside `backend/` (e.g., Vercel Services `main:app`).
_BACKEND_DIR = str(Path(__file__).resolve().parent)
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)
