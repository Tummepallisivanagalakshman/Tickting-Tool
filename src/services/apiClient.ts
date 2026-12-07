import {
  AuditLogEntry,
  AvailabilityStatus,
  DepartmentInfo,
  DepartmentName,
  Employee,
  EscalationLevel,
  Ticket,
  TicketPriority,
} from '../types/ticketing';

const RAW_API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';

// Accepts either "http://localhost:8000" or "http://localhost:8000/api"
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, '').replace(/\/api$/, '');

export function isFastApiConfigured(): boolean {
  return API_BASE_URL.length > 0;
}

export function getFastApiBaseUrl(): string {
  return API_BASE_URL;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `FastAPI request failed (${response.status})`);
  }

  return (await response.json()) as T;
}

export interface BootstrapPayload {
  employees: Employee[];
  departments: DepartmentInfo[];
  tickets: Ticket[];
  auditLogs: AuditLogEntry[];
}

export const fastApiClient = {
  health: () => requestJson<{ status: string; service: string }>('/api/health'),

  bootstrap: () => requestJson<BootstrapPayload>('/api/bootstrap'),

  createTicket: (payload: {
    title: string;
    description: string;
    department: DepartmentName;
    priority: TicketPriority;
    due_at: string;
    reporter_id: string;
    assigned_agent_id: string | null;
  }) =>
    requestJson<Ticket>('/api/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTicket: (
    ticketId: string,
    payload: {
      title: string;
      description: string;
      department: DepartmentName;
      priority: TicketPriority;
      due_at: string;
      actor_id: string;
    }
  ) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  acceptTicket: (ticketId: string, actor_id: string) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/accept`, {
      method: 'POST',
      body: JSON.stringify({ actor_id }),
    }),

  startWorkingTicket: (ticketId: string, actor_id: string) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/start`, {
      method: 'POST',
      body: JSON.stringify({ actor_id }),
    }),

  claimTicket: (ticketId: string, actor_id: string) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/claim`, {
      method: 'POST',
      body: JSON.stringify({ actor_id }),
    }),

  resolveTicket: (ticketId: string, actor_id: string, resolution_summary: string) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ actor_id, resolution_summary }),
    }),

  closeTicket: (ticketId: string, actor_id: string) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/close`, {
      method: 'POST',
      body: JSON.stringify({ actor_id }),
    }),

  cancelTicket: (ticketId: string, actor_id: string, reason: string) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ actor_id, reason }),
    }),

  escalateTicket: (
    ticketId: string,
    actor_id: string,
    level: Exclude<EscalationLevel, 'None'>,
    reason: string
  ) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/escalate`, {
      method: 'POST',
      body: JSON.stringify({ actor_id, level, reason }),
    }),

  rejectTicket: (ticketId: string, agent_id: string, reason: string) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ agent_id, reason }),
    }),

  reassignTicket: (
    ticketId: string,
    actor_id: string,
    assigned_agent_id: string | null,
    note?: string
  ) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/reassign`, {
      method: 'POST',
      body: JSON.stringify({ actor_id, assigned_agent_id, note }),
    }),

  addComment: (ticketId: string, author_id: string, content: string, is_internal: boolean) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ author_id, content, is_internal }),
    }),

  addAttachment: (
    ticketId: string,
    uploaded_by_id: string,
    file_name: string,
    file_size: string,
    file_type: string
  ) =>
    requestJson<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/attachments`, {
      method: 'POST',
      body: JSON.stringify({ uploaded_by_id, file_name, file_size, file_type }),
    }),

  updateAvailability: (employeeId: string, availability: AvailabilityStatus) =>
    requestJson<{ id: string; availability: AvailabilityStatus }>(
      `/api/employees/${encodeURIComponent(employeeId)}/availability`,
      {
        method: 'PATCH',
        body: JSON.stringify({ availability }),
      }
    ),

  toggleAgentPermission: (employeeId: string, actor_id: string) =>
    requestJson<{ id: string; isAgent: boolean; maxWorkload: number }>(
      `/api/employees/${encodeURIComponent(employeeId)}/agent-permission`,
      {
        method: 'PATCH',
        body: JSON.stringify({ actor_id }),
      }
    ),

  resetDatabase: () =>
    requestJson<{ status: string }>('/api/reset', {
      method: 'POST',
    }),
};
