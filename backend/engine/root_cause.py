import json
import math
from typing import Any, Dict, List, Optional, Tuple, Union

import httpx
import pandas as pd

from backend.config import DEPARTMENTS
from backend.database import (
    fetch_all_employees,
    fetch_all_tasks,
    fetch_department_demand_history,
    get_settings,
)
from backend.engine.ai_insights import (
    _get_active_api_key,
    _get_active_model,
    get_ai_provider_status,
)
from backend.engine.workload import (
    compute_department_metrics,
    compute_employee_metrics,
    compute_redistribution_suggestions,
)


def get_department_catalog() -> List[Dict[str, Any]]:
    """Returns canonical department IDs (1..N) and slugs mapped to department names."""
    catalog = []
    for idx, name in enumerate(DEPARTMENTS, start=1):
        catalog.append(
            {
                "id": idx,
                "slug": name.lower().replace(" ", "-"),
                "name": name,
            }
        )
    return catalog


def resolve_department(
    department_id: Optional[Union[int, str]] = None,
    department: Optional[str] = None,
) -> Optional[Tuple[int, str]]:
    """
    Resolves either a numeric department_id (1..4), a slug ('human-resources'),
    or a department name ('Engineering') into (department_id, canonical_name).
    """
    catalog = get_department_catalog()
    raw = department if department is not None else department_id
    if raw is None:
        return None

    if isinstance(raw, int):
        for item in catalog:
            if item["id"] == raw:
                return item["id"], item["name"]
        return None

    text = str(raw).strip()
    if text.isdigit():
        num = int(text)
        for item in catalog:
            if item["id"] == num:
                return item["id"], item["name"]

    low = text.lower()
    for item in catalog:
        if item["name"].lower() == low or item["slug"] == low:
            return item["id"], item["name"]
    return None


def _impact_from_score(score: float) -> str:
    if score >= 75:
        return "Critical"
    if score >= 50:
        return "High"
    if score >= 28:
        return "Moderate"
    return "Low"


def _safe_float(val: Any, digits: int = 1) -> float:
    if val is None or (isinstance(val, float) and math.isnan(val)):
        return 0.0
    return round(float(val), digits)


