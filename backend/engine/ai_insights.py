import json
import os
from typing import Any, Dict, List, Optional

import httpx

from backend.config import GEMINI_API_KEY, GEMINI_MODEL
from backend.engine.workload import (
    build_workload_analysis,
    compute_department_metrics,
    compute_employee_metrics,
)


def _get_active_api_key() -> str:
    return (os.getenv("GEMINI_API_KEY") or GEMINI_API_KEY or "").strip()


def _get_active_model() -> str:
    return (os.getenv("GEMINI_MODEL") or GEMINI_MODEL or "gemini-2.0-flash").strip()


def get_ai_provider_status() -> Dict[str, Any]:
    key = _get_active_api_key()
    return {
        "gemini_configured": bool(key),
        "active_mode": "gemini_api" if key else "deterministic_fallback",
        "model": _get_active_model() if key else "WorkforceIQ Deterministic Engine v1",
    }


def _build_deterministic_insights(
    emp_metrics: List[Dict[str, Any]],
    dept_metrics: List[Dict[str, Any]],
    analysis: Dict[str, Any],
    department_scope: Optional[str] = None,
    focus_prompt: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Metric-driven deterministic AI insight generator.
    Every recommendation references exact backend metrics computed by Pandas.
    """
    scoped_depts = (
        [d for d in dept_metrics if d["department"] == department_scope]
        if department_scope and department_scope != "All"
        else dept_metrics
    )
    scoped_emps = (
        [e for e in emp_metrics if e["department"] == department_scope]
        if department_scope and department_scope != "All"
        else emp_metrics
    )
    scoped_redist = (
        [
            r
            for r in analysis["redistribution_suggestions"]
            if r["department"] == department_scope
        ]
        if department_scope and department_scope != "All"
        else analysis["redistribution_suggestions"]
    )

    if not scoped_emps:
        return {
            "executive_summary": "No employee records found in the selected scope.",
            "health_score": 100.0,
            "department_summaries": [],
            "overload_causes": [],
            "overloaded_employees": [],
            "redistribution_recommendations": [],
            "staffing_recommendations": [],
            "priority_actions": [],
            "focus_response": None,
        }

    total_emp = len(scoped_emps)
    avg_util = round(sum(e["workload_utilization"] for e in scoped_emps) / total_emp, 1)
    exceeding = sorted(
        [e for e in scoped_emps if e["workload_utilization"] > 100.0],
        key=lambda x: x["workload_utilization"],
        reverse=True,
    )
    high_risk = sorted(
        [e for e in scoped_emps if e["risk_level"] in ("High", "Critical")],
        key=lambda x: x["workload_utilization"],
        reverse=True,
    )
    available = [e for e in scoped_emps if e["is_available"]]
    total_overdue = sum(e["overdue_tasks"] for e in scoped_emps)
    total_overdue_hrs = round(sum(e["overdue_hours"] for e in scoped_emps), 1)

    top_dept = scoped_depts[0] if scoped_depts else None
    scope_label = (
        f"In the {department_scope} department"
        if department_scope and department_scope != "All"
        else "Across the organization"
    )
    emp_word = "employee" if len(available) == 1 else "employees"
    high_word = "employee" if len(high_risk) == 1 else "employees"
    task_word = "task" if len(scoped_redist) == 1 else "tasks"
    avail_verb = "remains" if len(available) == 1 else "remain"

    if top_dept:
        exec_summary = (
            f"{scope_label}, {total_emp} employees are averaging {avg_util}% workload utilization, "
            f"with {len(high_risk)} {high_word} at High or Critical burnout risk ({len(exceeding)} exceeding 100% capacity) "
            f"and {total_overdue} overdue tasks totaling {total_overdue_hrs}h of backlog. "
            f"{top_dept['department']} carries the highest capacity pressure at {top_dept['avg_utilization']}% average utilization "
            f"({top_dept['exceeding_capacity_count']} of {top_dept['employee_count']} exceeding capacity). "
            f"Meanwhile, {len(available)} {emp_word} {avail_verb} below 70% utilization, creating immediate "
            f"opportunities to rebalance {len(scoped_redist)} {task_word} before escalating headcount costs."
        )
    else:
        exec_summary = f"{scope_label}, {total_emp} employees average {avg_util}% utilization."

    # 1. Department-level risk summaries
    dept_summaries = []
    for d in scoped_depts:
        if d["avg_utilization"] >= 100.0:
            narrative = (
                f"{d['department']} is operating at {d['avg_utilization']}% average workload utilization "
                f"({d['total_assigned_hours']}h assigned vs {d['total_capacity_hours']}h capacity). "
                f"{d['exceeding_capacity_count']} employees exceed 100% capacity and {d['overdue_tasks']} tasks "
                f"({d['overdue_hours']}h) are overdue. Immediate task offloading and staffing review are required."
            )
        elif d["imbalance_level"] == "High":
            narrative = (
                f"{d['department']} averages {d['avg_utilization']}% utilization, but exhibits sharp internal imbalance "
                f"(spread of {d['utilization_spread']} percentage points: {d['min_utilization']}% to {d['max_utilization']}%, "
                f"std dev {d['std_utilization']}%). {d['high_risk_count']} employees are at High/Critical risk while "
                f"{d['available_employees']} teammates have open capacity."
            )
        elif d["high_risk_count"] > 0:
            narrative = (
                f"{d['department']} sits at a manageable {d['avg_utilization']}% average utilization, "
                f"but {d['high_risk_count']} specialist(s) are operating at or above 90% capacity with "
                f"{d['overdue_tasks']} overdue deliverables. Targeted workload smoothing is advised."
            )
        else:
            narrative = (
                f"{d['department']} is operating sustainably at {d['avg_utilization']}% average utilization "
                f"with {d['available_employees']} available staff and {d['overdue_tasks']} overdue tasks."
            )
        dept_summaries.append(
            {
                "department": d["department"],
                "avg_utilization": d["avg_utilization"],
                "status": d["status"],
                "high_risk_count": d["high_risk_count"],
                "overdue_tasks": d["overdue_tasks"],
                "summary": narrative,
            }
        )

    # 2. Root causes behind workload overload
    overload_causes = []
    understaffed = [d for d in scoped_depts if d["raw_deficit_hours"] > 0 or d["avg_utilization"] >= 95.0]
    if understaffed:
        names = ", ".join(f"{d['department']} ({d['avg_utilization']}%)" for d in understaffed)
        total_gap = round(sum(d["sustainable_gap_hours"] for d in understaffed), 1)
        overload_causes.append(
            {
                "cause": "Structural Capacity Deficit",
                "severity": "Critical",
                "evidence": (
                    f"{names} carry {total_gap}h more active work than sustainable 85% team capacity, "
                    f"meaning rebalancing alone cannot eliminate overload without scope reduction or new hires."
                ),
            }
        )

    imbalanced = [d for d in scoped_depts if d["imbalance_level"] == "High"]
    if imbalanced:
        names = ", ".join(
            f"{d['department']} (spread {d['utilization_spread']}%, std {d['std_utilization']}%)"
            for d in imbalanced
        )
        overload_causes.append(
            {
                "cause": "Uneven Intra-Department Task Distribution",
                "severity": "High",
                "evidence": (
                    f"Workload is heavily concentrated among senior contributors in {names}, "
                    f"while {len(available)} available employees remain under 70% capacity."
                ),
            }
        )

    if total_overdue > 0:
        overdue_depts = sorted(scoped_depts, key=lambda d: d["overdue_tasks"], reverse=True)
        top_od = overdue_depts[0]
        overload_causes.append(
            {
                "cause": "Compounding Overdue Task Backlog",
                "severity": "High" if total_overdue >= 6 else "Moderate",
                "evidence": (
                    f"{total_overdue} overdue tasks ({total_overdue_hrs}h) are stacking onto current sprint commitments, "
                    f"led by {top_od['department']} ({top_od['overdue_tasks']} overdue tasks, {top_od['overdue_hours']}h)."
                ),
            }
        )

    if exceeding:
        top_emp = exceeding[0]
        overload_causes.append(
            {
                "cause": "Single-Point-of-Failure Bottlenecks",
                "severity": "High",
                "evidence": (
                    f"{len(exceeding)} key contributors exceed 100% capacity, led by {top_emp['name']} "
                    f"({top_emp['role']}, {top_emp['workload_utilization']}% utilization, "
                    f"{abs(top_emp['capacity_delta'])}h over capacity)."
                ),
            }
        )

    # 3. Overloaded employees spotlight
    overloaded_spotlight = []
    for e in high_risk[:8]:
        over_hours = round(max(0.0, e["assigned_workload"] - e["estimated_capacity"]), 1)
        matching_redist = [r for r in scoped_redist if r["from_employee_id"] == e["id"]]
        if matching_redist:
            r = matching_redist[0]
            action = (
                f"Reassign '{r['task_title']}' ({r['estimated_hours']}h) to {r['to_employee_name']} "
                f"to drop utilization to {r['from_utilization_after']}%."
            )
        elif over_hours > 0:
            action = (
                f"Defer or descope at least {over_hours}h of non-critical pending work and review sprint priorities."
            )
        else:
            action = (
                f"Cap new task intake this week and clear {e['overdue_tasks']} overdue item(s) first."
            )

        overloaded_spotlight.append(
            {
                "employee_id": e["id"],
                "name": e["name"],
                "role": e["role"],
                "department": e["department"],
                "workload_utilization": e["workload_utilization"],
                "assigned_workload": e["assigned_workload"],
                "estimated_capacity": e["estimated_capacity"],
                "hours_over_capacity": over_hours,
                "overdue_tasks": e["overdue_tasks"],
                "risk_level": e["risk_level"],
                "recommended_action": action,
            }
        )

    # 4. Staffing recommendations
    staffing_recs = []
    for d in scoped_depts:
        if d["recommended_hires"] > 0:
            staffing_recs.append(
                {
                    "department": d["department"],
                    "urgency": "Immediate" if d["avg_utilization"] >= 105 else "Near-Term",
                    "recommended_fte": d["recommended_hires"],
                    "capacity_gap_hours": d["sustainable_gap_hours"],
                    "rationale": (
                        f"{d['department']} has {d['total_assigned_hours']}h assigned against {d['total_capacity_hours']}h "
                        f"total capacity ({d['avg_utilization']}% avg utilization). Adding {d['recommended_hires']} FTE "
                        f"would absorb the {d['sustainable_gap_hours']}h sustainable capacity gap and reduce team "
                        f"utilization toward ~82–86%."
                    ),
                }
            )
        elif d["imbalance_level"] == "High":
            staffing_recs.append(
                {
                    "department": d["department"],
                    "urgency": "Optimize First",
                    "recommended_fte": 0,
                    "capacity_gap_hours": d["sustainable_gap_hours"],
                    "rationale": (
                        f"Hold new headcount in {d['department']} ({d['avg_utilization']}% avg utilization); "
                        f"cross-train and redistribute work across {d['available_employees']} underutilized staff first."
                    ),
                }
            )
        else:
            staffing_recs.append(
                {
                    "department": d["department"],
                    "urgency": "Stable",
                    "recommended_fte": 0,
                    "capacity_gap_hours": 0.0,
                    "rationale": (
                        f"{d['department']} headcount ({d['employee_count']} FTE) is aligned with current demand "
                        f"({d['avg_utilization']}% avg utilization)."
                    ),
                }
            )

    # 5. Priority actions for HR managers
    priority_actions = []
    if exceeding:
        top3 = ", ".join(f"{e['name']} ({e['workload_utilization']}%)" for e in exceeding[:3])
        priority_actions.append(
            {
                "priority": "P1 — Immediate (48h)",
                "title": "De-escalate Critical Overload & Burnout Risk",
                "department": exceeding[0]["department"],
                "detail": (
                    f"Conduct immediate workload triage with {top3}. Freeze non-essential task intake "
                    f"and move pending deliverables off employees above 110% capacity."
                ),
                "expected_impact": f"Prevents burnout attrition and clears up to {total_overdue_hrs}h of overdue risk.",
            }
        )
    if scoped_redist:
        total_move_hrs = round(sum(r["estimated_hours"] for r in scoped_redist[:4]), 1)
        priority_actions.append(
            {
                "priority": "P1 — This Week",
                "title": f"Execute {min(4, len(scoped_redist))} Intra-Department Task Transfers",
                "department": scoped_redist[0]["department"],
                "detail": (
                    f"Reassign {total_move_hrs}h of pending tasks to underutilized teammates (<70% utilization) "
                    f"using the Redistribution Planner below."
                ),
                "expected_impact": "Lowers peak individual utilization by 15–30 percentage points at zero hiring cost.",
            }
        )
    if understaffed:
        lead = understaffed[0]
        priority_actions.append(
            {
                "priority": "P2 — 30-Day Plan",
                "title": f"Approve Headcount / Contractor Backfill for {lead['department']}",
                "department": lead["department"],
                "detail": (
                    f"Open {max(1, lead['recommended_hires'])} requisition(s) or interim contractor support "
                    f"to close {lead['department']}'s {lead['sustainable_gap_hours']}h weekly sustainable capacity deficit."
                ),
                "expected_impact": f"Brings {lead['department']} utilization down from {lead['avg_utilization']}% to ~85%.",
            }
        )
    if total_overdue >= 3:
        priority_actions.append(
            {
                "priority": "P2 — Weekly Cadence",
                "title": "Run Overdue Backlog & SLA Reset Review",
                "department": "Cross-Department",
                "detail": (
                    f"Audit all {total_overdue} overdue tasks ({total_overdue_hrs}h) with department leads to "
                    f"re-baseline due dates or close stale tickets inflating active load."
                ),
                "expected_impact": "Restores realistic sprint forecasting and eliminates cascading deadline misses.",
            }
        )

    focus_response = None
    if focus_prompt and focus_prompt.strip():
        focus_response = (
            f"Targeted analysis for \"{focus_prompt.strip()}\": Based on live metrics ({total_emp} employees, "
            f"{avg_util}% avg utilization, {len(high_risk)} High/Critical risk, {total_overdue} overdue tasks), "
            f"the primary lever is addressing {top_dept['department']} ({top_dept['avg_utilization']}% avg utilization) "
            f"by executing the {len(scoped_redist)} identified task transfers and reviewing staffing capacity "
            f"where utilization exceeds 100%."
        )

    return {
        "executive_summary": exec_summary,
        "health_score": analysis["summary"]["workforce_health_score"],
        "department_summaries": dept_summaries,
        "overload_causes": overload_causes,
        "overloaded_employees": overloaded_spotlight,
        "redistribution_recommendations": scoped_redist,
        "staffing_recommendations": staffing_recs,
        "priority_actions": priority_actions,
        "focus_response": focus_response,
    }


def _call_gemini_api(
    metrics_snapshot: Dict[str, Any],
    deterministic_fallback: Dict[str, Any],
    department_scope: Optional[str],
    focus_prompt: Optional[str],
) -> Optional[Dict[str, Any]]:
    api_key = _get_active_api_key()
    if not api_key:
        return None

    model = _get_active_model()
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )

    system_instruction = (
        "You are an expert HR Workforce Capacity & People Analytics AI Advisor for Workforce Intelligence AI. "
        "Analyze the exact JSON metrics provided and return ONLY valid JSON matching the exact schema below. "
        "Every summary, cause, and recommendation MUST cite exact employee names, department names, utilization percentages, "
        "hour counts, and overdue counts from the provided data. Never invent fake numbers or generic platitudes.\n"
        "Required JSON keys: executive_summary (string), health_score (number), "
        "department_summaries (list of {department, avg_utilization, status, high_risk_count, overdue_tasks, summary}), "
        "overload_causes (list of {cause, severity, evidence}), "
        "overloaded_employees (list of {employee_id, name, role, department, workload_utilization, assigned_workload, estimated_capacity, hours_over_capacity, overdue_tasks, risk_level, recommended_action}), "
        "staffing_recommendations (list of {department, urgency, recommended_fte, capacity_gap_hours, rationale}), "
        "priority_actions (list of {priority, title, department, detail, expected_impact}), "
        "focus_response (string or null)."
    )

    user_prompt = (
        f"Department Scope: {department_scope or 'All Departments'}\n"
        f"HR Focus Question: {focus_prompt or 'Comprehensive workforce risk, overload, redistribution, and staffing review.'}\n\n"
        f"LIVE WORKFORCE METRICS (computed via Pandas):\n"
        f"{json.dumps(metrics_snapshot, indent=2)}"
    )

    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [{"text": f"{system_instruction}\n\n{user_prompt}"}],
            }
        ],
        "generationConfig": {
            "temperature": 0.25,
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

        # Ensure required structural keys exist and keep exact verifiable task_id redistributions
        required_keys = [
            "executive_summary",
            "department_summaries",
            "overload_causes",
            "staffing_recommendations",
            "priority_actions",
        ]
        if not all(k in parsed for k in required_keys):
            return None

        parsed.setdefault("health_score", deterministic_fallback["health_score"])
        parsed.setdefault("overloaded_employees", deterministic_fallback["overloaded_employees"])
        # Always preserve exact backend task_id/employee_id redistribution objects so one-click reassign works
        parsed["redistribution_recommendations"] = deterministic_fallback[
            "redistribution_recommendations"
        ]
        parsed.setdefault("focus_response", deterministic_fallback.get("focus_response"))
        return parsed
    except Exception:
        return None


def generate_ai_insights(
    department_scope: Optional[str] = None,
    focus_prompt: Optional[str] = None,
) -> Dict[str, Any]:
    emp_metrics = compute_employee_metrics()
    dept_metrics = compute_department_metrics(emp_metrics)
    analysis = build_workload_analysis()

    fallback_report = _build_deterministic_insights(
        emp_metrics,
        dept_metrics,
        analysis,
        department_scope=department_scope,
        focus_prompt=focus_prompt,
    )

    metrics_snapshot = {
        "summary": analysis["summary"],
        "departments": dept_metrics,
        "employees_exceeding_capacity": analysis["employees_exceeding_capacity"],
        "high_risk_employees": analysis["high_risk_employees"],
        "uneven_distribution": analysis["uneven_distribution"],
        "redistribution_candidates": analysis["redistribution_suggestions"],
    }

    gemini_report = _call_gemini_api(
        metrics_snapshot=metrics_snapshot,
        deterministic_fallback=fallback_report,
        department_scope=department_scope,
        focus_prompt=focus_prompt,
    )

    if gemini_report is not None:
        return {
            "source": "gemini_api",
            "model": _get_active_model(),
            "report": gemini_report,
        }

    return {
        "source": "deterministic_fallback",
        "model": "WorkforceIQ Deterministic Engine v1",
        "report": fallback_report,
    }
