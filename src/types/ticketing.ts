export type DemoRoleKey =
  | 'employee'
  | 'employee_agent'
  | 'team_lead'
  | 'manager'
  | 'hr'
  | 'admin';

export type BaseRole = 'employee' | 'team_lead' | 'manager' | 'hr' | 'admin';

export type DepartmentName =
  | 'Management'
  | 'HR'
  | 'Development'
  | 'Support'
  | 'Scanning'
  | 'Evaluation'
  | 'Content';

export type AvailabilityStatus = 'Available' | 'Busy' | 'On Break' | 'On Leave';

export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type TicketStatus =
  | 'Open'
  | 'Assigned'
  | 'Accepted'
  | 'In Progress'
  | 'Escalated'
  | 'Resolved'
  | 'Closed'
  | 'Cancelled';

export type EscalationLevel = 'None' | 'Team Lead' | 'Manager';

export type NavSectionId =
  | 'dashboard'
  | 'all-tickets'
  | 'my-tickets'
  | 'assigned-tickets'
  | 'unassigned-queue'
  | 'team-workload'
  | 'escalations'
  | 'rejection-tracking'
  | 'employees'
  | 'departments-teams'
  | 'reports-analytics'
  | 'audit-logs'
  | 'settings';

export interface Employee {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  title: string;
  department: DepartmentName;
  team: string;
  role: BaseRole;
  isAgent: boolean;
  availability: AvailabilityStatus;
  maxWorkload: number;
  shift: string;
  location: string;
  joinedDate: string;
}

export interface TeamInfo {
  id: string;
  name: string;
  leadId: string;
  shiftCoverage: string;
  focusArea: string;
}

export interface DepartmentInfo {
  name: DepartmentName;
  code: string;
  headId: string;
  description: string;
  slaTargetHours: number;
  teams: TeamInfo[];
}

export interface TicketComment {
  id: string;
  authorId: string;
  content: string;
  isInternal: boolean;
  createdAt: string;
}

export interface TicketAttachment {
  id: string;
  fileName: string;
  fileSize: string;
  fileType: string;
  uploadedById: string;
  uploadedAt: string;
}

export interface StatusHistoryEntry {
  id: string;
  fromStatus: TicketStatus | null;
  toStatus: TicketStatus;
  changedById: string;
  changedAt: string;
  note?: string;
}

export interface ActivityEntry {
  id: string;
  actorId: string;
  action: string;
  detail: string;
  timestamp: string;
}

export interface RejectionRecord {
  id: string;
  agentId: string;
  reason: string;
  rejectedAt: string;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  department: DepartmentName;
  reporterId: string;
  assignedAgentId: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  dueAt: string;
  escalationLevel: EscalationLevel;
  escalationReason?: string;
  escalatedAt?: string;
  flaggedForTeamLead?: boolean;
  cancellationReason?: string;
  resolutionSummary?: string;
  comments: TicketComment[];
  attachments: TicketAttachment[];
  statusHistory: StatusHistoryEntry[];
  activityLog: ActivityEntry[];
  rejections: RejectionRecord[];
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  action: string;
  category: 'Ticket' | 'Assignment' | 'Rejection' | 'Escalation' | 'Employee' | 'System';
  targetId: string;
  summary: string;
  timestamp: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  ticketId?: string;
  severity: 'info' | 'warning' | 'critical';
  createdAt: string;
  read: boolean;
  targetRoles?: DemoRoleKey[];
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

export interface DemoRoleOption {
  key: DemoRoleKey;
  label: string;
  shortLabel: string;
  employeeId: string;
  description: string;
}

export interface TicketFilterPreset {
  status?: TicketStatus | 'ALL' | 'OVERDUE' | 'UNASSIGNED';
  priority?: TicketPriority | 'ALL';
  department?: DepartmentName | 'ALL';
  search?: string;
}

export interface PersistedAppState {
  version: number;
  demoRole: DemoRoleKey;
  theme: 'light' | 'dark';
  employees: Employee[];
  departments: DepartmentInfo[];
  tickets: Ticket[];
  auditLogs: AuditLogEntry[];
  notifications: NotificationItem[];
  nextTicketNumber: number;
}
