from datetime import date, datetime, timedelta, timezone
from backend.database import get_db, init_db


def _d(days_offset: int) -> str:
    return (date.today() + timedelta(days=days_offset)).isoformat()


def get_seed_data():
    """
    24 realistic enterprise employees across 4 departments with rich task histories.
    Designed to surface realistic HR capacity risks:
    - Engineering: heavily overloaded & understaffed (~111% avg utilization, 3 critical, 2 high, 1 available)
    - Sales: strained with strong workload imbalance across reps (~86% avg, wide spread)
    - Marketing: moderate overall with campaign bottlenecks on key specialists (~76% avg)
    - Human Resources: balanced overall with one recruiting lead overloaded (~72% avg)
    """
    return [
        # ======================== ENGINEERING (7) ========================
        {
            "name": "Priya Nair",
            "email": "priya.nair@workforceiq.io",
            "role": "Staff Backend Engineer",
            "department": "Engineering",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Core Auth Service v3 Migration", 16.0, "overdue", "Critical", _d(-4)),
                ("Zero-Downtime DB Sharding Plan", 14.0, "in_progress", "Critical", _d(2)),
                ("SOC2 Audit API Logging Patch", 12.0, "overdue", "High", _d(-2)),
                ("Incident Postmortem Automation", 12.0, "pending", "Medium", _d(5)),
                ("Rate Limiter Hotfix Deployment", 8.0, "completed", "High", _d(-6)),
            ],  # Active: 54h / 40h = 135.0% (Critical)
        },
        {
            "name": "Marcus Chen",
            "email": "marcus.chen@workforceiq.io",
            "role": "Senior Platform Engineer",
            "department": "Engineering",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Kubernetes Multi-Region Failover", 18.0, "in_progress", "Critical", _d(3)),
                ("CI/CD Pipeline Bottleneck Fix", 12.0, "overdue", "High", _d(-3)),
                ("Terraform IAM Policy Refactor", 10.0, "pending", "High", _d(4)),
                ("Observability Alert Noise Cleanup", 10.0, "pending", "Medium", _d(6)),
                ("Container Vulnerability Patching", 6.0, "completed", "High", _d(-5)),
            ],  # Active: 50h / 40h = 125.0% (Critical)
        },
        {
            "name": "Elena Rostova",
            "email": "elena.rostova@workforceiq.io",
            "role": "Principal Frontend Architect",
            "department": "Engineering",
            "weekly_hours": 40.0,
            "estimated_capacity": 38.0,
            "tasks": [
                ("Analytics Dashboard Performance Rewrite", 16.0, "in_progress", "Critical", _d(2)),
                ("Design System Token Standardization", 12.0, "overdue", "High", _d(-1)),
                ("Accessibility WCAG 2.1 AA Compliance", 10.0, "pending", "High", _d(5)),
                ("Enterprise SSO Login UX Flows", 7.0, "pending", "Medium", _d(7)),
                ("Chart Export Memory Leak Fix", 6.0, "completed", "Medium", _d(-4)),
            ],  # Active: 45h / 38h = 118.4% (Critical)
        },
        {
            "name": "David Okafor",
            "email": "david.okafor@workforceiq.io",
            "role": "Senior ML Engineer",
            "department": "Engineering",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Attrition Prediction Pipeline Retraining", 15.0, "in_progress", "High", _d(3)),
                ("Feature Store Latency Optimization", 14.0, "overdue", "High", _d(-2)),
                ("Model Drift Monitoring Dashboard", 13.0, "pending", "Medium", _d(6)),
                ("Embedding Cache Benchmark", 8.0, "completed", "Medium", _d(-5)),
            ],  # Active: 42h / 40h = 105.0% (High)
        },
        {
            "name": "Hannah Lindqvist",
            "email": "hannah.lindqvist@workforceiq.io",
            "role": "QA Automation Lead",
            "department": "Engineering",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("End-to-End Billing Regression Suite", 14.0, "in_progress", "High", _d(2)),
                ("Load Testing 10k Concurrent Users", 12.0, "overdue", "High", _d(-1)),
                ("API Contract Test Coverage Expansion", 12.0, "pending", "Medium", _d(5)),
                ("Release 4.2 Smoke Test Signoff", 6.0, "completed", "High", _d(-3)),
            ],  # Active: 38h / 40h = 95.0% (High)
        },
        {
            "name": "Carlos Mendez",
            "email": "carlos.mendez@workforceiq.io",
            "role": "Full-Stack Engineer",
            "department": "Engineering",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Webhook Retry Queue UI & API", 12.0, "in_progress", "Medium", _d(4)),
                ("CSV Bulk Import Validation Rules", 11.0, "pending", "Medium", _d(6)),
                ("Audit Log Filtering Endpoint", 10.0, "pending", "Low", _d(8)),
                ("Notification Preferences Bugfix", 5.0, "completed", "Low", _d(-4)),
            ],  # Active: 33h / 40h = 82.5% (Moderate)
        },
        {
            "name": "Devon Brooks",
            "email": "devon.brooks@workforceiq.io",
            "role": "Software Engineer II",
            "department": "Engineering",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Internal Admin Tooling Polish", 10.0, "in_progress", "Low", _d(5)),
                ("Unit Tests for Reporting Utils", 8.0, "pending", "Low", _d(7)),
                ("Swagger API Docs Cleanup", 5.0, "pending", "Low", _d(9)),
                ("Onboarding Sandbox Environment Setup", 8.0, "completed", "Medium", _d(-3)),
            ],  # Active: 23h / 40h = 57.5% (Low - Available!)
        },

        # ======================== SALES (6) ========================
        {
            "name": "Jordan Vance",
            "email": "jordan.vance@workforceiq.io",
            "role": "Enterprise Account Executive",
            "department": "Sales",
            "weekly_hours": 45.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Q4 Fortune 500 Renewal Negotiations", 16.0, "in_progress", "Critical", _d(1)),
                ("FinTech Enterprise Security RFP Response", 14.0, "overdue", "Critical", _d(-2)),
                ("Executive ROI Business Case Deck", 10.0, "overdue", "High", _d(-1)),
                ("Multi-Year Tier Pricing Redlines", 8.0, "pending", "High", _d(4)),
                ("Midwest Pipeline Discovery Calls", 7.0, "completed", "Medium", _d(-5)),
            ],  # Active: 48h / 40h = 120.0% (Critical)
        },
        {
            "name": "Sophia Al-Mansoor",
            "email": "sophia.almansoor@workforceiq.io",
            "role": "Solutions Engineering Lead",
            "department": "Sales",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Custom POC Integration Demo (HealthCorp)", 16.0, "in_progress", "High", _d(2)),
                ("Technical Architecture Review Workshop", 14.0, "overdue", "High", _d(-1)),
                ("Salesforce Connector Sandbox Setup", 11.0, "pending", "Medium", _d(5)),
                ("Competitive Battlecard Technical Audit", 6.0, "completed", "Medium", _d(-4)),
            ],  # Active: 41h / 40h = 102.5% (High)
        },
        {
            "name": "Liam Gallagher",
            "email": "liam.gallagher@workforceiq.io",
            "role": "Mid-Market Account Executive",
            "department": "Sales",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Q4 Closing Sequence (14 Active Deals)", 15.0, "in_progress", "High", _d(3)),
                ("CRM Forecast Hygiene & Stage Audits", 12.0, "pending", "Medium", _d(4)),
                ("Partner Co-Selling Proposal Drafts", 11.0, "pending", "Medium", _d(6)),
                ("Outbound Demo Qualification Sprint", 9.0, "completed", "Medium", _d(-3)),
            ],  # Active: 38h / 40h = 95.0% (High)
        },
        {
            "name": "Rachel Kim",
            "email": "rachel.kim@workforceiq.io",
            "role": "Revenue Operations Analyst",
            "department": "Sales",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Territory Quota Rebalancing Model", 13.0, "in_progress", "High", _d(3)),
                ("Commission Payout Reconciliation", 10.0, "pending", "Medium", _d(5)),
                ("Lead Routing SLA Audit", 8.0, "pending", "Medium", _d(7)),
                ("Q3 Win/Loss Attribution Report", 8.0, "completed", "Medium", _d(-5)),
            ],  # Active: 31h / 40h = 77.5% (Moderate)
        },
        {
            "name": "Tyler Morrison",
            "email": "tyler.morrison@workforceiq.io",
            "role": "Sales Development Rep",
            "department": "Sales",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("EMEA Outbound Sequence Refresh", 10.0, "in_progress", "Medium", _d(5)),
                ("Inbound Demo Routing Follow-ups", 7.0, "pending", "Low", _d(6)),
                ("Event Lead Enrichment Cleanup", 5.0, "pending", "Low", _d(8)),
                ("Weekly Cold Call Blitz Metrics", 8.0, "completed", "Low", _d(-2)),
            ],  # Active: 22h / 40h = 55.0% (Low - Available!)
        },
        {
            "name": "Natalie Gomez",
            "email": "natalie.gomez@workforceiq.io",
            "role": "Customer Expansion Specialist",
            "department": "Sales",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("SMB Upsell Playbook Documentation", 9.0, "in_progress", "Low", _d(6)),
                ("Renewal Health Check Calls", 6.0, "pending", "Low", _d(7)),
                ("Account Reference Case Study Outreach", 4.0, "pending", "Low", _d(9)),
                ("Q4 Expansion Target List Prep", 7.0, "completed", "Medium", _d(-4)),
            ],  # Active: 19h / 40h = 47.5% (Low - Available!)
        },

        # ======================== MARKETING (6) ========================
        {
            "name": "Amara Patel",
            "email": "amara.patel@workforceiq.io",
            "role": "Demand Generation Manager",
            "department": "Marketing",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Annual Product Launch Paid Media Campaign", 15.0, "in_progress", "Critical", _d(2)),
                ("Executive Summit Landing Page Funnel", 13.0, "overdue", "High", _d(-2)),
                ("ABM Attribution Multi-Touch Audit", 12.0, "pending", "High", _d(5)),
                ("Q4 LinkedIn Ad Creative Refresh", 6.0, "completed", "Medium", _d(-4)),
            ],  # Active: 40h / 40h = 100.0% (High)
        },
        {
            "name": "Chloe Bennett",
            "email": "chloe.bennett@workforceiq.io",
            "role": "Product Marketing Lead",
            "department": "Marketing",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("AI Workforce Suite Positioning Narrative", 13.0, "in_progress", "High", _d(3)),
                ("Analyst Briefing Deck (Gartner)", 12.0, "overdue", "High", _d(-1)),
                ("Customer Case Study Video Script", 9.0, "pending", "Medium", _d(6)),
                ("Release Notes & Enablement One-Pager", 7.0, "completed", "Medium", _d(-3)),
            ],  # Active: 34h / 40h = 85.0% (Moderate)
        },
        {
            "name": "Ethan Park",
            "email": "ethan.park@workforceiq.io",
            "role": "Brand & Visual Designer",
            "department": "Marketing",
            "weekly_hours": 40.0,
            "estimated_capacity": 38.0,
            "tasks": [
                ("Annual Report Interactive Infographics", 12.0, "in_progress", "High", _d(3)),
                ("Trade Show Booth Environmental Graphics", 10.0, "pending", "Medium", _d(5)),
                ("Social Campaign Motion Templates", 8.0, "pending", "Medium", _d(7)),
                ("Website Hero Illustrations Update", 8.0, "completed", "Low", _d(-4)),
            ],  # Active: 30h / 38h = 78.9% (Moderate)
        },
        {
            "name": "Maya Lin",
            "email": "maya.lin@workforceiq.io",
            "role": "Content Strategy Lead",
            "department": "Marketing",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("2026 Workforce Trends Whitepaper", 12.0, "in_progress", "High", _d(4)),
                ("SEO Pillar Content Cluster (HR Analytics)", 10.0, "pending", "Medium", _d(6)),
                ("Executive Ghostwriting Op-Ed Draft", 7.0, "pending", "Low", _d(8)),
                ("Monthly Newsletter Editorial Calendar", 6.0, "completed", "Low", _d(-3)),
            ],  # Active: 29h / 40h = 72.5% (Moderate)
        },
        {
            "name": "Lucas Wright",
            "email": "lucas.wright@workforceiq.io",
            "role": "Marketing Operations Specialist",
            "department": "Marketing",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("HubSpot Lead Scoring Calibration", 10.0, "in_progress", "Medium", _d(5)),
                ("UTM Taxonomy Governance Cleanup", 8.0, "pending", "Low", _d(7)),
                ("Email Deliverability SPF/DKIM Audit", 6.0, "pending", "Low", _d(9)),
                ("Webinar Zoom-to-CRM Sync Fix", 7.0, "completed", "Medium", _d(-2)),
            ],  # Active: 24h / 40h = 60.0% (Low - Available!)
        },
        {
            "name": "Zoe Harper",
            "email": "zoe.harper@workforceiq.io",
            "role": "Events & Community Coordinator",
            "department": "Marketing",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Q1 Customer Advisory Board Logistics", 9.0, "in_progress", "Medium", _d(6)),
                ("Regional HR Roundtable Venue Sourcing", 7.0, "pending", "Low", _d(8)),
                ("Community Slack AMA Schedule", 5.0, "pending", "Low", _d(10)),
                ("Swag Inventory Restock Order", 5.0, "completed", "Low", _d(-5)),
            ],  # Active: 21h / 40h = 52.5% (Low - Available!)
        },

        # ======================== HUMAN RESOURCES (5) ========================
        {
            "name": "Olivia Sterling",
            "email": "olivia.sterling@workforceiq.io",
            "role": "Senior Technical Recruiter",
            "department": "Human Resources",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Staff & Senior Engineer Hiring Sprint (6 Reqs)", 16.0, "in_progress", "Critical", _d(2)),
                ("Interview Panel Calibration & Rubrics", 12.0, "overdue", "High", _d(-1)),
                ("Executive Offer Comp Benchmarking", 11.0, "pending", "High", _d(4)),
                ("University Recruiting Pipeline Review", 6.0, "completed", "Medium", _d(-5)),
            ],  # Active: 39h / 40h = 97.5% (High)
        },
        {
            "name": "Benjamin Foster",
            "email": "benjamin.foster@workforceiq.io",
            "role": "HR Business Partner",
            "department": "Human Resources",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Annual Performance Calibration Cycles", 14.0, "in_progress", "High", _d(3)),
                ("Engineering Burnout Pulse Survey Action Plan", 10.0, "pending", "High", _d(5)),
                ("Manager Coaching Workshop Series", 8.0, "pending", "Medium", _d(7)),
                ("Q3 Retention Exit Interview Synthesis", 7.0, "completed", "Medium", _d(-4)),
            ],  # Active: 32h / 40h = 80.0% (Moderate)
        },
        {
            "name": "Aisha Rahman",
            "email": "aisha.rahman@workforceiq.io",
            "role": "People Operations Manager",
            "department": "Human Resources",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("Global Benefits Open Enrollment Audit", 12.0, "in_progress", "High", _d(3)),
                ("HRIS Workday Policy Compliance Update", 10.0, "pending", "Medium", _d(6)),
                ("Hybrid Work Policy FAQ Revision", 7.0, "pending", "Low", _d(8)),
                ("Payroll Tax Jurisdiction Filing Check", 8.0, "completed", "High", _d(-3)),
            ],  # Active: 29h / 40h = 72.5% (Moderate)
        },
        {
            "name": "Noah Vance",
            "email": "noah.vance@workforceiq.io",
            "role": "Learning & Development Specialist",
            "department": "Human Resources",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("New Hire Onboarding Curriculum Refresh", 10.0, "in_progress", "Medium", _d(6)),
                ("Leadership Mentorship Pairing Program", 7.0, "pending", "Low", _d(8)),
                ("Compliance Training Completion Tracking", 5.0, "pending", "Low", _d(9)),
                ("LMS Vendor Renewal Evaluation", 6.0, "completed", "Low", _d(-5)),
            ],  # Active: 22h / 40h = 55.0% (Low - Available!)
        },
        {
            "name": "Grace Sullivan",
            "email": "grace.sullivan@workforceiq.io",
            "role": "Talent Operations Coordinator",
            "department": "Human Resources",
            "weekly_hours": 40.0,
            "estimated_capacity": 40.0,
            "tasks": [
                ("ATS Candidate Scheduling Automation", 8.0, "in_progress", "Medium", _d(5)),
                ("Employee Handbook Formatting Update", 6.0, "pending", "Low", _d(8)),
                ("Onboarding Welcome Kit Vendor Order", 4.0, "pending", "Low", _d(10)),
                ("Quarterly Headcount Roster Verification", 6.0, "completed", "Low", _d(-2)),
            ],  # Active: 18h / 40h = 45.0% (Low - Available!)
        },
    ]


