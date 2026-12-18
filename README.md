# Workforce Intelligence AI

An enterprise-grade AI-powered workforce capacity monitoring and operational risk detection platform built for HR teams and people operations managers.

Workforce Intelligence AI calculates real-time employee workload utilization using a Python/Pandas analysis engine, detects overloaded contributors, understaffed departments, uneven task distribution, and overdue task backlogs, and generates metric-backed AI recommendations (powered by Google Gemini API with a zero-crash deterministic fallback engine).

---

## Key Features

- **Executive Enterprise Dashboard**: Top KPI cards (Total Employees, Available Employees, Average Workload Utilization, Employees at High Risk), Department-Wise Workload Comparison, Workforce Risk Overview, Individual Utilization Chart, Workload Distribution Histogram, Overdue Tasks Visualization, and Active Risk Alerts.
- **Employee Workload Analyzer**: Searchable, filterable employee management table across 4 departments (`Engineering`, `Human Resources`, `Sales`, `Marketing`) with 24 realistic baseline employees, individual detail drawer, live task status updates, task reassignment, and full employee/task CRUD.
- **Python / Pandas Risk Detection Engine**:
  - Formula: `Workload Utilization = (Assigned Active Task Hours / Estimated Weekly Capacity) × 100`
  - Risk tiers: `< 70%` Low · `70–90%` Moderate · `90–110%` High · `> 110%` Critical (customizable in Settings)
  - Automated detection of capacity exceeders (>100%), understaffed departments, intra-department imbalance (standard deviation & spread), overdue backlogs, and one-click executable task redistribution matches.
- **AI Root Cause Analysis**: Deep-dive department investigation engine examining 8 operational dimensions (capacity vs. demand, recruitment & incoming request growth, available vs. total staff, intra-department workload variance, overdue/pending backlog, completion throughput, average task completion time vs. estimates, and 6-week workload trends), paired with Gemini AI (or deterministic fallback) explanations, business impact assessments, and prioritized interventions.
- **AI Workforce Insights**: Generates metric-cited department risk summaries, overload root causes, employee spotlights, executable task transfers, FTE staffing recommendations, and ranked P1/P2 HR priority actions. Supports Google Gemini API when `GEMINI_API_KEY` is configured and falls back cleanly to a deterministic metric-driven engine otherwise.
- **Workforce Reports & CSV Export**: Preview, filter by department/risk tier, print/save as PDF, and export live CSV reports from `/api/reports/export`.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, Tailwind CSS, Recharts, Lucide React, Axios |
| **Backend** | Python 3.13, FastAPI, Pandas, Pydantic v2, Uvicorn, SQLite |
| **AI Engine** | Google Gemini REST API (`gemini-2.0-flash`) + Deterministic Metric Fallback Engine |

---

## Project Structure

```text
.
├── backend/
│   ├── main.py                 # FastAPI app & all REST API endpoints
│   ├── config.py               # Environment & configuration loader
│   ├── database.py             # SQLite schema & CRUD persistence layer
│   ├── schemas.py              # Pydantic request validation models
│   ├── seed.py                 # 24 realistic employees across 4 departments
│   ├── test_api.py             # End-to-end API & calculation test suite
│   ├── requirements.txt
│   └── engine/
│       ├── workload.py         # Pandas-based workload & risk detection engine
│       ├── root_cause.py       # Pandas 8-dimension root cause detector + Gemini/fallback analyzer
│       └── ai_insights.py      # Gemini API + deterministic fallback generator
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js          # Dev server + /api proxy to FastAPI
│   └── src/
│       ├── App.jsx
│       ├── api/client.js       # Axios API client
│       ├── components/         # Sidebar, Topbar, Modals, Detail Drawer, Badges
│       └── pages/              # Overview, Employees, Departments, Workload, AI Insights, Reports, Settings
├── .env.example
├── start.ps1                   # Convenience PowerShell script to run backend & frontend
└── README.md
```

---

## Installation & Setup

### 1. Configure Environment (Optional)

Copy `.env.example` to `.env` if you want to enable Google Gemini API:

```powershell
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY` inside `.env` (leave blank to use the built-in deterministic AI engine without any external dependency).

### 2. Backend Setup (FastAPI + Pandas)

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\pip install -r backend\requirements.txt
```

Run the backend server:

```powershell
backend\.venv\Scripts\uvicorn.exe backend.main:app --reload --host 127.0.0.1 --port 8000
```

- API Base URL: `http://127.0.0.1:8000/api`
- Interactive OpenAPI Docs: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup (React + Vite)

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

- Web App URL: `http://localhost:5173`

### Quick Start on Windows

You can also run both servers together with:

```powershell
.\start.ps1
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/dashboard` | Top KPIs, charts, risk overview, overdue breakdown, and alerts |
| `GET` | `/api/employees` | List employees with live utilization (`?search=&department=&risk_level=`) |
| `GET` | `/api/employees/{employee_id}` | Employee detail profile, assigned tasks, and department teammates |
| `POST` | `/api/employees` | Add a new employee |
| `PUT` | `/api/employees/{employee_id}` | Update employee details and recalculate utilization |
| `DELETE` | `/api/employees/{employee_id}` | Delete an employee and cascade tasks |
| `GET` | `/api/tasks` | List all tasks (`?employee_id=&status=&department=`) |
| `POST` | `/api/tasks` | Assign a new task and immediately recalculate workload |
| `PUT` | `/api/tasks/{task_id}` | Update task status, hours, priority, or reassign to another employee |
| `DELETE` | `/api/tasks/{task_id}` | Delete a task and recalculate workload |
| `GET` | `/api/departments` | Department utilization, capacity gap, imbalance score, and roster |
| `GET` | `/api/workload/analysis` | Full Pandas risk analysis & algorithmic redistribution suggestions |
| `POST` | `/api/analysis/root-cause` | Run 8-dimension Python root cause detection + AI investigation for a department |
| `GET` | `/api/analysis/root-cause/history` | List saved department root cause investigation reports |
| `GET` | `/api/insights` | Latest AI workforce insight report and history |
| `POST` | `/api/insights/generate` | Generate a fresh AI report (optional department scope & focus prompt) |
| `GET` | `/api/reports/export` | Download live workforce report as CSV (`?department=&risk_level=`) |
| `GET/PUT` | `/api/settings` | Read or update risk classification thresholds |
| `POST` | `/api/settings/reset-demo` | Restore the baseline 24-employee sample dataset |

---

## Testing the Backend

Run the built-in FastAPI verification suite:

```powershell
backend\.venv\Scripts\python.exe -m backend.test_api
```

---

## Recommended Demo Walkthrough

1. **Overview**: Open `http://localhost:5173` to review org-wide capacity KPIs (24 employees, Engineering operating above 100% average utilization, active alerts, and overdue task visualization).
2. **Employees**: Search and filter by `Engineering` or `Critical` risk, click an overloaded employee (e.g., *Priya Nair*), update a task status or assign a new task, and watch utilization recalculate immediately.
3. **Workload Analysis**: Inspect employees exceeding capacity, department imbalance diagnostics, and click **Reassign Now** in the Task Redistribution Planner to rebalance load live.
4. **AI Insights**: Select a department or enter a focus question, click **Generate AI Report**, review metric-cited root causes and staffing recommendations, and execute suggested transfers.
5. **Reports**: Filter by department or risk level and click **Export CSV Report** to download a ready-to-share executive spreadsheet.
