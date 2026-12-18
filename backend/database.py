import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from backend.config import DATABASE_PATH


DEFAULT_SETTINGS: Dict[str, Any] = {
    "low_threshold": 70.0,
    "moderate_threshold": 90.0,
    "high_threshold": 110.0,
    "default_weekly_capacity": 40.0,
    "imbalance_std_threshold": 20.0,
}


@contextmanager
def get_db():
    conn = sqlite3.connect(str(DATABASE_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS employees (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                role TEXT NOT NULL,
                department TEXT NOT NULL,
                weekly_hours REAL NOT NULL DEFAULT 40.0,
                estimated_capacity REAL NOT NULL DEFAULT 40.0,
                status TEXT NOT NULL DEFAULT 'Active',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                employee_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                estimated_hours REAL NOT NULL,
                completion_hours REAL,
                status TEXT NOT NULL DEFAULT 'pending',
                priority TEXT NOT NULL DEFAULT 'Medium',
                due_date TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS department_demand_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                department TEXT NOT NULL,
                week_index INTEGER NOT NULL,
                week_label TEXT NOT NULL,
                incoming_requests INTEGER NOT NULL,
                recruitment_openings INTEGER NOT NULL DEFAULT 0,
                avg_utilization REAL NOT NULL,
                completed_tasks INTEGER NOT NULL,
                overdue_tasks INTEGER NOT NULL,
                avg_completion_hours REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS root_cause_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                department TEXT NOT NULL,
                generated_at TEXT NOT NULL,
                source TEXT NOT NULL,
                model TEXT NOT NULL,
                payload_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS insights_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                generated_at TEXT NOT NULL,
                source TEXT NOT NULL,
                model TEXT NOT NULL,
                department_scope TEXT,
                focus_prompt TEXT,
                payload_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )
        # Backward-compatible migration for existing databases
        task_cols = {
            row["name"] for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
        }
        if "completion_hours" not in task_cols:
            conn.execute("ALTER TABLE tasks ADD COLUMN completion_hours REAL")

        for key, val in DEFAULT_SETTINGS.items():
            conn.execute(
                "INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)",
                (key, json.dumps(val)),
            )


def get_settings() -> Dict[str, Any]:
    with get_db() as conn:
        rows = conn.execute("SELECT key, value FROM app_settings").fetchall()
    settings = dict(DEFAULT_SETTINGS)
    for row in rows:
        try:
            settings[row["key"]] = json.loads(row["value"])
        except Exception:
            pass
    return settings


def save_settings(updates: Dict[str, Any]) -> Dict[str, Any]:
    with get_db() as conn:
        for key, val in updates.items():
            if key in DEFAULT_SETTINGS:
                conn.execute(
                    "INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)",
                    (key, json.dumps(val)),
                )
    return get_settings()


def fetch_all_employees() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM employees ORDER BY id ASC").fetchall()
    return [dict(r) for r in rows]


def fetch_employee(employee_id: int) -> Optional[Dict[str, Any]]:
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM employees WHERE id = ?", (employee_id,)
        ).fetchone()
    return dict(row) if row else None


def fetch_all_tasks() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT t.*, e.name AS employee_name, e.department AS employee_department
            FROM tasks t
            JOIN employees e ON t.employee_id = e.id
            ORDER BY t.due_date ASC, t.id ASC
            """
        ).fetchall()
    return [dict(r) for r in rows]


def fetch_employee_tasks(employee_id: int) -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM tasks WHERE employee_id = ? ORDER BY due_date ASC, id ASC",
            (employee_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def create_employee_record(data: Dict[str, Any]) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO employees (name, email, role, department, weekly_hours, estimated_capacity, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                data["name"].strip(),
                data["email"].strip().lower(),
                data["role"].strip(),
                data["department"],
                float(data["weekly_hours"]),
                float(data["estimated_capacity"]),
                data.get("status", "Active"),
                now,
            ),
        )
        emp_id = cur.lastrowid
        row = conn.execute("SELECT * FROM employees WHERE id = ?", (emp_id,)).fetchone()
    return dict(row)


def update_employee_record(employee_id: int, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    allowed = {"name", "email", "role", "department", "weekly_hours", "estimated_capacity", "status"}
    clean = {k: v for k, v in updates.items() if k in allowed and v is not None}
    if not clean:
        return fetch_employee(employee_id)
    if "email" in clean:
        clean["email"] = clean["email"].strip().lower()
    if "name" in clean:
        clean["name"] = clean["name"].strip()
    if "role" in clean:
        clean["role"] = clean["role"].strip()

    assignments = ", ".join(f"{k} = ?" for k in clean)
    values = list(clean.values()) + [employee_id]
    with get_db() as conn:
        conn.execute(f"UPDATE employees SET {assignments} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM employees WHERE id = ?", (employee_id,)).fetchone()
    return dict(row) if row else None


def delete_employee_record(employee_id: int) -> bool:
    with get_db() as conn:
        cur = conn.execute("DELETE FROM employees WHERE id = ?", (employee_id,))
    return cur.rowcount > 0


def create_task_record(data: Dict[str, Any]) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    est_hours = float(data["estimated_hours"])
    status = data.get("status", "pending")
    comp_hours = data.get("completion_hours")
    if comp_hours is None and status == "completed":
        comp_hours = est_hours

    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO tasks (employee_id, title, description, estimated_hours, completion_hours, status, priority, due_date, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                int(data["employee_id"]),
                data["title"].strip(),
                data.get("description", "").strip(),
                est_hours,
                float(comp_hours) if comp_hours is not None else None,
                status,
                data.get("priority", "Medium"),
                data["due_date"],
                now,
            ),
        )
        task_id = cur.lastrowid
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return dict(row)


def update_task_record(task_id: int, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    allowed = {
        "employee_id",
        "title",
        "description",
        "estimated_hours",
        "completion_hours",
        "status",
        "priority",
        "due_date",
    }
    clean = {k: v for k, v in updates.items() if k in allowed and v is not None}
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if not existing:
            return None
        if not clean:
            return dict(existing)

        if clean.get("status") == "completed" and "completion_hours" not in clean:
            if existing["completion_hours"] is None:
                clean["completion_hours"] = float(
                    clean.get("estimated_hours", existing["estimated_hours"])
                )

        assignments = ", ".join(f"{k} = ?" for k in clean)
        values = list(clean.values()) + [task_id]
        conn.execute(f"UPDATE tasks SET {assignments} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return dict(row) if row else None


def delete_task_record(task_id: int) -> bool:
    with get_db() as conn:
        cur = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    return cur.rowcount > 0


def save_insight_report(
    source: str,
    model: str,
    payload: Dict[str, Any],
    department_scope: Optional[str] = None,
    focus_prompt: Optional[str] = None,
) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO insights_history (generated_at, source, model, department_scope, focus_prompt, payload_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                now,
                source,
                model,
                department_scope,
                focus_prompt,
                json.dumps(payload),
            ),
        )
        report_id = cur.lastrowid
    return {
        "id": report_id,
        "generated_at": now,
        "source": source,
        "model": model,
        "department_scope": department_scope,
        "focus_prompt": focus_prompt,
        "report": payload,
    }


def fetch_insight_history(limit: int = 10) -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM insights_history ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    result = []
    for row in rows:
        result.append(
            {
                "id": row["id"],
                "generated_at": row["generated_at"],
                "source": row["source"],
                "model": row["model"],
                "department_scope": row["department_scope"],
                "focus_prompt": row["focus_prompt"],
                "report": json.loads(row["payload_json"]),
            }
        )
    return result


def fetch_department_demand_history(department: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_db() as conn:
        if department:
            rows = conn.execute(
                """
                SELECT * FROM department_demand_history
                WHERE department = ?
                ORDER BY week_index ASC
                """,
                (department,),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT * FROM department_demand_history
                ORDER BY department ASC, week_index ASC
                """
            ).fetchall()
    return [dict(r) for r in rows]


def save_root_cause_report(
    department: str,
    source: str,
    model: str,
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO root_cause_history (department, generated_at, source, model, payload_json)
            VALUES (?, ?, ?, ?, ?)
            """,
            (department, now, source, model, json.dumps(payload)),
        )
        report_id = cur.lastrowid
    return {
        "id": report_id,
        "department": department,
        "generated_at": now,
        "source": source,
        "model": model,
        **payload,
    }


def fetch_root_cause_history(
    department: Optional[str] = None,
    limit: int = 10,
) -> List[Dict[str, Any]]:
    with get_db() as conn:
        if department:
            rows = conn.execute(
                """
                SELECT * FROM root_cause_history
                WHERE department = ?
                ORDER BY id DESC LIMIT ?
                """,
                (department, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM root_cause_history ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
    results = []
    for row in rows:
        payload = json.loads(row["payload_json"])
        results.append(
            {
                "id": row["id"],
                "department": row["department"],
                "generated_at": row["generated_at"],
                "source": row["source"],
                "model": row["model"],
                **payload,
            }
        )
    return results
