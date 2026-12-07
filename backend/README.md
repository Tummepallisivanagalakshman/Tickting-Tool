# Meridian Desk — Python + FastAPI Backend

This directory contains the Python 3.11+ FastAPI backend and SQLite/SQLAlchemy persistence layer for **Meridian Desk**.

## Architecture

- `main.py`: FastAPI REST endpoints (`/api/bootstrap`, `/api/tickets`, `/api/tickets/{id}/reject`, `/api/tickets/{id}/escalate`, `/api/employees/{id}/agent-permission`, etc.)
- `models.py`: SQLAlchemy relational ORM schema (single-account `EmployeeModel`, `DepartmentModel`, `TeamModel`, `TicketModel`, `RejectionRecordModel`, `AuditLogModel`)
- `schemas.py`: Pydantic v2 request validation models
- `services/rejection_engine.py`: 14-day rolling active rejection window, 5-rejection Team Lead auto-flag, and 7-rejection Manager auto-escalation rules
- `seed.py`: Populates the 7 company departments, 14 single-account employees, and initial sample tickets

## Running Locally

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

Once running, interactive OpenAPI documentation is available at `http://localhost:8000/docs`. To point the React frontend to this FastAPI server, set `VITE_API_BASE_URL="http://localhost:8000"` in `.env`.