# Department-level realistic completion-time multipliers (actual vs estimated hours)
COMPLETION_MULTIPLIERS = {
    "Engineering": 1.28,       # Complex migrations & tech debt causing ~28% overrun
    "Sales": 1.16,             # Multi-round enterprise redlines causing ~16% overrun
    "Marketing": 1.10,         # Creative & stakeholder review cycles (~10% overrun)
    "Human Resources": 1.08,   # Panel scheduling & recruiting coordination (~8% overrun)
}


def get_demand_history_seed():
    """
    5-week historical operational snapshots per department (Weeks W-5 through W-1).
    The current week (Current) is computed dynamically from live SQLite employees & tasks.
    """
    return [
        # Engineering: steep rising demand + 6 open hiring reqs pushing utilization >100%
        ("Engineering", 1, "5w ago", 19, 3, 79.5, 8, 1, 7.2),
        ("Engineering", 2, "4w ago", 22, 4, 84.8, 8, 2, 7.6),
        ("Engineering", 3, "3w ago", 25, 5, 90.2, 7, 3, 8.1),
        ("Engineering", 4, "2w ago", 28, 5, 95.6, 7, 4, 8.6),
        ("Engineering", 5, "1w ago", 31, 6, 99.4, 7, 5, 9.1),
        # Sales: Q4 deal surge driving uneven load & rising requests
        ("Sales", 1, "5w ago", 15, 1, 68.0, 7, 0, 7.0),
        ("Sales", 2, "4w ago", 17, 1, 71.5, 7, 1, 7.3),
        ("Sales", 3, "3w ago", 19, 2, 75.2, 6, 1, 7.8),
        ("Sales", 4, "2w ago", 22, 2, 78.9, 6, 2, 8.2),
        ("Sales", 5, "1w ago", 24, 2, 81.4, 6, 2, 8.5),
        # Marketing: campaign launch ramp-up
        ("Marketing", 1, "5w ago", 15, 0, 64.5, 7, 0, 6.4),
        ("Marketing", 2, "4w ago", 16, 1, 67.2, 7, 0, 6.6),
        ("Marketing", 3, "3w ago", 18, 1, 70.1, 6, 1, 6.9),
        ("Marketing", 4, "2w ago", 20, 1, 72.4, 6, 1, 7.1),
        ("Marketing", 5, "1w ago", 22, 1, 73.8, 6, 2, 7.3),
        # Human Resources: surging recruiting requests supporting 9 org-wide openings
        ("Human Resources", 1, "5w ago", 11, 4, 58.0, 6, 0, 6.1),
        ("Human Resources", 2, "4w ago", 13, 6, 61.5, 6, 0, 6.3),
        ("Human Resources", 3, "3w ago", 15, 7, 64.8, 5, 0, 6.6),
        ("Human Resources", 4, "2w ago", 17, 8, 67.5, 5, 1, 6.9),
        ("Human Resources", 5, "1w ago", 19, 9, 69.2, 5, 1, 7.1),
    ]


