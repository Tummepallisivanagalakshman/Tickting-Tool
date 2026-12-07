import {
  DemoRoleKey,
  DemoRoleOption,
  DepartmentName,
  Employee,
  NavSectionId,
  RejectionRecord,
  Ticket,
  TicketPriority,
  TicketStatus,
} from '../types/ticketing';

export const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
export const TEAM_LEAD_REJECTION_FLAG_THRESHOLD = 5;
export const MANAGER_REJECTION_ESCALATION_THRESHOLD = 7;

export const ALL_DEPARTMENTS: DepartmentName[] = [
  'Management',
  'HR',
  'Development',
  'Support',
  'Scanning',
  'Evaluation',
  'Content',
];

export const ALL_PRIORITIES: TicketPriority[] = ['Low', 'Medium', 'High', 'Critical'];

export const ALL_STATUSES: TicketStatus[] = [
  'Open',
  'Assigned',
  'Accepted',
  'In Progress',
  'Escalated',
  'Resolved',
  'Closed',
  'Cancelled',
];

export const DEMO_ROLE_OPTIONS: DemoRoleOption[] = [
  {
    key: 'employee',
    label: 'Employee',
    shortLabel: 'Employee',
    employeeId: 'emp-01',
    description: 'Submit requests, track own tickets, comment, and cancel open submissions.',
  },
  {
    key: 'employee_agent',
    label: 'Employee with Agent permissions',
    shortLabel: 'Employee + Agent',
    employeeId: 'emp-02',
    description: 'Single account with both My Tickets and Assigned Tickets agent queues.',
  },
  {
    key: 'team_lead',
    label: 'Team Lead',
    shortLabel: 'Team Lead',
    employeeId: 'emp-03',
    description: 'Oversees team workload, triage, 5-rejection flags, and Team Lead escalations.',
  },
  {
    key: 'manager',
    label: 'Manager',
    shortLabel: 'Manager',
    employeeId: 'emp-04',
    description: 'Handles 7-rejection escalations, cross-department analytics, and closures.',
  },
  {
    key: 'hr',
    label: 'HR',
    shortLabel: 'HR',
    employeeId: 'emp-05',
    description: 'Manages employee profiles, Agent permission grants, and compliance audit logs.',
  },
  {
    key: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    employeeId: 'emp-06',
    description: 'Full access across all 13 operational, directory, analytics, and system modules.',
  },
];

export const ROLE_NAV_ACCESS: Record<DemoRoleKey, NavSectionId[]> = {
  employee: ['dashboard', 'my-tickets', 'settings'],
  employee_agent: [
    'dashboard',
    'my-tickets',
    'assigned-tickets',
    'unassigned-queue',
    'team-workload',
    'settings',
  ],
  team_lead: [
    'dashboard',
    'all-tickets',
    'my-tickets',
    'assigned-tickets',
    'unassigned-queue',
    'team-workload',
    'escalations',
    'rejection-tracking',
    'departments-teams',
    'settings',
  ],
  manager: [
    'dashboard',
    'all-tickets',
    'my-tickets',
    'unassigned-queue',
    'team-workload',
    'escalations',
    'rejection-tracking',
    'employees',
    'departments-teams',
    'reports-analytics',
    'settings',
  ],
  hr: [
    'dashboard',
    'all-tickets',
    'my-tickets',
    'employees',
    'departments-teams',
    'reports-analytics',
    'audit-logs',
    'settings',
  ],
  admin: [
    'dashboard',
    'all-tickets',
    'my-tickets',
    'assigned-tickets',
    'unassigned-queue',
    'team-workload',
    'escalations',
    'rejection-tracking',
    'employees',
    'departments-teams',
    'reports-analytics',
    'audit-logs',
    'settings',
  ],
};

export function getActiveRejections(
  rejections: RejectionRecord[],
  nowMs: number = Date.now()
): RejectionRecord[] {
  return rejections.filter((r) => nowMs - new Date(r.rejectedAt).getTime() <= FOURTEEN_DAYS_MS);
}

