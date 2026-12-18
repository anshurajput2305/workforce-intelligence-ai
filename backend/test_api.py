from fastapi.testclient import TestClient
from backend.main import app


def run_tests():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200, r.text
        print("HEALTH:", r.json()["status"], r.json()["ai_provider"])

        r = client.get("/api/dashboard")
        assert r.status_code == 200, r.text
        kpis = r.json()["kpis"]
        print("DASHBOARD KPIs:", kpis)
        assert kpis["total_employees"] == 24

        r = client.get("/api/departments")
        assert r.status_code == 200
        for d in r.json()["departments"]:
            print(
                f"  DEPT {d['department']}: avg={d['avg_utilization']}%, "
                f"std={d['std_utilization']}%, status={d['status']}, overdue={d['overdue_tasks']}"
            )

        r = client.get(
            "/api/employees",
            params={"department": "Engineering", "risk_level": "Critical"},
        )
        assert r.status_code == 200
        print("ENG CRITICAL COUNT:", r.json()["total"])
        assert r.json()["total"] == 3

        r = client.get("/api/employees/1")
        assert r.status_code == 200
        emp1 = r.json()["employee"]
        print("EMP 1:", emp1["name"], f"{emp1['workload_utilization']}% ({emp1['risk_level']})")

        # Create employee -> assign task -> update status -> edit employee -> delete employee
        r = client.post(
            "/api/employees",
            json={
                "name": "Test Analyst",
                "email": "test.analyst@workforceiq.io",
                "role": "Data Analyst",
                "department": "Marketing",
                "weekly_hours": 40,
                "estimated_capacity": 40,
            },
        )
        assert r.status_code == 201, r.text
        new_id = r.json()["employee"]["id"]
        assert r.json()["employee"]["workload_utilization"] == 0.0

        r = client.post(
            "/api/tasks",
            json={
                "employee_id": new_id,
                "title": "Campaign Audit",
                "estimated_hours": 30,
                "status": "pending",
                "priority": "High",
                "due_date": "2026-12-25",
            },
        )
        assert r.status_code == 201, r.text
        task_id = r.json()["task"]["id"]
        assert r.json()["employee"]["workload_utilization"] == 75.0
        assert r.json()["employee"]["risk_level"] == "Moderate"

        r = client.put(f"/api/tasks/{task_id}", json={"status": "completed"})
        assert r.status_code == 200
        assert r.json()["employee"]["workload_utilization"] == 0.0
        assert r.json()["employee"]["risk_level"] == "Low"

        r = client.put(f"/api/employees/{new_id}", json={"role": "Senior Data Analyst"})
        assert r.status_code == 200
        assert r.json()["employee"]["role"] == "Senior Data Analyst"

        r = client.delete(f"/api/employees/{new_id}")
        assert r.status_code == 200

        # Workload analysis
        r = client.get("/api/workload/analysis")
        assert r.status_code == 200
        wa = r.json()
        print("ANALYSIS SUMMARY:", wa["summary"])
        print("REDISTRIBUTIONS:", len(wa["redistribution_suggestions"]))
        for s in wa["redistribution_suggestions"][:3]:
            print("  REDIST:", s["impact_summary"])

        # AI insights
        r = client.get("/api/insights")
        assert r.status_code == 200
        print("GET INSIGHTS SOURCE:", r.json()["latest"]["source"])

        r = client.post(
            "/api/insights/generate",
            json={
                "department": "Engineering",
                "focus": "How to relieve burnout this week?",
            },
        )
        assert r.status_code == 200
        print(
            "POST INSIGHTS EXEC:",
            r.json()["latest"]["report"]["executive_summary"],
        )

        # CSV export
        r = client.get("/api/reports/export")
        assert r.status_code == 200
        assert "text/csv" in r.headers["content-type"]
        lines = r.text.strip().splitlines()
        print("CSV LINES:", len(lines), "| HEADER:", lines[0])
        assert len(lines) == 25  # header + 24 employees

        # AI Root Cause Analysis (by numeric department_id and by department name)
        for target in [{"department_id": 1}, {"department_id": 3}, {"department": "Human Resources"}]:
            r = client.post("/api/analysis/root-cause", json=target)
            assert r.status_code == 200, r.text
            body = r.json()
            a = body["analysis"]
            assert a["source"] in ("gemini_api", "deterministic_fallback")
            assert len(a["root_causes"]) == 8
            assert len(a["supporting_evidence"]) >= 4
            assert len(a["recommended_interventions"]) >= 3
            assert len(a["department_metrics"]["workload_trend"]) == 6
            top = a["root_causes"][0]
            print(
                f"ROOT CAUSE [{a['department']}]: util={a['department_metrics']['avg_utilization']}%, "
                f"top_factor={top['factor']} ({top['impact_level']}, {top['contribution_score']}), "
                f"source={a['source']}"
            )

        # Invalid department -> 404
        r = client.post("/api/analysis/root-cause", json={"department_id": 999})
        assert r.status_code == 404

        # History endpoint
        r = client.get("/api/analysis/root-cause/history")
        assert r.status_code == 200
        assert len(r.json()["history"]) >= 3
        print("ROOT CAUSE HISTORY COUNT:", len(r.json()["history"]))

        # Clean up test data back to baseline reset
        r = client.post("/api/settings/reset-demo")
        assert r.status_code == 200

    print("\nALL BACKEND TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