def _seed_demand_history_if_needed(conn, force: bool = False) -> None:
    if force:
        conn.execute("DELETE FROM department_demand_history")
        conn.execute("DELETE FROM root_cause_history")
        conn.execute(
            "DELETE FROM sqlite_sequence WHERE name IN ('department_demand_history', 'root_cause_history')"
        )

    existing = conn.execute("SELECT COUNT(*) FROM department_demand_history").fetchone()[0]
    if existing == 0:
        conn.executemany(
            """
            INSERT INTO department_demand_history (
                department, week_index, week_label, incoming_requests,
                recruitment_openings, avg_utilization, completed_tasks,
                overdue_tasks, avg_completion_hours
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            get_demand_history_seed(),
        )

    # Backfill completion_hours on completed tasks if missing (backward-compatible migration)
    rows = conn.execute(
        """
        SELECT t.id, t.estimated_hours, e.department
        FROM tasks t
        JOIN employees e ON t.employee_id = e.id
        WHERE t.status = 'completed' AND t.completion_hours IS NULL
        """
    ).fetchall()
    for r in rows:
        mult = COMPLETION_MULTIPLIERS.get(r["department"], 1.1)
        actual = round(float(r["estimated_hours"]) * mult, 1)
        conn.execute(
            "UPDATE tasks SET completion_hours = ? WHERE id = ?",
            (actual, r["id"]),
        )


def seed_database(force: bool = False) -> None:
    init_db()
    with get_db() as conn:
        count = conn.execute("SELECT COUNT(*) FROM employees").fetchone()[0]
        if count > 0 and not force:
            _seed_demand_history_if_needed(conn, force=False)
            return
        if force:
            conn.execute("DELETE FROM tasks")
            conn.execute("DELETE FROM employees")
            conn.execute("DELETE FROM insights_history")
            conn.execute(
                "DELETE FROM sqlite_sequence WHERE name IN ('employees', 'tasks', 'insights_history')"
            )

        now = datetime.now(timezone.utc).isoformat()
        for emp in get_seed_data():
            cur = conn.execute(
                """
                INSERT INTO employees (name, email, role, department, weekly_hours, estimated_capacity, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'Active', ?)
                """,
                (
                    emp["name"],
                    emp["email"],
                    emp["role"],
                    emp["department"],
                    emp["weekly_hours"],
                    emp["estimated_capacity"],
                    now,
                ),
            )
            emp_id = cur.lastrowid
            mult = COMPLETION_MULTIPLIERS.get(emp["department"], 1.1)
            for title, hours, status, priority, due_date in emp["tasks"]:
                comp_hours = round(float(hours) * mult, 1) if status == "completed" else None
                conn.execute(
                    """
                    INSERT INTO tasks (employee_id, title, description, estimated_hours, completion_hours, status, priority, due_date, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        emp_id,
                        title,
                        f"{emp['department']} operational deliverable assigned to {emp['name']}.",
                        hours,
                        comp_hours,
                        status,
                        priority,
                        due_date,
                        now,
                    ),
                )
        _seed_demand_history_if_needed(conn, force=force)