export function getArchivedRejections(
  rejections: RejectionRecord[],
  nowMs: number = Date.now()
): RejectionRecord[] {
  return rejections.filter((r) => nowMs - new Date(r.rejectedAt).getTime() > FOURTEEN_DAYS_MS);
}

export function getDaysUntilNextReset(
  rejections: RejectionRecord[],
  nowMs: number = Date.now()
): number | null {
  const active = getActiveRejections(rejections, nowMs);
  if (active.length === 0) return null;
  const oldestActive = active.reduce((oldest, current) =>
    new Date(current.rejectedAt).getTime() < new Date(oldest.rejectedAt).getTime()
      ? current
      : oldest
  );
  const resetAt = new Date(oldestActive.rejectedAt).getTime() + FOURTEEN_DAYS_MS;
  const remainingDays = Math.ceil((resetAt - nowMs) / (24 * 60 * 60 * 1000));
  return Math.max(1, remainingDays);
}

export function isTicketActive(status: TicketStatus): boolean {
  return status !== 'Resolved' && status !== 'Closed' && status !== 'Cancelled';
}

export function isTicketOverdue(ticket: Ticket, nowMs: number = Date.now()): boolean {
  if (!isTicketActive(ticket.status)) return false;
  return new Date(ticket.dueAt).getTime() < nowMs;
}

export function computeAgentActiveTicketCount(tickets: Ticket[], employeeId: string): number {
  return tickets.filter(
    (t) => t.assignedAgentId === employeeId && isTicketActive(t.status)
  ).length;
}

export function getEmployeeInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeTime(iso: string, nowMs: number = Date.now()): string {
  const diffMs = nowMs - new Date(iso).getTime();
  const absMs = Math.abs(diffMs);
  const minutes = Math.floor(absMs / 60000);
  const hours = Math.floor(absMs / 3600000);
  const days = Math.floor(absMs / 86400000);

  if (diffMs < 0) {
    if (hours < 1) return `in ${Math.max(1, minutes)}m`;
    if (days < 1) return `in ${hours}h`;
    return `in ${days}d`;
  }

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 30) return `${days}d ago`;
  return formatShortDate(iso);
}

export function canRoleAccessNav(role: DemoRoleKey, navId: NavSectionId): boolean {
  return ROLE_NAV_ACCESS[role].includes(navId);
}

export function getRoleLabel(role: Employee['role'], isAgent: boolean): string {
  if (role === 'employee' && isAgent) return 'Employee · Agent';
  switch (role) {
    case 'employee':
      return 'Employee';
    case 'team_lead':
      return isAgent ? 'Team Lead · Agent' : 'Team Lead';
    case 'manager':
      return 'Manager';
    case 'hr':
      return 'HR Specialist';
    case 'admin':
      return 'System Admin';
  }
}

export function exportTicketsToCsv(tickets: Ticket[], employees: Employee[]): void {
  const empMap = new Map(employees.map((e) => [e.id, e.name]));
  const headers = [
    'Ticket ID',
    'Title',
    'Department',
    'Status',
    'Priority',
    'Reporter',
    'Assigned Agent',
    'Escalation Level',
    'Active Rejections (14d)',
    'Total Rejections',
    'Created Date',
    'Last Updated',
    'Due Date',
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = tickets.map((t) => [
    t.id,
    t.title,
    t.department,
    t.status,
    t.priority,
    empMap.get(t.reporterId) ?? 'Unknown',
    t.assignedAgentId ? (empMap.get(t.assignedAgentId) ?? 'Unknown') : 'Unassigned',
    t.escalationLevel,
    getActiveRejections(t.rejections).length,
    t.rejections.length,
    formatDateTime(t.createdAt),
    formatDateTime(t.updatedAt),
    formatDateTime(t.dueAt),
  ]);

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `meridian-desk-report-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