def detect_department_root_causes(
    department_name: str,
    department_id: int,
) -> Dict[str, Any]:
    """
    Python + Pandas Root Cause Detection Engine.
    Examines 8 operational dimensions directly from SQLite workforce data:
      1. Available capacity vs actual demand
      2. Recruitment demand & incoming requests
      3. Available employees vs total employees
      4. Employee workload distribution (variance / spread / concentration)
      5. Pending and overdue tasks accumulation
      6. Assigned tasks vs completed tasks (throughput / completion rate)
      7. Average task completion time vs estimates
      8. Multi-week department workload trends
    """
    settings = get_settings()
    employees = fetch_all_employees()
    tasks = fetch_all_tasks()
    emp_metrics = compute_employee_metrics(employees, tasks, settings)
    dept_metrics_list = compute_department_metrics(emp_metrics, settings)
    redistributions = compute_redistribution_suggestions(emp_metrics, tasks, settings)

    dept_summary = next(
        (d for d in dept_metrics_list if d["department"] == department_name),
        None,
    )
    if not dept_summary:
        raise ValueError(f"No workforce data found for department '{department_name}'.")

    dept_emps = sorted(
        [e for e in emp_metrics if e["department"] == department_name],
        key=lambda x: x["workload_utilization"],
        reverse=True,
    )
    dept_emp_ids = {e["id"] for e in dept_emps}
    dept_tasks = [t for t in tasks if t["employee_id"] in dept_emp_ids]
    dept_redist = [r for r in redistributions if r["department"] == department_name]

    # Pandas DataFrames for rigorous analysis
    emp_df = pd.DataFrame(dept_emps)
    task_df = pd.DataFrame(dept_tasks) if dept_tasks else pd.DataFrame()

    total_emp = int(len(emp_df))
    available_emp = int(emp_df["is_available"].sum())
    overloaded_emp = int(emp_df["exceeds_capacity"].sum())
    high_risk_emp = int(emp_df["risk_level"].isin(["High", "Critical"]).sum())
    critical_emp = int((emp_df["risk_level"] == "Critical").sum())
    availability_ratio_pct = round((available_emp / total_emp) * 100.0, 1) if total_emp else 0.0

    total_capacity = _safe_float(emp_df["estimated_capacity"].sum())
    actual_demand = _safe_float(emp_df["assigned_workload"].sum())
    demand_to_capacity_pct = (
        round((actual_demand / total_capacity) * 100.0, 1) if total_capacity > 0 else 0.0
    )
    sustainable_capacity = round(total_capacity * 0.85, 1)
    sustainable_gap = round(max(0.0, actual_demand - sustainable_capacity), 1)
    raw_deficit = round(max(0.0, actual_demand - total_capacity), 1)

    assigned_tasks = int(len(task_df))
    if not task_df.empty:
        completed_df = task_df[task_df["status"] == "completed"]
        pending_df = task_df[task_df["status"].isin(["pending", "in_progress"])]
        overdue_df = task_df[task_df["status"] == "overdue"]

        completed_tasks = int(len(completed_df))
        pending_tasks = int(len(pending_df))
        overdue_tasks = int(len(overdue_df))
        overdue_hours = _safe_float(overdue_df["estimated_hours"].sum())
        pending_hours = _safe_float(pending_df["estimated_hours"].sum())

        if not completed_df.empty:
            comp_series = completed_df["completion_hours"].fillna(completed_df["estimated_hours"])
            avg_comp_time = _safe_float(comp_series.mean())
            avg_est_time_completed = _safe_float(completed_df["estimated_hours"].mean())
        else:
            avg_comp_time = 0.0
            avg_est_time_completed = 0.0
    else:
        completed_tasks = pending_tasks = overdue_tasks = 0
        overdue_hours = pending_hours = avg_comp_time = avg_est_time_completed = 0.0

    completion_rate_pct = (
        round((completed_tasks / assigned_tasks) * 100.0, 1) if assigned_tasks > 0 else 0.0
    )
    overdue_rate_pct = (
        round((overdue_tasks / assigned_tasks) * 100.0, 1) if assigned_tasks > 0 else 0.0
    )
    completion_overrun_pct = (
        round(((avg_comp_time - avg_est_time_completed) / avg_est_time_completed) * 100.0, 1)
        if avg_est_time_completed > 0
        else 0.0
    )

    # Historical trends & incoming/recruitment demand from SQLite + dynamic current week
    hist_rows = fetch_department_demand_history(department_name)
    hist_df = pd.DataFrame(hist_rows) if hist_rows else pd.DataFrame()

    if not hist_df.empty:
        baseline_requests = int(hist_df.iloc[0]["incoming_requests"])
        prev_week_requests = int(hist_df.iloc[-1]["incoming_requests"])
        recruitment_openings = int(hist_df.iloc[-1]["recruitment_openings"])
        baseline_util = float(hist_df.iloc[0]["avg_utilization"])
    else:
        baseline_requests = max(1, assigned_tasks)
        prev_week_requests = assigned_tasks
        recruitment_openings = dept_summary["recommended_hires"]
        baseline_util = dept_summary["avg_utilization"]

    # Current incoming requests = live active tasks + newly completed tasks this cycle
    current_incoming_requests = max(assigned_tasks, pending_tasks + overdue_tasks + completed_tasks)
    demand_growth_pct = (
        round(((current_incoming_requests - baseline_requests) / baseline_requests) * 100.0, 1)
        if baseline_requests > 0
        else 0.0
    )

    # Build 6-week trend series ending with LIVE calculated current week
    workload_trend: List[Dict[str, Any]] = []
    for row in hist_rows:
        workload_trend.append(
            {
                "week": row["week_label"],
                "utilization": _safe_float(row["avg_utilization"]),
                "incoming_requests": int(row["incoming_requests"]),
                "recruitment_openings": int(row["recruitment_openings"]),
                "overdue_tasks": int(row["overdue_tasks"]),
                "avg_completion_hours": _safe_float(row["avg_completion_hours"]),
            }
        )
    workload_trend.append(
        {
            "week": "Current",
            "utilization": dept_summary["avg_utilization"],
            "incoming_requests": current_incoming_requests,
            "recruitment_openings": recruitment_openings,
            "overdue_tasks": overdue_tasks,
            "avg_completion_hours": avg_comp_time if avg_comp_time > 0 else (
                _safe_float(hist_df.iloc[-1]["avg_completion_hours"]) if not hist_df.empty else 0.0
            ),
        }
    )

    trend_delta_pct = round(dept_summary["avg_utilization"] - baseline_util, 1)
    top_emp = dept_emps[0]
    bottom_emp = dept_emps[-1]
    top2_share_pct = (
        round(
            (sum(e["assigned_workload"] for e in dept_emps[:2]) / actual_demand) * 100.0,
            1,
        )
        if actual_demand > 0 and len(dept_emps) >= 2
        else 0.0
    )

    # ======================== 8 DATA-BACKED ROOT CAUSE DETECTORS ========================
    causes: List[Dict[str, Any]] = []

    # Factor 1: Available Capacity vs Actual Demand
    cap_score = 0.0
    if demand_to_capacity_pct > 100.0:
        cap_score = min(98.0, 72.0 + (demand_to_capacity_pct - 100.0) * 1.6)
    elif demand_to_capacity_pct >= 88.0:
        cap_score = 52.0 + (demand_to_capacity_pct - 88.0) * 1.6
    elif demand_to_capacity_pct >= 78.0:
        cap_score = 32.0 + (demand_to_capacity_pct - 78.0) * 1.8
    else:
        cap_score = max(10.0, demand_to_capacity_pct * 0.35)
    cap_score = round(cap_score, 1)
    causes.append(
        {
            "id": "capacity_deficit",
            "factor": "Capacity vs. Demand Imbalance",
            "category": "Capacity & Staffing",
            "contribution_score": cap_score,
            "impact_level": _impact_from_score(cap_score),
            "summary": (
                f"{department_name} carries {actual_demand}h of active workload against {total_capacity}h "
                f"total capacity ({demand_to_capacity_pct}% demand-to-capacity ratio), "
                + (
                    f"creating a raw deficit of {raw_deficit}h and a {sustainable_gap}h gap above the 85% sustainable ceiling."
                    if raw_deficit > 0
                    else f"sitting {sustainable_gap}h above the 85% sustainable ceiling ({sustainable_capacity}h)."
                    if sustainable_gap > 0
                    else f"remaining within sustainable capacity ({round(total_capacity - actual_demand, 1)}h headroom)."
                )
            ),
            "evidence": [
                f"Active demand: {actual_demand}h vs. total weekly capacity: {total_capacity}h ({demand_to_capacity_pct}%).",
                f"{overloaded_emp} of {total_emp} employees exceed 100% individual capacity ({critical_emp} at Critical >110%).",
                f"Sustainable capacity target (85%): {sustainable_capacity}h (gap: {sustainable_gap}h).",
            ],
            "key_metrics": {
                "actual_demand_hours": actual_demand,
                "total_capacity_hours": total_capacity,
                "demand_to_capacity_pct": demand_to_capacity_pct,
                "sustainable_gap_hours": sustainable_gap,
            },
        }
    )

    # Factor 2: Recruitment Demand & Incoming Requests Surge
    req_score = min(
        95.0,
        max(
            12.0,
            max(0.0, demand_growth_pct) * 0.95 + recruitment_openings * 5.2,
        ),
    )
    req_score = round(req_score, 1)
    causes.append(
        {
            "id": "demand_and_recruitment_surge",
            "factor": "Incoming Requests & Recruitment Demand Pressure",
            "category": "Demand & Hiring",
            "contribution_score": req_score,
            "impact_level": _impact_from_score(req_score),
            "summary": (
                f"Incoming workload volume grew {demand_growth_pct:+.1f}% over the past 5 weeks "
                f"({baseline_requests} → {current_incoming_requests} work items), compounded by "
                f"{recruitment_openings} open hiring requisition(s) straining team throughput."
            ),
            "evidence": [
                f"5-week incoming request volume shifted from {baseline_requests} to {current_incoming_requests} ({demand_growth_pct:+.1f}%).",
                f"{recruitment_openings} open recruitment requisition(s) currently active in pipeline.",
                f"Prior-week request baseline was {prev_week_requests} vs. {current_incoming_requests} current active/cycle tasks.",
            ],
            "key_metrics": {
                "baseline_requests": baseline_requests,
                "current_incoming_requests": current_incoming_requests,
                "demand_growth_pct": demand_growth_pct,
                "recruitment_openings": recruitment_openings,
            },
        }
    )

    # Factor 3: Uneven Employee Workload Distribution
    spread = dept_summary["utilization_spread"]
    std_u = dept_summary["std_utilization"]
    dist_score = min(96.0, round(std_u * 2.1 + max(0.0, spread - 25.0) * 0.65, 1))
    causes.append(
        {
            "id": "uneven_distribution",
            "factor": "Uneven Workload Distribution Across Team",
            "category": "Allocation Balance",
            "contribution_score": dist_score,
            "impact_level": _impact_from_score(dist_score),
            "summary": (
                f"Workload varies by {spread} percentage points across {department_name} "
                f"({bottom_emp['name']} at {bottom_emp['workload_utilization']}% vs. "
                f"{top_emp['name']} at {top_emp['workload_utilization']}%, σ = {std_u}%). "
                f"The top 2 contributors absorb {top2_share_pct}% of all department hours."
            ),
            "evidence": [
                f"Highest loaded: {top_emp['name']} ({top_emp['role']}) at {top_emp['workload_utilization']}% ({top_emp['assigned_workload']}h / {top_emp['estimated_capacity']}h).",
                f"Lowest loaded: {bottom_emp['name']} ({bottom_emp['role']}) at {bottom_emp['workload_utilization']}% ({bottom_emp['assigned_workload']}h / {bottom_emp['estimated_capacity']}h).",
                f"Department standard deviation is {std_u}% with {len(dept_redist)} immediately feasible task transfer(s).",
            ],
            "key_metrics": {
                "std_utilization": std_u,
                "utilization_spread": spread,
                "top2_share_pct": top2_share_pct,
            },
        }
    )

    # Factor 4: Pending & Overdue Tasks Accumulation
    overdue_score = min(
        96.0,
        round(overdue_tasks * 10.5 + overdue_rate_pct * 1.4 + (overdue_hours / max(1.0, total_capacity)) * 120.0, 1),
    )
    overdue_names = [
        f"{e['name']} ({e['overdue_tasks']})"
        for e in dept_emps
        if e["overdue_tasks"] > 0
    ]
    causes.append(
        {
            "id": "overdue_backlog",
            "factor": "Overdue & Pending Task Backlog Accumulation",
            "category": "Execution Delays",
            "contribution_score": overdue_score,
            "impact_level": _impact_from_score(overdue_score),
            "summary": (
                f"{overdue_tasks} overdue tasks ({overdue_hours}h, {overdue_rate_pct}% of all tasks) and "
                f"{pending_tasks} pending/in-progress tasks ({pending_hours}h) are compounding current weekly load."
            ),
            "evidence": [
                f"Overdue backlog: {overdue_tasks} tasks totaling {overdue_hours}h ({round((overdue_hours / max(1.0, actual_demand)) * 100.0, 1)}% of active workload).",
                f"Pending / In-Progress queue: {pending_tasks} tasks totaling {pending_hours}h.",
                (
                    f"Affected employees: {', '.join(overdue_names[:4])}."
                    if overdue_names
                    else "No employees currently have overdue deliverables."
                ),
            ],
            "key_metrics": {
                "overdue_tasks": overdue_tasks,
                "overdue_hours": overdue_hours,
                "pending_tasks": pending_tasks,
                "overdue_rate_pct": overdue_rate_pct,
            },
        }
    )

    # Factor 5: Available Employees vs Total Employees Buffer
    avail_score = round(min(92.0, max(10.0, (100.0 - availability_ratio_pct) * 0.85)), 1)
    if overloaded_emp == 0 and high_risk_emp == 0:
        avail_score = min(avail_score, 25.0)
    avail_names = [f"{e['name']} ({e['workload_utilization']}%)" for e in dept_emps if e["is_available"]]
    causes.append(
        {
            "id": "low_staff_availability",
            "factor": "Limited Available Staff Capacity Buffer",
            "category": "Workforce Availability",
            "contribution_score": avail_score,
            "impact_level": _impact_from_score(avail_score),
            "summary": (
                f"Only {available_emp} of {total_emp} employees ({availability_ratio_pct}%) sit below 70% utilization, "
                f"while {high_risk_emp} ({round((high_risk_emp / total_emp) * 100.0, 1)}%) are at High or Critical risk."
            ),
            "evidence": [
                f"Available (<70% util): {available_emp}/{total_emp} employees ({availability_ratio_pct}%).",
                f"High/Critical risk (>=90% util): {high_risk_emp}/{total_emp} employees.",
                (
                    f"Available teammates for absorption: {', '.join(avail_names)}."
                    if avail_names
                    else "Zero employees currently under 70% utilization to absorb overflow."
                ),
            ],
            "key_metrics": {
                "available_employees": available_emp,
                "total_employees": total_emp,
                "availability_ratio_pct": availability_ratio_pct,
                "high_risk_employees": high_risk_emp,
            },
        }
    )

    # Factor 6: Assigned vs Completed Tasks Throughput
    throughput_gap = max(0.0, 35.0 - completion_rate_pct)
    throughput_score = round(min(85.0, max(15.0, 22.0 + throughput_gap * 2.2 + overdue_tasks * 3.0)), 1)
    causes.append(
        {
            "id": "completion_throughput_lag",
            "factor": "Task Completion Throughput Lag",
            "category": "Delivery Velocity",
            "contribution_score": throughput_score,
            "impact_level": _impact_from_score(throughput_score),
            "summary": (
                f"Only {completed_tasks} of {assigned_tasks} tracked tasks ({completion_rate_pct}%) have reached completion, "
                f"leaving {pending_tasks + overdue_tasks} active deliverables competing for weekly hours."
            ),
            "evidence": [
                f"Completed vs. Assigned: {completed_tasks} completed out of {assigned_tasks} total tasks ({completion_rate_pct}%).",
                f"Active WIP ratio: {pending_tasks + overdue_tasks} unfinished tasks ({round(((pending_tasks + overdue_tasks) / max(1, assigned_tasks)) * 100.0, 1)}%).",
            ],
            "key_metrics": {
                "assigned_tasks": assigned_tasks,
                "completed_tasks": completed_tasks,
                "completion_rate_pct": completion_rate_pct,
            },
        }
    )

    # Factor 7: Average Task Completion Time Overrun
    comp_score = round(min(88.0, max(12.0, 20.0 + max(0.0, completion_overrun_pct) * 2.1)), 1)
    causes.append(
        {
            "id": "completion_time_overrun",
            "factor": "Elevated Task Completion Time vs. Estimates",
            "category": "Execution Efficiency",
            "contribution_score": comp_score,
            "impact_level": _impact_from_score(comp_score),
            "summary": (
                f"Completed tasks average {avg_comp_time}h actual completion time vs. {avg_est_time_completed}h estimated "
                f"({completion_overrun_pct:+.1f}% variance), indicating scoping overrun or context-switching drag."
            ),
            "evidence": [
                f"Average actual completion time: {avg_comp_time}h across {completed_tasks} completed deliverables.",
                f"Average original estimate on completed tasks: {avg_est_time_completed}h ({completion_overrun_pct:+.1f}% overrun).",
            ],
            "key_metrics": {
                "avg_completion_time_hours": avg_comp_time,
                "avg_estimated_time_hours": avg_est_time_completed,
                "completion_overrun_pct": completion_overrun_pct,
            },
        }
    )

    # Factor 8: Upward Multi-Week Workload Trend
    trend_score = round(min(92.0, max(12.0, 18.0 + max(0.0, trend_delta_pct) * 2.6)), 1)
    causes.append(
        {
            "id": "upward_workload_trend",
            "factor": "Sustained Upward Workload Trajectory",
            "category": "Trend Dynamics",
            "contribution_score": trend_score,
            "impact_level": _impact_from_score(trend_score),
            "summary": (
                f"Department utilization climbed {trend_delta_pct:+.1f} percentage points over the last 6 weeks "
                f"(from {baseline_util}% to {dept_summary['avg_utilization']}%), signaling structural load buildup rather than a one-week spike."
            ),
            "evidence": [
                f"6-week utilization trend: {baseline_util}% (5w ago) → {dept_summary['avg_utilization']}% (Current), delta {trend_delta_pct:+.1f} pts.",
                f"Overdue tasks over same period moved from {hist_rows[0]['overdue_tasks'] if hist_rows else 0} to {overdue_tasks}.",
            ],
            "key_metrics": {
                "baseline_utilization": baseline_util,
                "current_utilization": dept_summary["avg_utilization"],
                "trend_delta_pct": trend_delta_pct,
            },
        }
    )

    # Rank contributing factors by deterministic contribution score
    causes.sort(key=lambda c: c["contribution_score"], reverse=True)

    department_metrics = {
        "department_id": department_id,
        "department": department_name,
        "status": dept_summary["status"],
        "avg_utilization": dept_summary["avg_utilization"],
        "weighted_utilization": dept_summary["weighted_utilization"],
        "total_employees": total_emp,
        "available_employees": available_emp,
        "overloaded_employees_count": overloaded_emp,
        "high_risk_count": high_risk_emp,
        "critical_risk_count": critical_emp,
        "availability_ratio_pct": availability_ratio_pct,
        "total_capacity_hours": total_capacity,
        "actual_demand_hours": actual_demand,
        "demand_to_capacity_ratio_pct": demand_to_capacity_pct,
        "raw_deficit_hours": raw_deficit,
        "sustainable_gap_hours": sustainable_gap,
        "recommended_hires": dept_summary["recommended_hires"],
        "std_utilization": std_u,
        "min_utilization": dept_summary["min_utilization"],
        "max_utilization": dept_summary["max_utilization"],
        "utilization_spread": spread,
        "imbalance_level": dept_summary["imbalance_level"],
        "assigned_tasks": assigned_tasks,
        "completed_tasks": completed_tasks,
        "pending_tasks": pending_tasks,
        "overdue_tasks": overdue_tasks,
        "overdue_hours": overdue_hours,
        "pending_hours": pending_hours,
        "completion_rate_pct": completion_rate_pct,
        "overdue_rate_pct": overdue_rate_pct,
        "avg_completion_time_hours": avg_comp_time,
        "avg_estimated_time_hours": avg_est_time_completed,
        "completion_overrun_pct": completion_overrun_pct,
        "recruitment_openings": recruitment_openings,
        "incoming_requests_baseline": baseline_requests,
        "incoming_requests_current": current_incoming_requests,
        "demand_growth_pct": demand_growth_pct,
        "trend_delta_pct": trend_delta_pct,
        "workload_trend": workload_trend,
        "employees": dept_emps,
        "redistribution_candidates": dept_redist,
    }

    return {
        "department_metrics": department_metrics,
        "root_causes": causes,
    }


