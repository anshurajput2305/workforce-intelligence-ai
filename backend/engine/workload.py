import math
from typing import Any, Dict, List, Optional

import pandas as pd

from backend.config import DEPARTMENTS
from backend.database import (
    fetch_all_employees,
    fetch_all_tasks,
    get_settings,
)


def classify_risk(utilization: float, settings: Dict[str, Any]) -> str:
    low_t = float(settings.get("low_threshold", 70.0))
    mod_t = float(settings.get("moderate_threshold", 90.0))
    high_t = float(settings.get("high_threshold", 110.0))
    if utilization < low_t:
        return "Low"
    if utilization < mod_t:
        return "Moderate"
    if utilization <= high_t:
        return "High"
    return "Critical"


def _safe_float(val: Any, digits: int = 1) -> float:
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return 0.0
    return round(float(val), digits)


def compute_employee_metrics(
    employees: Optional[List[Dict[str, Any]]] = None,
    tasks: Optional[List[Dict[str, Any]]] = None,
    settings: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    """
    Calculates real-time workload utilization and risk classification for every employee
    using Pandas DataFrames.
    Formula: Workload Utilization = (Assigned Workload / Available Work Capacity) * 100
    where Assigned Workload = sum of estimated_hours of non-completed tasks.
    """
    employees = employees if employees is not None else fetch_all_employees()
    tasks = tasks if tasks is not None else fetch_all_tasks()
    settings = settings if settings is not None else get_settings()

    if not employees:
        return []

    emp_df = pd.DataFrame(employees)

    if tasks:
        task_df = pd.DataFrame(tasks)
        task_df["is_completed"] = task_df["status"] == "completed"
        task_df["is_overdue"] = task_df["status"] == "overdue"
        task_df["is_pending"] = task_df["status"].isin(["pending", "in_progress"])
        task_df["active_hours"] = task_df["estimated_hours"].where(~task_df["is_completed"], 0.0)
        task_df["overdue_hours"] = task_df["estimated_hours"].where(task_df["is_overdue"], 0.0)

        agg = (
            task_df.groupby("employee_id")
            .agg(
                assigned_tasks=("id", "count"),
                completed_tasks=("is_completed", "sum"),
                pending_tasks=("is_pending", "sum"),
                overdue_tasks=("is_overdue", "sum"),
                assigned_workload=("active_hours", "sum"),
                overdue_hours=("overdue_hours", "sum"),
            )
            .reset_index()
        )
        merged = emp_df.merge(agg, left_on="id", right_on="employee_id", how="left")
    else:
        merged = emp_df.copy()
        for col in [
            "assigned_tasks",
            "completed_tasks",
            "pending_tasks",
            "overdue_tasks",
            "assigned_workload",
            "overdue_hours",
        ]:
            merged[col] = 0

    for int_col in ["assigned_tasks", "completed_tasks", "pending_tasks", "overdue_tasks"]:
        merged[int_col] = merged[int_col].fillna(0).astype(int)
    for float_col in ["assigned_workload", "overdue_hours"]:
        merged[float_col] = merged[float_col].fillna(0.0).astype(float)

    merged["workload_utilization"] = merged.apply(
        lambda row: round((row["assigned_workload"] / row["estimated_capacity"]) * 100.0, 1)
        if row["estimated_capacity"] > 0
        else 0.0,
        axis=1,
    )
    merged["capacity_delta"] = (merged["estimated_capacity"] - merged["assigned_workload"]).round(1)
    merged["risk_level"] = merged["workload_utilization"].apply(
        lambda u: classify_risk(u, settings)
    )
    low_t = float(settings.get("low_threshold", 70.0))
    merged["is_available"] = merged["workload_utilization"] < low_t
    merged["exceeds_capacity"] = merged["workload_utilization"] > 100.0

    results: List[Dict[str, Any]] = []
    for _, row in merged.iterrows():
        results.append(
            {
                "id": int(row["id"]),
                "name": str(row["name"]),
                "email": str(row["email"]),
                "role": str(row["role"]),
                "department": str(row["department"]),
                "status": str(row["status"]),
                "weekly_hours": _safe_float(row["weekly_hours"]),
                "estimated_capacity": _safe_float(row["estimated_capacity"]),
                "assigned_workload": _safe_float(row["assigned_workload"]),
                "capacity_delta": _safe_float(row["capacity_delta"]),
                "assigned_tasks": int(row["assigned_tasks"]),
                "completed_tasks": int(row["completed_tasks"]),
                "pending_tasks": int(row["pending_tasks"]),
                "overdue_tasks": int(row["overdue_tasks"]),
                "overdue_hours": _safe_float(row["overdue_hours"]),
                "workload_utilization": _safe_float(row["workload_utilization"]),
                "risk_level": str(row["risk_level"]),
                "is_available": bool(row["is_available"]),
                "exceeds_capacity": bool(row["exceeds_capacity"]),
                "created_at": str(row["created_at"]),
            }
        )
    return results


def compute_department_metrics(
    employee_metrics: List[Dict[str, Any]],
    settings: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    settings = settings if settings is not None else get_settings()
    imbalance_threshold = float(settings.get("imbalance_std_threshold", 20.0))
    default_cap = float(settings.get("default_weekly_capacity", 40.0))

    if not employee_metrics:
        return []

    df = pd.DataFrame(employee_metrics)
    dept_list: List[Dict[str, Any]] = []

    present_depts = list(dict.fromkeys(DEPARTMENTS + df["department"].unique().tolist()))

    for dept in present_depts:
        sub = df[df["department"] == dept]
        if sub.empty:
            continue

        headcount = int(len(sub))
        total_capacity = _safe_float(sub["estimated_capacity"].sum())
        total_assigned = _safe_float(sub["assigned_workload"].sum())
        avg_util = _safe_float(sub["workload_utilization"].mean())
        weighted_util = (
            round((total_assigned / total_capacity) * 100.0, 1)
            if total_capacity > 0
            else 0.0
        )
        std_util = _safe_float(sub["workload_utilization"].std(ddof=0)) if headcount > 1 else 0.0
        min_util = _safe_float(sub["workload_utilization"].min())
        max_util = _safe_float(sub["workload_utilization"].max())
        spread = round(max_util - min_util, 1)

        risk_counts = sub["risk_level"].value_counts().to_dict()
        low_c = int(risk_counts.get("Low", 0))
        mod_c = int(risk_counts.get("Moderate", 0))
        high_c = int(risk_counts.get("High", 0))
        crit_c = int(risk_counts.get("Critical", 0))
        at_risk = high_c + crit_c
        available_count = int(sub["is_available"].sum())
        exceeding_count = int(sub["exceeds_capacity"].sum())
        overdue_tasks = int(sub["overdue_tasks"].sum())
        overdue_hours = _safe_float(sub["overdue_hours"].sum())
        pending_tasks = int(sub["pending_tasks"].sum())
        completed_tasks = int(sub["completed_tasks"].sum())
        total_tasks = int(sub["assigned_tasks"].sum())

        # Positive capacity_gap means department needs more capacity than available
        # Target sustainable utilization is 85%
        sustainable_capacity = total_capacity * 0.85
        capacity_gap_hours = round(max(0.0, total_assigned - sustainable_capacity), 1)
        raw_deficit_hours = round(max(0.0, total_assigned - total_capacity), 1)
        recommended_hires = (
            max(1, math.ceil(capacity_gap_hours / (default_cap * 0.85)))
            if (avg_util >= 95.0 or raw_deficit_hours > 0)
            else 0
        )

        if avg_util > 105.0 or crit_c >= 2:
            status = "Critical Overload"
        elif avg_util >= 90.0 or at_risk >= max(2, math.ceil(headcount * 0.45)):
            status = "Understaffed / Strained"
        elif std_util >= imbalance_threshold or spread >= 45.0:
            status = "Imbalanced"
        elif avg_util < 65.0:
            status = "Available Capacity"
        else:
            status = "Healthy"

        if std_util >= imbalance_threshold or spread >= 45.0:
            imbalance_level = "High"
        elif std_util >= 14.0 or spread >= 30.0:
            imbalance_level = "Moderate"
        else:
            imbalance_level = "Balanced"

        dept_list.append(
            {
                "department": dept,
                "employee_count": headcount,
                "available_employees": available_count,
                "exceeding_capacity_count": exceeding_count,
                "avg_utilization": avg_util,
                "weighted_utilization": weighted_util,
                "total_assigned_hours": total_assigned,
                "total_capacity_hours": total_capacity,
                "raw_deficit_hours": raw_deficit_hours,
                "sustainable_gap_hours": capacity_gap_hours,
                "recommended_hires": recommended_hires,
                "std_utilization": std_util,
                "min_utilization": min_util,
                "max_utilization": max_util,
                "utilization_spread": spread,
                "imbalance_level": imbalance_level,
                "status": status,
                "total_tasks": total_tasks,
                "completed_tasks": completed_tasks,
                "pending_tasks": pending_tasks,
                "overdue_tasks": overdue_tasks,
                "overdue_hours": overdue_hours,
                "risk_breakdown": {
                    "Low": low_c,
                    "Moderate": mod_c,
                    "High": high_c,
                    "Critical": crit_c,
                },
                "high_risk_count": at_risk,
            }
        )

    dept_list.sort(key=lambda d: d["avg_utilization"], reverse=True)
    return dept_list


def compute_redistribution_suggestions(
    employee_metrics: List[Dict[str, Any]],
    tasks: List[Dict[str, Any]],
    settings: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    """
    Finds concrete, feasible task transfers from overloaded employees (>= 90% utilization)
    to available teammates in the same department (< 75% utilization) without pushing
    the recipient past 88% utilization.
    """
    settings = settings if settings is not None else get_settings()
    mod_t = float(settings.get("moderate_threshold", 90.0))

    emp_by_id = {e["id"]: dict(e) for e in employee_metrics}
    # Simulate projected hours so we don't double-overload a recipient across suggestions
    proj_hours = {e["id"]: float(e["assigned_workload"]) for e in employee_metrics}

    overloaded = sorted(
        [e for e in employee_metrics if e["workload_utilization"] >= mod_t],
        key=lambda x: x["workload_utilization"],
        reverse=True,
    )

    suggestions: List[Dict[str, Any]] = []
    used_task_ids = set()

    for src in overloaded:
        dept = src["department"]
        # Prefer pending tasks first, then overdue, then in_progress (avoid completed)
        src_tasks = [
            t
            for t in tasks
            if t["employee_id"] == src["id"]
            and t["status"] in ("pending", "overdue", "in_progress")
            and t["id"] not in used_task_ids
        ]
        status_rank = {"pending": 0, "overdue": 1, "in_progress": 2}
        src_tasks.sort(key=lambda t: (status_rank.get(t["status"], 3), -float(t["estimated_hours"])))

        candidates = [
            e
            for e in employee_metrics
            if e["department"] == dept and e["id"] != src["id"]
        ]
        candidates.sort(
            key=lambda c: (proj_hours[c["id"]] / c["estimated_capacity"])
            if c["estimated_capacity"] > 0
            else 999
        )

        for task in src_tasks:
            hours = float(task["estimated_hours"])
            src_cap = float(src["estimated_capacity"])
            src_cur_util = (proj_hours[src["id"]] / src_cap) * 100.0 if src_cap > 0 else 0.0
            if src_cur_util <= 88.0:
                break

            chosen = None
            for cand in candidates:
                c_cap = float(cand["estimated_capacity"])
                if c_cap <= 0:
                    continue
                c_cur_util = (proj_hours[cand["id"]] / c_cap) * 100.0
                c_new_util = ((proj_hours[cand["id"]] + hours) / c_cap) * 100.0
                if c_cur_util < 78.0 and c_new_util <= 88.0:
                    chosen = (cand, c_cur_util, c_new_util)
                    break

            if chosen:
                cand, c_cur_util, c_new_util = chosen
                src_new_util = ((proj_hours[src["id"]] - hours) / src_cap) * 100.0
                suggestions.append(
                    {
                        "task_id": int(task["id"]),
                        "task_title": str(task["title"]),
                        "task_status": str(task["status"]),
                        "task_priority": str(task["priority"]),
                        "estimated_hours": round(hours, 1),
                        "department": dept,
                        "from_employee_id": int(src["id"]),
                        "from_employee_name": str(src["name"]),
                        "from_utilization_before": round(src_cur_util, 1),
                        "from_utilization_after": round(src_new_util, 1),
                        "to_employee_id": int(cand["id"]),
                        "to_employee_name": str(cand["name"]),
                        "to_utilization_before": round(c_cur_util, 1),
                        "to_utilization_after": round(c_new_util, 1),
                        "impact_summary": (
                            f"Reduces {src['name']} from {src_cur_util:.1f}% to {src_new_util:.1f}% "
                            f"while bringing {cand['name']} from {c_cur_util:.1f}% to {c_new_util:.1f}%."
                        ),
                    }
                )
                proj_hours[src["id"]] -= hours
                proj_hours[cand["id"]] += hours
                used_task_ids.add(task["id"])
                if len(suggestions) >= 8:
                    return suggestions

    return suggestions


def build_workload_analysis() -> Dict[str, Any]:
    """Full output of the Python/Pandas Workforce Risk Detection Engine."""
    settings = get_settings()
    employees = fetch_all_employees()
    tasks = fetch_all_tasks()
    emp_metrics = compute_employee_metrics(employees, tasks, settings)
    dept_metrics = compute_department_metrics(emp_metrics, settings)
    redistributions = compute_redistribution_suggestions(emp_metrics, tasks, settings)

    exceeding_capacity = sorted(
        [e for e in emp_metrics if e["workload_utilization"] > 100.0],
        key=lambda e: e["workload_utilization"],
        reverse=True,
    )
    high_risk_employees = sorted(
        [e for e in emp_metrics if e["risk_level"] in ("High", "Critical")],
        key=lambda e: e["workload_utilization"],
        reverse=True,
    )
    understaffed_departments = [
        d
        for d in dept_metrics
        if d["avg_utilization"] >= 90.0
        or d["raw_deficit_hours"] > 0
        or d["status"] in ("Critical Overload", "Understaffed / Strained")
    ]
    uneven_departments = sorted(
        [
            {
                "department": d["department"],
                "std_utilization": d["std_utilization"],
                "min_utilization": d["min_utilization"],
                "max_utilization": d["max_utilization"],
                "utilization_spread": d["utilization_spread"],
                "imbalance_level": d["imbalance_level"],
                "avg_utilization": d["avg_utilization"],
                "employee_count": d["employee_count"],
                "available_employees": d["available_employees"],
                "high_risk_count": d["high_risk_count"],
            }
            for d in dept_metrics
        ],
        key=lambda x: x["std_utilization"],
        reverse=True,
    )

    overdue_tasks_list = [t for t in tasks if t["status"] == "overdue"]
    overdue_by_dept: Dict[str, Dict[str, Any]] = {}
    for d in dept_metrics:
        overdue_by_dept[d["department"]] = {
            "department": d["department"],
            "overdue_tasks": d["overdue_tasks"],
            "overdue_hours": d["overdue_hours"],
            "pending_tasks": d["pending_tasks"],
            "completed_tasks": d["completed_tasks"],
        }

    employees_with_overdue = sorted(
        [e for e in emp_metrics if e["overdue_tasks"] > 0],
        key=lambda e: (e["overdue_tasks"], e["overdue_hours"]),
        reverse=True,
    )

    # Calculate composite workforce health index (0-100)
    total_emp = len(emp_metrics) or 1
    avg_util = sum(e["workload_utilization"] for e in emp_metrics) / total_emp
    high_risk_pct = (len(high_risk_employees) / total_emp) * 100.0
    overdue_count = len(overdue_tasks_list)
    avg_std = (
        sum(d["std_utilization"] for d in dept_metrics) / len(dept_metrics)
        if dept_metrics
        else 0.0
    )

    health_score = 100.0
    health_score -= min(35.0, high_risk_pct * 0.7)
    health_score -= min(20.0, max(0.0, avg_util - 80.0) * 0.8)
    health_score -= min(20.0, overdue_count * 1.4)
    health_score -= min(15.0, max(0.0, avg_std - 12.0) * 0.6)
    health_score = round(max(15.0, min(98.0, health_score)), 1)

    return {
        "thresholds": {
            "low_max": settings["low_threshold"],
            "moderate_max": settings["moderate_threshold"],
            "high_max": settings["high_threshold"],
            "imbalance_std": settings["imbalance_std_threshold"],
        },
        "summary": {
            "total_employees": len(emp_metrics),
            "exceeding_capacity_count": len(exceeding_capacity),
            "high_risk_count": len(high_risk_employees),
            "understaffed_departments_count": len(understaffed_departments),
            "imbalanced_departments_count": sum(
                1 for d in uneven_departments if d["imbalance_level"] == "High"
            ),
            "total_overdue_tasks": overdue_count,
            "total_overdue_hours": round(
                sum(float(t["estimated_hours"]) for t in overdue_tasks_list), 1
            ),
            "avg_utilization": round(avg_util, 1),
            "workforce_health_score": health_score,
        },
        "employees_exceeding_capacity": exceeding_capacity,
        "high_risk_employees": high_risk_employees,
        "understaffed_departments": understaffed_departments,
        "uneven_distribution": uneven_departments,
        "overdue_analysis": {
            "total_overdue_tasks": overdue_count,
            "total_overdue_hours": round(
                sum(float(t["estimated_hours"]) for t in overdue_tasks_list), 1
            ),
            "by_department": list(overdue_by_dept.values()),
            "employees_with_overdue": employees_with_overdue,
            "overdue_tasks": overdue_tasks_list,
        },
        "redistribution_suggestions": redistributions,
    }


def build_dashboard_payload() -> Dict[str, Any]:
    """Aggregates all KPIs, charts, and alert widgets for the Enterprise Dashboard."""
    settings = get_settings()
    employees = fetch_all_employees()
    tasks = fetch_all_tasks()
    emp_metrics = compute_employee_metrics(employees, tasks, settings)
    dept_metrics = compute_department_metrics(emp_metrics, settings)
    analysis = build_workload_analysis()

    total_employees = len(emp_metrics)
    available_employees = sum(1 for e in emp_metrics if e["is_available"])
    avg_utilization = (
        round(sum(e["workload_utilization"] for e in emp_metrics) / total_employees, 1)
        if total_employees > 0
        else 0.0
    )
    high_risk_count = sum(1 for e in emp_metrics if e["risk_level"] in ("High", "Critical"))
    critical_count = sum(1 for e in emp_metrics if e["risk_level"] == "Critical")
    total_overdue = sum(e["overdue_tasks"] for e in emp_metrics)
    total_assigned_hours = round(sum(e["assigned_workload"] for e in emp_metrics), 1)
    total_capacity_hours = round(sum(e["estimated_capacity"] for e in emp_metrics), 1)

    # Risk overview breakdown
    risk_order = ["Low", "Moderate", "High", "Critical"]
    risk_counts = {r: 0 for r in risk_order}
    for e in emp_metrics:
        risk_counts[e["risk_level"]] = risk_counts.get(e["risk_level"], 0) + 1
    risk_overview = [
        {
            "risk_level": r,
            "count": risk_counts[r],
            "percentage": round((risk_counts[r] / total_employees) * 100.0, 1)
            if total_employees > 0
            else 0.0,
        }
        for r in risk_order
    ]

    # Employee workload distribution histogram buckets
    buckets = [
        ("< 50%", 0, 50),
        ("50–70%", 50, 70),
        ("70–90%", 70, 90),
        ("90–110%", 90, 110.001),
        ("> 110%", 110.001, 9999),
    ]
    workload_distribution = []
    for label, lo, hi in buckets:
        cnt = sum(1 for e in emp_metrics if lo <= e["workload_utilization"] < hi)
        workload_distribution.append({"band": label, "employees": cnt})

    # Individual utilization chart (sorted descending for visual clarity)
    utilization_by_employee = [
        {
            "id": e["id"],
            "name": e["name"],
            "short_name": e["name"].split()[0] + " " + e["name"].split()[-1][0] + ".",
            "department": e["department"],
            "utilization": e["workload_utilization"],
            "assigned_workload": e["assigned_workload"],
            "estimated_capacity": e["estimated_capacity"],
            "risk_level": e["risk_level"],
            "overdue_tasks": e["overdue_tasks"],
        }
        for e in sorted(emp_metrics, key=lambda x: x["workload_utilization"], reverse=True)
    ]

    # Department comparison chart
    department_comparison = [
        {
            "department": d["department"],
            "avg_utilization": d["avg_utilization"],
            "total_assigned_hours": d["total_assigned_hours"],
            "total_capacity_hours": d["total_capacity_hours"],
            "overdue_tasks": d["overdue_tasks"],
            "pending_tasks": d["pending_tasks"],
            "completed_tasks": d["completed_tasks"],
            "employee_count": d["employee_count"],
            "high_risk_count": d["high_risk_count"],
            "std_utilization": d["std_utilization"],
            "status": d["status"],
        }
        for d in dept_metrics
    ]

    # Overdue tasks breakdown by department & priority
    overdue_by_priority = []
    for prio in ["Critical", "High", "Medium", "Low"]:
        cnt = sum(1 for t in tasks if t["status"] == "overdue" and t["priority"] == prio)
        hrs = round(
            sum(
                float(t["estimated_hours"])
                for t in tasks
                if t["status"] == "overdue" and t["priority"] == prio
            ),
            1,
        )
        overdue_by_priority.append({"priority": prio, "count": cnt, "hours": hrs})

    # Actionable executive alerts
    alerts = []
    for d in analysis["understaffed_departments"]:
        alerts.append(
            {
                "severity": "critical" if d["avg_utilization"] >= 100 else "high",
                "title": f"{d['department']} Capacity Strain ({d['avg_utilization']}%)",
                "detail": (
                    f"{d['exceeding_capacity_count']} of {d['employee_count']} employees exceed 100% capacity "
                    f"with {d['overdue_tasks']} overdue tasks."
                ),
                "department": d["department"],
            }
        )
    for d in analysis["uneven_distribution"]:
        if d["imbalance_level"] == "High" and not any(
            a["department"] == d["department"] for a in alerts
        ):
            alerts.append(
                {
                    "severity": "moderate",
                    "title": f"{d['department']} Workload Imbalance ({d['utilization_spread']}% spread)",
                    "detail": (
                        f"Utilization ranges from {d['min_utilization']}% to {d['max_utilization']}% "
                        f"with {d['available_employees']} available teammates ready to absorb tasks."
                    ),
                    "department": d["department"],
                }
            )

    return {
        "kpis": {
            "total_employees": total_employees,
            "available_employees": available_employees,
            "avg_workload_utilization": avg_utilization,
            "high_risk_employees": high_risk_count,
            "critical_risk_employees": critical_count,
            "total_overdue_tasks": total_overdue,
            "total_assigned_hours": total_assigned_hours,
            "total_capacity_hours": total_capacity_hours,
            "workforce_health_score": analysis["summary"]["workforce_health_score"],
        },
        "department_comparison": department_comparison,
        "risk_overview": risk_overview,
        "workload_distribution": workload_distribution,
        "utilization_by_employee": utilization_by_employee,
        "overdue_visualization": {
            "by_department": analysis["overdue_analysis"]["by_department"],
            "by_priority": overdue_by_priority,
            "total_overdue_tasks": total_overdue,
            "total_overdue_hours": analysis["overdue_analysis"]["total_overdue_hours"],
        },
        "top_overloaded_employees": utilization_by_employee[:6],
        "alerts": alerts[:5],
    }
