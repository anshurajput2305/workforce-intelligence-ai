import csv
import io
import sqlite3
import sys
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

_BACKEND_DIR = str(Path(__file__).resolve().parent)
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from config import DEPARTMENTS, IS_VERCEL
from database import (
    create_employee_record,
    create_task_record,
    delete_employee_record,
    delete_task_record,
    fetch_all_employees,
    fetch_all_tasks,
    fetch_employee,
    fetch_employee_tasks,
    fetch_insight_history,
    fetch_root_cause_history,
    get_settings,
    save_insight_report,
    save_root_cause_report,
    save_settings,
    update_employee_record,
    update_task_record,
)
from engine.ai_insights import generate_ai_insights, get_ai_provider_status
from engine.root_cause import (
    get_department_catalog,
    run_root_cause_analysis,
)
from engine.workload import (
    build_dashboard_payload,
    build_workload_analysis,
    compute_department_metrics,
    compute_employee_metrics,
)
from schemas import (
    EmployeeCreate,
    EmployeeUpdate,
    InsightGenerateRequest,
    RootCauseRequest,
    SettingsUpdate,
    TaskCreate,
    TaskUpdate,
)
from seed import seed_database


def _bootstrap_storage() -> None:
    seed_database(force=False)
    if not IS_VERCEL and not fetch_insight_history(limit=1):
        res = generate_ai_insights()
        save_insight_report(
            source=res["source"],
            model=res["model"],
            payload=res["report"],
            department_scope="All",
            focus_prompt=None,
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    _bootstrap_storage()
    yield


if IS_VERCEL:
    seed_database(force=False)


app = FastAPI(
    title="Workforce Intelligence AI API",
    description="Enterprise workforce capacity monitoring, risk detection, and AI insights engine.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "Workforce Intelligence AI",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "ai_provider": get_ai_provider_status(),
    }


# ======================== DASHBOARD ========================
@app.get("/api/dashboard")
def get_dashboard():
    return build_dashboard_payload()


# ======================== EMPLOYEES ========================
@app.get("/api/employees")
def list_employees(
    search: Optional[str] = Query(None, description="Search by name, role, or email"),
    department: Optional[str] = Query(None, description="Filter by department"),
    risk_level: Optional[str] = Query(None, description="Filter by risk level (Low, Moderate, High, Critical)"),
):
    metrics = compute_employee_metrics()

    if department and department != "All":
        metrics = [e for e in metrics if e["department"].lower() == department.lower()]

    if risk_level and risk_level != "All":
        metrics = [e for e in metrics if e["risk_level"].lower() == risk_level.lower()]

    if search and search.strip():
        q = search.strip().lower()
        metrics = [
            e
            for e in metrics
            if q in e["name"].lower()
            or q in e["role"].lower()
            or q in e["email"].lower()
            or q in e["department"].lower()
        ]

    metrics.sort(key=lambda e: e["workload_utilization"], reverse=True)
    return {
        "employees": metrics,
        "total": len(metrics),
        "departments": DEPARTMENTS,
    }


@app.get("/api/employees/{employee_id}")
def get_employee_detail(employee_id: int):
    emp = fetch_employee(employee_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    all_metrics = compute_employee_metrics()
    emp_metric = next((e for e in all_metrics if e["id"] == employee_id), None)
    tasks = fetch_employee_tasks(employee_id)
    teammates = [
        {
            "id": e["id"],
            "name": e["name"],
            "role": e["role"],
            "workload_utilization": e["workload_utilization"],
            "risk_level": e["risk_level"],
        }
        for e in all_metrics
        if e["department"] == emp["department"] and e["id"] != employee_id
    ]
    teammates.sort(key=lambda x: x["workload_utilization"])

    return {
        "employee": emp_metric,
        "tasks": tasks,
        "teammates": teammates,
    }


@app.post("/api/employees", status_code=201)
def create_employee(payload: EmployeeCreate):
    try:
        record = create_employee_record(payload.model_dump())
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="An employee with this email address already exists.",
        )
    all_metrics = compute_employee_metrics()
    created = next((e for e in all_metrics if e["id"] == record["id"]), record)
    return {"employee": created, "message": "Employee created successfully."}


@app.put("/api/employees/{employee_id}")
def update_employee(employee_id: int, payload: EmployeeUpdate):
    existing = fetch_employee(employee_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Employee not found")
    try:
        update_employee_record(employee_id, payload.model_dump(exclude_unset=True))
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Another employee already uses this email address.",
        )
    all_metrics = compute_employee_metrics()
    updated = next((e for e in all_metrics if e["id"] == employee_id), None)
    return {"employee": updated, "message": "Employee updated successfully."}


@app.delete("/api/employees/{employee_id}")
def delete_employee(employee_id: int):
    deleted = delete_employee_record(employee_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"deleted": True, "employee_id": employee_id, "message": "Employee deleted successfully."}


# ======================== TASKS ========================
@app.get("/api/tasks")
def list_tasks(
    employee_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
):
    tasks = fetch_all_tasks()
    if employee_id is not None:
        tasks = [t for t in tasks if t["employee_id"] == employee_id]
    if status and status != "All":
        tasks = [t for t in tasks if t["status"] == status]
    if department and department != "All":
        tasks = [t for t in tasks if t["employee_department"] == department]
    return {"tasks": tasks, "total": len(tasks)}


@app.post("/api/tasks", status_code=201)
def create_task(payload: TaskCreate):
    if not fetch_employee(payload.employee_id):
        raise HTTPException(status_code=404, detail="Assigned employee not found")
    task = create_task_record(payload.model_dump())
    all_metrics = compute_employee_metrics()
    emp_metric = next((e for e in all_metrics if e["id"] == payload.employee_id), None)
    return {
        "task": task,
        "employee": emp_metric,
        "message": "Task assigned and workload recalculated.",
    }


@app.put("/api/tasks/{task_id}")
def update_task(task_id: int, payload: TaskUpdate):
    updates = payload.model_dump(exclude_unset=True)
    if "employee_id" in updates and updates["employee_id"] is not None:
        if not fetch_employee(updates["employee_id"]):
            raise HTTPException(status_code=404, detail="Target employee not found")
    task = update_task_record(task_id, updates)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    all_metrics = compute_employee_metrics()
    emp_metric = next((e for e in all_metrics if e["id"] == task["employee_id"]), None)
    return {
        "task": task,
        "employee": emp_metric,
        "message": "Task updated and workload recalculated.",
    }


@app.delete("/api/tasks/{task_id}")
def delete_task(task_id: int):
    deleted = delete_task_record(task_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"deleted": True, "task_id": task_id, "message": "Task deleted and workload recalculated."}


# ======================== DEPARTMENTS ========================
@app.get("/api/departments")
def list_departments():
    emp_metrics = compute_employee_metrics()
    dept_metrics = compute_department_metrics(emp_metrics)
    catalog_by_name = {c["name"]: c for c in get_department_catalog()}
    for d in dept_metrics:
        meta = catalog_by_name.get(d["department"], {})
        d["id"] = meta.get("id")
        d["slug"] = meta.get("slug")
        d["employees"] = sorted(
            [e for e in emp_metrics if e["department"] == d["department"]],
            key=lambda x: x["workload_utilization"],
            reverse=True,
        )
    return {"departments": dept_metrics, "total": len(dept_metrics)}


# ======================== WORKLOAD ANALYSIS ========================
@app.get("/api/workload/analysis")
def get_workload_analysis():
    return build_workload_analysis()


# ======================== AI ROOT CAUSE ANALYSIS ========================
@app.post("/api/analysis/root-cause")
def post_root_cause_analysis(payload: RootCauseRequest):
    try:
        res = run_root_cause_analysis(
            department_id=payload.department_id,
            department=payload.department,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    saved = save_root_cause_report(
        department=res["department"],
        source=res["source"],
        model=res["model"],
        payload=res["payload"],
    )
    return {
        "provider": res["provider"],
        "analysis": saved,
    }


@app.get("/api/analysis/root-cause/history")
def get_root_cause_history(
    department: Optional[str] = Query(None, description="Optional department filter"),
    limit: int = Query(10, ge=1, le=30),
):
    return {
        "provider": get_ai_provider_status(),
        "departments": get_department_catalog(),
        "history": fetch_root_cause_history(department=department, limit=limit),
    }


# ======================== AI INSIGHTS ========================
@app.get("/api/insights")
def get_insights():
    history = fetch_insight_history(limit=10)
    if not history:
        res = generate_ai_insights()
        latest = save_insight_report(
            source=res["source"],
            model=res["model"],
            payload=res["report"],
            department_scope="All",
            focus_prompt=None,
        )
        history = [latest]
    return {
        "provider": get_ai_provider_status(),
        "latest": history[0],
        "history": history,
    }


@app.post("/api/insights/generate")
def post_generate_insights(payload: InsightGenerateRequest = InsightGenerateRequest()):
    scope = payload.department if payload.department and payload.department != "All" else "All"
    res = generate_ai_insights(
        department_scope=None if scope == "All" else scope,
        focus_prompt=payload.focus,
    )
    saved = save_insight_report(
        source=res["source"],
        model=res["model"],
        payload=res["report"],
        department_scope=scope,
        focus_prompt=payload.focus,
    )
    return {
        "provider": get_ai_provider_status(),
        "latest": saved,
        "history": fetch_insight_history(limit=10),
    }


# ======================== REPORTS EXPORT ========================
@app.get("/api/reports/export")
def export_workforce_csv(
    department: Optional[str] = Query(None),
    risk_level: Optional[str] = Query(None),
):
    metrics = compute_employee_metrics()
    if department and department != "All":
        metrics = [e for e in metrics if e["department"].lower() == department.lower()]
    if risk_level and risk_level != "All":
        metrics = [e for e in metrics if e["risk_level"].lower() == risk_level.lower()]

    metrics.sort(key=lambda e: e["workload_utilization"], reverse=True)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Employee ID",
            "Employee Name",
            "Email",
            "Role",
            "Department",
            "Assigned Tasks",
            "Completed Tasks",
            "Pending Tasks",
            "Overdue Tasks",
            "Active Workload (hrs)",
            "Weekly Working Hours",
            "Estimated Capacity (hrs)",
            "Capacity Delta (hrs)",
            "Workload Utilization (%)",
            "Risk Level",
            "Exceeds Capacity",
        ]
    )
    for e in metrics:
        writer.writerow(
            [
                e["id"],
                e["name"],
                e["email"],
                e["role"],
                e["department"],
                e["assigned_tasks"],
                e["completed_tasks"],
                e["pending_tasks"],
                e["overdue_tasks"],
                e["assigned_workload"],
                e["weekly_hours"],
                e["estimated_capacity"],
                e["capacity_delta"],
                e["workload_utilization"],
                e["risk_level"],
                "Yes" if e["exceeds_capacity"] else "No",
            ]
        )

    csv_bytes = output.getvalue().encode("utf-8")
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"workforce_intelligence_report_{stamp}.csv"

    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ======================== SETTINGS ========================
@app.get("/api/settings")
def read_settings():
    return {
        "settings": get_settings(),
        "ai_provider": get_ai_provider_status(),
    }


@app.put("/api/settings")
def update_settings_endpoint(payload: SettingsUpdate):
    if not (payload.low_threshold < payload.moderate_threshold < payload.high_threshold):
        raise HTTPException(
            status_code=422,
            detail="Risk thresholds must strictly increase: Low < Moderate < High.",
        )
    updated = save_settings(payload.model_dump())
    return {
        "settings": updated,
        "message": "Settings updated and risk thresholds applied.",
    }


@app.post("/api/settings/reset-demo")
def reset_demo_data():
    seed_database(force=True)
    res = generate_ai_insights()
    save_insight_report(
        source=res["source"],
        model=res["model"],
        payload=res["report"],
        department_scope="All",
        focus_prompt=None,
    )
    return {"reset": True, "message": "Demo dataset reset to 24 baseline employees."}
