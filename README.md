# Internal Company Ticketing Management System

A centralized, web-based ticketing management platform designed to streamline internal company support, issue tracking, team collaboration, and ticket resolution.

The platform provides a unified workspace where employees can raise issues, support agents can manage assigned tickets, Team Leads can monitor workloads, and Managers and Administrators can oversee operations.

> **Project Status:** Prototype / Under Development

---

## 1. Project Overview

The Internal Company Ticketing Management System aims to replace scattered communication channels and manual issue tracking with a centralized ticket management platform.

The system is designed for organizations with multiple departments, teams, and employees.

It provides:

- Centralized ticket management.
- Employee issue submission.
- Automated ticket assignment.
- Agent workload management.
- Team-based collaboration.
- Ticket escalation and rejection workflows.
- Role-based dashboards.
- Reports and analytics.
- Activity tracking and audit history.
- Future WhatsApp and email integration.

**Initial target:** 500–600 employees, with an architecture designed to support future growth.

## 2. Key Features

### Ticket Management
- Create and manage support tickets.
- Generate unique ticket IDs.
- Set ticket priority and status.
- Search and filter tickets.
- Edit submitted tickets.
- Add comments and attachments.
- Cancel tickets with a mandatory reason.
- Track ticket history and resolution.

### Employee Management
- Centralized employee profiles.
- Department and team management.
- Employee account activation and deactivation.
- Role and permission management.
- Employee ticket history.

### Agent Management

An Agent is an Employee with additional permissions, not a separate account type.

Agents can:
- Create their own tickets.
- View their submitted tickets.
- Manage assigned tickets.
- Accept and work on assignments.
- Add internal updates.
- Escalate tickets.
- Reject assignments with a mandatory reason.
- Resolve assigned tickets.

### Intelligent Ticket Assignment
- Assign tickets based on availability and workload.
- Consider department, team, priority, and complexity.
- Support configurable workload limits.
- Keep unassigned tickets in a dedicated queue.
- Notify Team Leads when no eligible Agent is available.

### Rejection Management
- Record assignment rejection reasons.
- Maintain rejection history.
- Flag tickets after 5 rejections.
- Escalate tickets after 7 rejections.
- Reset the active escalation counter every 14 days while preserving historical records.

### Escalation Management
- Agent-to-Team Lead escalation.
- Team Lead-to-Manager escalation.
- Mandatory escalation reasons.
- Reassignment and ownership tracking.
- Complete escalation history.

### Dashboards and Analytics
- Organization-wide ticket statistics.
- Department performance.
- Team workload.
- Agent availability.
- Ticket priority distribution.
- Resolution and response metrics.
- Rejection and escalation reports.

### Security and Administration
- Role-based access control.
- Secure authentication.
- Multi-factor authentication (MFA).
- Session management.
- Audit logging.
- Employee account management.
- Configurable system policies.

## 3. User Roles

| Role | Responsibilities |
|---|---|
| Employee | Create, edit, and track tickets |
| Employee with Agent permissions | Employee features plus assigned-ticket management |
| Team Lead | Manage team tickets, assignments, and escalations |
| Manager | Manage department operations and escalations |
| HR | Verify and manage employee accounts |
| Admin | Full system administration and configuration |

**Important:** Each person has one employee account and one login. Additional permissions are assigned according to their role.

## 4. Departments

The initial system supports the following departments:

- Management
- HR
- Development
- Support
- Scanning
- Evaluation
- Content

Departments and teams should be configurable by Administrators.

## 5. Technology Stack

The planned technology stack is:

| Layer | Technology |
|---|---|
| Frontend | React.js, TypeScript |
| Styling | Tailwind CSS / Modern CSS |
| Icons | Lucide Icons |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| Background Jobs | Redis, Celery |
| Authentication | Secure authentication with MFA |
| Deployment | Docker, AWS |
| Version Control | Git, GitHub |

*The final implementation may vary depending on the generated prototype and development decisions.*

## 6. System Architecture

The planned high-level architecture:

```text
             Employees / Agents
                     |
                     v
              Web Application
               (React + TS)
                     |
                     v
               Backend API
                 (FastAPI)
                     |
          +----------+----------+
          |          |          |
          v          v          v
      PostgreSQL   Redis    File Storage
          |          |
          |          v
          |     Background Jobs
          |          |
          +----------+
                     |
                     v
              Notifications
                     |
              Email / WhatsApp
```

External integrations will be introduced after validating their technical feasibility and security requirements.

## 7. Ticket Lifecycle

```text
Ticket Created
      |
      v
   Unassigned
      |
      v
    Assigned
      |
      v
  In Progress
      |
      +------> Escalated
      |             |
      |             v
      |       Team Lead Review
      |             |
      +-------------+
      |
      v
    Resolved
      |
      v
     Closed
```

Additional statuses include:

- Waiting for Employee
- Pending Approval
- Pending Team Lead Review
- Queued – After Hours
- Cancelled

## 8. Working Hours and SLA

Initial support schedule:

- Working days: All 7 days.
- Working hours: 5:00 AM – 8:30 PM IST.
- After-hours tickets remain queued.
- SLA measurement pauses outside support hours.
- Queued tickets are assigned based on priority and creation time when support resumes.

SLA targets will be configurable through Admin settings.

## 9. Project Structure

The planned project structure:

```text
internal-ticketing-system/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/
│   │   └── utils/
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   └── utils/
│   └── requirements.txt
│
├── database/
│   ├── migrations/
│   └── schema/
│
├── docs/
│   ├── requirements/
│   ├── architecture/
│   └── api/
│
├── tests/
│
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

The actual structure will be updated as development progresses.

## 10. Getting Started

### Prerequisites

Install the following tools:

- Node.js and npm
- Python 3.11+
- PostgreSQL
- Git
- Visual Studio Code

### Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
```

```bash
cd internal-ticketing-system
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

### Backend Setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment.

Windows:

```bash
venv\Scripts\activate
```

Linux / macOS:

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the backend:

```bash
uvicorn app.main:app --reload
```

> These commands are intended for the planned full-stack structure. Update them to match the actual generated project files.

## 11. Security Considerations

Security is a core requirement.

Planned security measures:

- HTTPS communication.
- Multi-factor authentication.
- Role-based access control.
- Argon2id password hashing.
- Secure session management.
- API rate limiting.
- Input validation.
- Protection against SQL injection, XSS, and CSRF.
- Secure attachment handling.
- Private database and file storage.
- Encrypted backups.
- Audit logging.

Never commit passwords, API keys, access tokens, database credentials, or other secrets to GitHub.

## 12. Future Enhancements

Planned development roadmap:

- [ ] Complete interactive frontend prototype.
- [ ] Implement employee authentication.
- [ ] Implement role-based authorization.
- [ ] Integrate PostgreSQL.
- [ ] Develop ticket management APIs.
- [ ] Implement intelligent assignment.
- [ ] Implement rejection and escalation workflows.
- [ ] Add email notifications.
- [ ] Validate and integrate official WhatsApp APIs.
- [ ] Implement reporting and analytics.
- [ ] Add automated testing.
- [ ] Containerize the application.
- [ ] Deploy on AWS.
- [ ] Perform security and performance testing.

## 13. Important Integration Note

WhatsApp integration will use officially supported WhatsApp Business Platform capabilities.

The application will not assume that the official API can read or send messages in ordinary existing WhatsApp groups.

Integration methods and supported workflows must be validated before implementation.

## 14. Project Goals

The long-term goal is to create a centralized, reliable, secure, and scalable internal support platform that improves:

- Issue tracking.
- Employee communication.
- Support team productivity.
- Assignment transparency.
- Escalation handling.
- Operational visibility.
- Accountability and reporting.

## 15. Contribution and Development

This project is currently under active development.

Development should follow a modular approach. New functionality should include appropriate validation, authorization, audit logging, and tests.

All major changes should be reviewed before being merged into the main branch.

---

**Project:** Internal Company Ticketing Management System  
**Status:** Prototype / Under Development  
**Repository:** GitHub  
**Purpose:** Internal organizational ticket and support management