def _synthesize_deterministic_root_cause_report(
    metrics: Dict[str, Any],
    causes: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Deterministic fallback synthesizer when Gemini API is unavailable.
    100% grounded in the Pandas-computed department metrics and detected root causes.
    """
    dept = metrics["department"]
    util = metrics["avg_utilization"]
    top_causes = causes[:3]
    primary_names = ", ".join(c["factor"].lower() for c in top_causes[:2])

    # 1. AI Explanation
    if util >= 100.0:
        severity_phrase = "is experiencing critical workload overload"
    elif util >= 85.0:
        severity_phrase = "is under elevated capacity strain"
    elif metrics["imbalance_level"] == "High":
        severity_phrase = "shows healthy average utilization on paper but suffers from severe internal workload imbalance"
    else:
        severity_phrase = "is operating within overall capacity with localized pressure points"

    ai_explanation = (
        f"{dept} {severity_phrase} at {util}% average workload utilization "
        f"({metrics['actual_demand_hours']}h active demand against {metrics['total_capacity_hours']}h weekly capacity). "
        f"Data investigation identifies {primary_names} as the primary drivers. "
        f"Over the last 6 weeks, utilization shifted {metrics['trend_delta_pct']:+.1f} percentage points alongside "
        f"{metrics['demand_growth_pct']:+.1f}% growth in incoming requests ({metrics['incoming_requests_baseline']} → "
        f"{metrics['incoming_requests_current']}) and {metrics['recruitment_openings']} open hiring requisition(s). "
        f"Currently, {metrics['overloaded_employees_count']} of {metrics['total_employees']} employees exceed 100% capacity, "
        f"{metrics['overdue_tasks']} tasks ({metrics['overdue_hours']}h) are overdue, and workload spreads "
        f"{metrics['utilization_spread']} percentage points across the team (σ = {metrics['std_utilization']}%)."
    )

    # 2. Supporting evidence
    supporting_evidence = [
        f"Demand vs. Capacity: {metrics['actual_demand_hours']}h active workload vs. {metrics['total_capacity_hours']}h total capacity ({metrics['demand_to_capacity_ratio_pct']}%).",
        f"Staff Buffer: Only {metrics['available_employees']} of {metrics['total_employees']} employees ({metrics['availability_ratio_pct']}%) remain below 70% utilization while {metrics['high_risk_count']} are at High/Critical risk.",
        f"Task Velocity & Backlog: {metrics['completed_tasks']}/{metrics['assigned_tasks']} tasks completed ({metrics['completion_rate_pct']}%), with {metrics['pending_tasks']} pending ({metrics['pending_hours']}h) and {metrics['overdue_tasks']} overdue ({metrics['overdue_hours']}h).",
        f"Completion Efficiency: Completed tasks average {metrics['avg_completion_time_hours']}h vs. {metrics['avg_estimated_time_hours']}h estimated ({metrics['completion_overrun_pct']:+.1f}% variance).",
        f"Demand & Trend: Incoming requests increased {metrics['demand_growth_pct']:+.1f}% over 5 weeks with {metrics['recruitment_openings']} open requisition(s), pushing utilization {metrics['trend_delta_pct']:+.1f} pts.",
    ]

    # 3. Business impact
    business_impact = [
        {
            "dimension": "Delivery & SLA Risk",
            "level": "Critical" if metrics["overdue_tasks"] >= 4 else "High" if metrics["overdue_tasks"] >= 2 else "Moderate",
            "detail": (
                f"{metrics['overdue_tasks']} overdue deliverables ({metrics['overdue_hours']}h) and a "
                f"{metrics['completion_overrun_pct']:+.1f}% completion-time overrun threaten downstream commitments and stakeholder SLAs."
            ),
        },
        {
            "dimension": "Burnout & Attrition Exposure",
            "level": "Critical" if metrics["critical_risk_count"] >= 2 else "High" if metrics["high_risk_count"] >= 2 else "Moderate",
            "detail": (
                f"{metrics['high_risk_count']} employee(s) operate at or above 90% utilization "
                f"({metrics['critical_risk_count']} above 110%), elevating fatigue and regrettable turnover risk among senior staff."
            ),
        },
        {
            "dimension": "Operational Efficiency & Cost",
            "level": "High" if metrics["utilization_spread"] >= 45 else "Moderate",
            "detail": (
                f"A {metrics['utilization_spread']}% intra-department spread leaves {metrics['available_employees']} teammate(s) "
                f"underutilized while overloaded contributors accumulate context-switching overhead."
            ),
        },
    ]

    # 4. Recommended interventions
    interventions: List[Dict[str, Any]] = []
    redist = metrics.get("redistribution_candidates", [])
    if redist:
        top_r = redist[0]
        total_hrs = round(sum(r["estimated_hours"] for r in redist[:3]), 1)
        interventions.append(
            {
                "priority": "Critical" if util >= 95 else "High",
                "action": f"Rebalance {min(3, len(redist))} Active Task(s) ({total_hrs}h) Within {dept}",
                "rationale": (
                    f"Workload spread is {metrics['utilization_spread']}% (σ = {metrics['std_utilization']}%). "
                    f"Starting with '{top_r['task_title']}' ({top_r['estimated_hours']}h) from {top_r['from_employee_name']} "
                    f"({top_r['from_utilization_before']}%) to {top_r['to_employee_name']} ({top_r['to_utilization_before']}%) "
                    f"relieves peak strain immediately."
                ),
                "owner": f"{dept} Manager & HRBP",
                "timeframe": "Immediate (24–48 hours)",
                "expected_impact": f"Drops {top_r['from_employee_name']} to {top_r['from_utilization_after']}% with zero added hiring cost.",
            }
        )

    if metrics["overdue_tasks"] > 0:
        interventions.append(
            {
                "priority": "Critical" if metrics["overdue_tasks"] >= 4 else "High",
                "action": f"Triage & Clear {metrics['overdue_tasks']} Overdue Deliverables ({metrics['overdue_hours']}h)",
                "rationale": (
                    f"Overdue work accounts for {round((metrics['overdue_hours'] / max(1.0, metrics['actual_demand_hours'])) * 100.0, 1)}% "
                    f"of active department load and compounds weekly slippage."
                ),
                "owner": f"{dept} Lead",
                "timeframe": "This Week (3–5 days)",
                "expected_impact": f"Recovers up to {metrics['overdue_hours']}h of stalled capacity and stabilizes SLA adherence.",
            }
        )

    if metrics["recommended_hires"] > 0 or metrics["raw_deficit_hours"] > 0 or metrics["recruitment_openings"] >= 3:
        fte = max(1, metrics["recommended_hires"])
        interventions.append(
            {
                "priority": "Critical" if util >= 100 else "High",
                "action": f"Accelerate {dept} Hiring (+{fte} FTE) & Interim Contractor Support",
                "rationale": (
                    f"Active demand ({metrics['actual_demand_hours']}h) exceeds sustainable 85% capacity by "
                    f"{metrics['sustainable_gap_hours']}h alongside {metrics['recruitment_openings']} open req(s)."
                ),
                "owner": "VP People & Talent Acquisition",
                "timeframe": "Near-Term (2–4 weeks)",
                "expected_impact": f"Reduces {dept} average utilization from {util}% toward ~82–85% sustainable target.",
            }
        )

    if metrics["completion_overrun_pct"] >= 10.0:
        interventions.append(
            {
                "priority": "Medium",
                "action": "Recalibrate Sprint Estimation & Enforce WIP Caps",
                "rationale": (
                    f"Tasks take {metrics['completion_overrun_pct']:+.1f}% longer than estimated "
                    f"({metrics['avg_completion_time_hours']}h actual vs. {metrics['avg_estimated_time_hours']}h est.), "
                    f"causing recurring over-commitment."
                ),
                "owner": f"{dept} Operations Lead",
                "timeframe": "Next Planning Cycle (1–2 weeks)",
                "expected_impact": "Improves capacity forecast accuracy by 15–20% and prevents hidden overload.",
            }
        )

    interventions.append(
        {
            "priority": "Medium",
            "action": "Institute Weekly Intake Prioritization & Capacity Gate",
            "rationale": (
                f"Incoming requests rose {metrics['demand_growth_pct']:+.1f}% over 5 weeks "
                f"({metrics['incoming_requests_baseline']} → {metrics['incoming_requests_current']}). "
                f"New intake should require deprioritizing lower-impact work when utilization exceeds 90%."
            ),
            "owner": f"{dept} Leadership & HR Analytics",
            "timeframe": "Ongoing Weekly Cadence",
            "expected_impact": "Prevents recurring multi-week utilization creep above 90%.",
        }
    )

    investigation_report = {
        "headline": f"{dept} Operating at {util}% Utilization — Primary Driver: {top_causes[0]['factor']}",
        "risk_posture": (
            "Critical" if util > 105 or metrics["critical_risk_count"] >= 2
            else "High" if util >= 90 or metrics["high_risk_count"] >= 2
            else "Moderate" if metrics["imbalance_level"] == "High" or util >= 75
            else "Healthy"
        ),
        "primary_root_cause": top_causes[0]["factor"],
        "secondary_root_cause": top_causes[1]["factor"] if len(top_causes) > 1 else None,
        "verdict": (
            f"Immediate intervention required in {dept}: combine targeted task redistribution with "
            f"{'headcount/contractor expansion' if metrics['recommended_hires'] > 0 else 'backlog triage and intake governance'}."
            if util >= 90 or metrics["high_risk_count"] >= 2
            else f"{dept} overall capacity is stable, but targeted smoothing across uneven individual assignments will improve resilience."
        ),
    }

    return {
        "ai_explanation": ai_explanation,
        "supporting_evidence": supporting_evidence,
        "business_impact": business_impact,
        "recommended_interventions": interventions,
        "investigation_report": investigation_report,
    }


def _call_gemini_root_cause(
    metrics: Dict[str, Any],
    causes: List[Dict[str, Any]],
    fallback: Dict[str, Any],
) -> Optional[Dict[str, Any]]:
    api_key = _get_active_api_key()
    if not api_key:
        return None

    model = _get_active_model()
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )

    compact_snapshot = {
        "department": metrics["department"],
        "status": metrics["status"],
        "avg_utilization": metrics["avg_utilization"],
        "total_employees": metrics["total_employees"],
        "available_employees": metrics["available_employees"],
        "overloaded_employees_count": metrics["overloaded_employees_count"],
        "high_risk_count": metrics["high_risk_count"],
        "total_capacity_hours": metrics["total_capacity_hours"],
        "actual_demand_hours": metrics["actual_demand_hours"],
        "demand_to_capacity_ratio_pct": metrics["demand_to_capacity_ratio_pct"],
        "sustainable_gap_hours": metrics["sustainable_gap_hours"],
        "assigned_tasks": metrics["assigned_tasks"],
        "completed_tasks": metrics["completed_tasks"],
        "pending_tasks": metrics["pending_tasks"],
        "overdue_tasks": metrics["overdue_tasks"],
        "overdue_hours": metrics["overdue_hours"],
        "avg_completion_time_hours": metrics["avg_completion_time_hours"],
        "avg_estimated_time_hours": metrics["avg_estimated_time_hours"],
        "completion_overrun_pct": metrics["completion_overrun_pct"],
        "recruitment_openings": metrics["recruitment_openings"],
        "demand_growth_pct": metrics["demand_growth_pct"],
        "trend_delta_pct": metrics["trend_delta_pct"],
        "std_utilization": metrics["std_utilization"],
        "utilization_spread": metrics["utilization_spread"],
        "top_employees": [
            {
                "name": e["name"],
                "role": e["role"],
                "utilization": e["workload_utilization"],
                "overdue_tasks": e["overdue_tasks"],
                "risk_level": e["risk_level"],
            }
            for e in metrics["employees"]
        ],
        "detected_root_causes": causes,
        "redistribution_candidates": metrics["redistribution_candidates"][:4],
    }

    prompt = (
        "You are a Senior Workforce Analytics & Organizational Operations AI Investigator.\n"
        "Analyze the structured department metrics and Python-detected root causes below and return ONLY valid JSON.\n"
        "Every claim MUST cite exact metrics, percentages, hours, and employee names from the provided data. "
        "Do NOT invent statistics or generic advice.\n\n"
        "Required JSON schema:\n"
        "{\n"
        '  "ai_explanation": "Clear 3-4 sentence executive root-cause explanation grounded in exact metrics.",\n'
        '  "supporting_evidence": ["4-5 concise data-backed evidence strings citing real metrics"],\n'
        '  "business_impact": [{"dimension": "string", "level": "Critical|High|Moderate|Low", "detail": "string"}],\n'
        '  "recommended_interventions": [{"priority": "Critical|High|Medium", "action": "string", "rationale": "string", "owner": "string", "timeframe": "string", "expected_impact": "string"}],\n'
        '  "investigation_report": {"headline": "string", "risk_posture": "Critical|High|Moderate|Healthy", "primary_root_cause": "string", "secondary_root_cause": "string", "verdict": "string"}\n'
        "}\n\n"
        f"LIVE DEPARTMENT INVESTIGATION DATA:\n{json.dumps(compact_snapshot, indent=2)}"
    )

    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }

    try:
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()

        text = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)

        required = [
            "ai_explanation",
            "supporting_evidence",
            "business_impact",
            "recommended_interventions",
            "investigation_report",
        ]
        if not all(k in parsed for k in required):
            return None
        return parsed
    except Exception:
        return None


def run_root_cause_analysis(
    department_id: Optional[Union[int, str]] = None,
    department: Optional[str] = None,
) -> Dict[str, Any]:
    resolved = resolve_department(department_id=department_id, department=department)
    if not resolved:
        valid = ", ".join(f"{d['id']} ({d['name']})" for d in get_department_catalog())
        raise ValueError(f"Invalid department identifier. Valid options: {valid}")

    dept_id, dept_name = resolved
    detection = detect_department_root_causes(
        department_name=dept_name,
        department_id=dept_id,
    )
    metrics = detection["department_metrics"]
    causes = detection["root_causes"]

    fallback = _synthesize_deterministic_root_cause_report(metrics, causes)
    gemini_result = _call_gemini_root_cause(metrics, causes, fallback)

    if gemini_result is not None:
        ai_part = gemini_result
        source = "gemini_api"
        model = _get_active_model()
    else:
        ai_part = fallback
        source = "deterministic_fallback"
        model = "WorkforceIQ Root Cause Engine v1"

    return {
        "source": source,
        "model": model,
        "provider": get_ai_provider_status(),
        "department_id": dept_id,
        "department": dept_name,
        "payload": {
            "department_id": dept_id,
            "department_metrics": metrics,
            "root_causes": causes,
            "supporting_evidence": ai_part["supporting_evidence"],
            "ai_explanation": ai_part["ai_explanation"],
            "business_impact": ai_part["business_impact"],
            "recommended_interventions": ai_part["recommended_interventions"],
            "investigation_report": ai_part["investigation_report"],
        },
    }
