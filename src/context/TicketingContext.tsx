import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createSeedState } from '../data/seedData';
import {
  AuditLogEntry,
  AvailabilityStatus,
  DemoRoleKey,
  DepartmentName,
  Employee,
  EscalationLevel,
  NavSectionId,
  NotificationItem,
  PersistedAppState,
  Ticket,
  TicketFilterPreset,
  TicketPriority,
  ToastMessage,
} from '../types/ticketing';
import {
  canRoleAccessNav,
  DEMO_ROLE_OPTIONS,
  getActiveRejections,
  MANAGER_REJECTION_ESCALATION_THRESHOLD,
  TEAM_LEAD_REJECTION_FLAG_THRESHOLD,
} from '../utils/ticketingHelpers';
import { fastApiClient, isFastApiConfigured } from '../services/apiClient';

const STORAGE_KEY = 'meridian_desk_prototype_state_v1';

interface CreateTicketInput {
  title: string;
  description: string;
  department: DepartmentName;
  priority: TicketPriority;
  dueAt: string;
  assignedAgentId: string | null;
}

interface EditTicketInput {
  title: string;
  description: string;
  department: DepartmentName;
  priority: TicketPriority;
  dueAt: string;
}

interface TicketingContextValue {
  state: PersistedAppState;
  activeNav: NavSectionId;
  selectedTicketId: string | null;
  filterPreset: TicketFilterPreset | null;
  currentUser: Employee;
  toasts: ToastMessage[];
  navigateTo: (nav: NavSectionId, preset?: TicketFilterPreset | null) => void;
  openTicketDetail: (ticketId: string) => void;
  closeTicketDetail: () => void;
  clearFilterPreset: () => void;
  setDemoRole: (role: DemoRoleKey) => void;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Ticket operations
  createTicket: (input: CreateTicketInput) => Ticket;
  editTicket: (ticketId: string, input: EditTicketInput) => void;
  acceptTicket: (ticketId: string) => void;
  startWorkingTicket: (ticketId: string) => void;
  claimTicket: (ticketId: string) => void;
  resolveTicket: (ticketId: string, resolutionSummary: string) => void;
  closeTicket: (ticketId: string) => void;
  cancelTicket: (ticketId: string, reason: string) => void;
  escalateTicket: (ticketId: string, level: EscalationLevel, reason: string) => void;
  rejectTicket: (ticketId: string, reason: string) => void;
  reassignTicket: (ticketId: string, agentId: string | null, note?: string) => void;
  addComment: (ticketId: string, content: string, isInternal: boolean) => void;
  addAttachment: (ticketId: string, fileName: string, fileSize: string, fileType: string) => void;

  // Employee & directory operations
  updateEmployeeAvailability: (employeeId: string, availability: AvailabilityStatus) => void;
  toggleEmployeeAgentPermission: (employeeId: string) => void;

  // Notifications & prototype reset
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
}

const TicketingContext = createContext<TicketingContextValue | null>(null);

function loadInitialState(): PersistedAppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedAppState;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.tickets) && Array.isArray(parsed.employees)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed state if storage is unavailable or corrupted
  }
  return createSeedState();
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const TicketingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedAppState>(() => loadInitialState());
  const [activeNav, setActiveNav] = useState<NavSectionId>('dashboard');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [filterPreset, setFilterPreset] = useState<TicketFilterPreset | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Persist to localStorage on state changes
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in sandboxed iframes
    }
  }, [state]);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  // Hydrate from Python FastAPI backend when VITE_API_BASE_URL is configured
  useEffect(() => {
    if (!isFastApiConfigured()) return;
    let cancelled = false;
    fastApiClient
      .bootstrap()
      .then((data) => {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          employees: data.employees,
          departments: data.departments,
          tickets: data.tickets,
          auditLogs: data.auditLogs,
        }));
      })
      .catch(() => {
        // Keep local prototype state if FastAPI server is unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUser = useMemo(() => {
    const roleMeta =
      DEMO_ROLE_OPTIONS.find((r) => r.key === state.demoRole) ?? DEMO_ROLE_OPTIONS[1];
    return (
      state.employees.find((e) => e.id === roleMeta.employeeId) ?? state.employees[0]
    );
  }, [state.demoRole, state.employees]);

  const pushToast = (toast: Omit<ToastMessage, 'id'>) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const navigateTo = (nav: NavSectionId, preset: TicketFilterPreset | null = null) => {
    setActiveNav(nav);
    setSelectedTicketId(null);
    setFilterPreset(preset);
  };

  const openTicketDetail = (ticketId: string) => {
    setSelectedTicketId(ticketId);
  };

  const closeTicketDetail = () => {
    setSelectedTicketId(null);
  };

  const clearFilterPreset = () => {
    setFilterPreset(null);
  };

  const setDemoRole = (role: DemoRoleKey) => {
    const meta = DEMO_ROLE_OPTIONS.find((r) => r.key === role);
    setState((prev) => ({ ...prev, demoRole: role }));
    if (!canRoleAccessNav(role, activeNav)) {
      setActiveNav('dashboard');
      setSelectedTicketId(null);
    }
    pushToast({
      title: `Switched demo role to ${meta?.label ?? role}`,
      description: 'Navigation and ticket actions updated for this demo persona.',
      variant: 'info',
    });
  };

  const setTheme = (theme: 'light' | 'dark') => {
    setState((prev) => ({ ...prev, theme }));
  };

  const toggleTheme = () => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  };

  const appendAudit = (
    prevLogs: AuditLogEntry[],
    action: string,
    category: AuditLogEntry['category'],
    targetId: string,
    summary: string
  ): AuditLogEntry[] => [
    {
      id: makeId('aud'),
      actorId: currentUser.id,
      action,
      category,
      targetId,
      summary,
      timestamp: new Date().toISOString(),
    },
    ...prevLogs,
  ];

  const appendNotification = (
    prevNotifications: NotificationItem[],
    item: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>
  ): NotificationItem[] => [
    {
      ...item,
      id: makeId('ntf'),
      createdAt: new Date().toISOString(),
      read: false,
    },
    ...prevNotifications,
  ];

  const createTicket = (input: CreateTicketInput): Ticket => {
    const now = new Date().toISOString();
    const ticketId = `MRD-${state.nextTicketNumber}`;
    const initialStatus = input.assignedAgentId ? 'Assigned' : 'Open';
    const assignedAgent = state.employees.find((e) => e.id === input.assignedAgentId);

    const newTicket: Ticket = {
      id: ticketId,
      title: input.title.trim(),
      description: input.description.trim(),
      department: input.department,
      reporterId: currentUser.id,
      assignedAgentId: input.assignedAgentId,
      priority: input.priority,
      status: initialStatus,
      createdAt: now,
      updatedAt: now,
      dueAt: input.dueAt,
      escalationLevel: 'None',
      flaggedForTeamLead: false,
      comments: [],
      attachments: [],
      statusHistory: [
        {
          id: makeId('sh'),
          fromStatus: null,
          toStatus: initialStatus,
          changedById: currentUser.id,
          changedAt: now,
          note: assignedAgent ? `Created and assigned to ${assignedAgent.name}` : 'Ticket submitted',
        },
      ],
      activityLog: [
        {
          id: makeId('act'),
          actorId: currentUser.id,
          action: 'Ticket Created',
          detail: `Submitted under ${input.department} (${input.priority} priority)`,
          timestamp: now,
        },
      ],
      rejections: [],
    };

    setState((prev) => ({
      ...prev,
      nextTicketNumber: prev.nextTicketNumber + 1,
      tickets: [newTicket, ...prev.tickets],
      auditLogs: appendAudit(
        prev.auditLogs,
        'Ticket Created',
        'Ticket',
        ticketId,
        `${currentUser.name} created "${newTicket.title}" in ${newTicket.department}.`
      ),
      notifications: appendNotification(prev.notifications, {
        title: `New Ticket Created: ${ticketId}`,
        message: `${newTicket.title} (${newTicket.department})`,
        ticketId,
        severity: newTicket.priority === 'Critical' ? 'critical' : 'info',
      }),
    }));

    pushToast({
      title: `Ticket ${ticketId} created`,
      description: 'Dashboard metrics and queues updated.',
      variant: 'success',
    });

    return newTicket;
  };

  const editTicket = (ticketId: string, input: EditTicketInput) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          title: input.title.trim(),
          description: input.description.trim(),
          department: input.department,
          priority: input.priority,
          dueAt: input.dueAt,
          updatedAt: now,
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Ticket Updated',
              detail: `Updated details (${input.department} · ${input.priority} priority)`,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Ticket Edited',
        'Ticket',
        ticketId,
        `${currentUser.name} updated ticket details for ${ticketId}.`
      ),
    }));
    pushToast({ title: `Saved changes to ${ticketId}`, variant: 'success' });
  };

  const acceptTicket = (ticketId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          status: 'Accepted',
          updatedAt: now,
          statusHistory: [
            ...t.statusHistory,
            {
              id: makeId('sh'),
              fromStatus: t.status,
              toStatus: 'Accepted',
              changedById: currentUser.id,
              changedAt: now,
              note: 'Assignment accepted by agent',
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Accepted Assignment',
              detail: `${currentUser.name} accepted responsibility for this ticket`,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Assignment Accepted',
        'Assignment',
        ticketId,
        `${currentUser.name} accepted assigned ticket ${ticketId}.`
      ),
    }));
    pushToast({ title: `Accepted ${ticketId}`, description: 'Ready to start working.', variant: 'success' });
  };

  const startWorkingTicket = (ticketId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          status: 'In Progress',
          updatedAt: now,
          statusHistory: [
            ...t.statusHistory,
            {
              id: makeId('sh'),
              fromStatus: t.status,
              toStatus: 'In Progress',
              changedById: currentUser.id,
              changedAt: now,
              note: 'Agent started active work',
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Started Work',
              detail: `${currentUser.name} moved ticket to In Progress`,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Work Started',
        'Ticket',
        ticketId,
        `${currentUser.name} moved ${ticketId} to In Progress.`
      ),
    }));
    pushToast({ title: `${ticketId} is now In Progress`, variant: 'info' });
  };

  const claimTicket = (ticketId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          assignedAgentId: currentUser.id,
          status: 'Accepted',
          updatedAt: now,
          statusHistory: [
            ...t.statusHistory,
            {
              id: makeId('sh'),
              fromStatus: t.status,
              toStatus: 'Accepted',
              changedById: currentUser.id,
              changedAt: now,
              note: `Claimed from Unassigned Queue by ${currentUser.name}`,
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Claimed Ticket',
              detail: `${currentUser.name} claimed ticket from Unassigned Queue`,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Ticket Claimed',
        'Assignment',
        ticketId,
        `${currentUser.name} claimed unassigned ticket ${ticketId}.`
      ),
    }));
    pushToast({
      title: `Claimed ${ticketId}`,
      description: 'Moved to your Assigned Tickets queue.',
      variant: 'success',
    });
  };

  const resolveTicket = (ticketId: string, resolutionSummary: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          status: 'Resolved',
          resolutionSummary: resolutionSummary.trim(),
          updatedAt: now,
          statusHistory: [
            ...t.statusHistory,
            {
              id: makeId('sh'),
              fromStatus: t.status,
              toStatus: 'Resolved',
              changedById: currentUser.id,
              changedAt: now,
              note: resolutionSummary.trim(),
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Resolved Ticket',
              detail: resolutionSummary.trim(),
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Ticket Resolved',
        'Ticket',
        ticketId,
        `${currentUser.name} resolved ${ticketId}: ${resolutionSummary.trim()}`
      ),
      notifications: appendNotification(prev.notifications, {
        title: `Ticket Resolved: ${ticketId}`,
        message: resolutionSummary.trim(),
        ticketId,
        severity: 'info',
      }),
    }));
    pushToast({ title: `Resolved ${ticketId}`, description: 'Resolution summary saved.', variant: 'success' });
  };

  const closeTicket = (ticketId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          status: 'Closed',
          updatedAt: now,
          statusHistory: [
            ...t.statusHistory,
            {
              id: makeId('sh'),
              fromStatus: t.status,
              toStatus: 'Closed',
              changedById: currentUser.id,
              changedAt: now,
              note: 'Ticket verified and closed',
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Closed Ticket',
              detail: `${currentUser.name} closed the ticket`,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Ticket Closed',
        'Ticket',
        ticketId,
        `${currentUser.name} closed ticket ${ticketId}.`
      ),
    }));
    pushToast({ title: `Closed ${ticketId}`, variant: 'success' });
  };

  const cancelTicket = (ticketId: string, reason: string) => {
    const now = new Date().toISOString();
    const cleanReason = reason.trim();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          status: 'Cancelled',
          assignedAgentId: null,
          cancellationReason: cleanReason,
          updatedAt: now,
          statusHistory: [
            ...t.statusHistory,
            {
              id: makeId('sh'),
              fromStatus: t.status,
              toStatus: 'Cancelled',
              changedById: currentUser.id,
              changedAt: now,
              note: cleanReason,
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Cancelled Ticket',
              detail: cleanReason,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Ticket Cancelled',
        'Ticket',
        ticketId,
        `${currentUser.name} cancelled ${ticketId}. Reason: ${cleanReason}`
      ),
    }));
    pushToast({ title: `Cancelled ${ticketId}`, description: 'Cancellation reason recorded.', variant: 'warning' });
  };

  const escalateTicket = (ticketId: string, level: EscalationLevel, reason: string) => {
    const now = new Date().toISOString();
    const cleanReason = reason.trim();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          status: 'Escalated',
          escalationLevel: level,
          escalationReason: cleanReason,
          escalatedAt: now,
          flaggedForTeamLead: level === 'Team Lead' || level === 'Manager' ? true : t.flaggedForTeamLead,
          updatedAt: now,
          statusHistory: [
            ...t.statusHistory,
            {
              id: makeId('sh'),
              fromStatus: t.status,
              toStatus: 'Escalated',
              changedById: currentUser.id,
              changedAt: now,
              note: `Escalated to ${level}: ${cleanReason}`,
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: `Escalated to ${level}`,
              detail: cleanReason,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        `Escalated to ${level}`,
        'Escalation',
        ticketId,
        `${currentUser.name} escalated ${ticketId} to ${level}. Reason: ${cleanReason}`
      ),
      notifications: appendNotification(prev.notifications, {
        title: `Escalated to ${level}: ${ticketId}`,
        message: cleanReason,
        ticketId,
        severity: level === 'Manager' ? 'critical' : 'warning',
      }),
    }));
    pushToast({
      title: `Escalated ${ticketId} to ${level}`,
      description: 'Ticket now appears in the Escalations center.',
      variant: 'warning',
    });
  };

  const rejectTicket = (ticketId: string, reason: string) => {
    const now = new Date().toISOString();
    const cleanReason = reason.trim();
    const targetTicket = state.tickets.find((t) => t.id === ticketId);
    if (!targetTicket) return;

    const newRejection = {
      id: makeId('rej'),
      agentId: currentUser.id,
      reason: cleanReason,
      rejectedAt: now,
    };

    const updatedRejections = [...targetTicket.rejections, newRejection];
    const activeCount = getActiveRejections(updatedRejections).length;

    const triggersManagerEscalation = activeCount >= MANAGER_REJECTION_ESCALATION_THRESHOLD;
    const triggersTeamLeadFlag = activeCount >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD;

    const nextStatus = triggersManagerEscalation ? 'Escalated' : 'Open';
    const nextEscalationLevel: EscalationLevel = triggersManagerEscalation
      ? 'Manager'
      : triggersTeamLeadFlag
        ? 'Team Lead'
        : targetTicket.escalationLevel;

    const autoEscalationReason = triggersManagerEscalation
      ? `Auto-escalated to Manager after reaching ${activeCount} active rejections within 14 days.`
      : triggersTeamLeadFlag
        ? `Auto-flagged for Team Lead after reaching ${activeCount} active rejections within 14 days.`
        : targetTicket.escalationReason;

    setState((prev) => {
      let nextNotifications = prev.notifications;
      if (triggersManagerEscalation) {
        nextNotifications = appendNotification(nextNotifications, {
          title: `Manager Auto-Escalation: ${ticketId}`,
          message: `Reached ${activeCount} active rejections in 14 days. Immediate Manager review required.`,
          ticketId,
          severity: 'critical',
        });
      } else if (triggersTeamLeadFlag) {
        nextNotifications = appendNotification(nextNotifications, {
          title: `Team Lead Flag Triggered: ${ticketId}`,
          message: `Reached ${activeCount} active rejections in 14 days. Flagged for Team Lead triage.`,
          ticketId,
          severity: 'warning',
        });
      }

      return {
        ...prev,
        tickets: prev.tickets.map((t) => {
          if (t.id !== ticketId) return t;
          const extraActivities = [];
          if (triggersManagerEscalation) {
            extraActivities.push({
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Auto-Escalated to Manager',
              detail: `Reached ${activeCount} active rejections within 14-day window`,
              timestamp: now,
            });
          } else if (triggersTeamLeadFlag) {
            extraActivities.push({
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Auto-Flagged for Team Lead',
              detail: `Reached ${activeCount} active rejections within 14-day window`,
              timestamp: now,
            });
          }

          return {
            ...t,
            assignedAgentId: null,
            status: nextStatus,
            escalationLevel: nextEscalationLevel,
            escalationReason: autoEscalationReason,
            escalatedAt: triggersTeamLeadFlag || triggersManagerEscalation ? now : t.escalatedAt,
            flaggedForTeamLead: triggersTeamLeadFlag || t.flaggedForTeamLead,
            rejections: updatedRejections,
            updatedAt: now,
            statusHistory: [
              ...t.statusHistory,
              {
                id: makeId('sh'),
                fromStatus: t.status,
                toStatus: nextStatus,
                changedById: currentUser.id,
                changedAt: now,
                note: `Rejected by ${currentUser.name}: ${cleanReason}`,
              },
            ],
            activityLog: [
              ...extraActivities,
              {
                id: makeId('act'),
                actorId: currentUser.id,
                action: 'Rejected Assignment',
                detail: `${cleanReason} (Active 14d count: ${activeCount})`,
                timestamp: now,
              },
              ...t.activityLog,
            ],
          };
        }),
        auditLogs: appendAudit(
          prev.auditLogs,
          triggersManagerEscalation
            ? 'Rejection & Manager Escalation'
            : triggersTeamLeadFlag
              ? 'Rejection & Team Lead Flag'
              : 'Assignment Rejected',
          'Rejection',
          ticketId,
          `${currentUser.name} rejected ${ticketId} (Active 14d count: ${activeCount}). Reason: ${cleanReason}`
        ),
        notifications: nextNotifications,
      };
    });

    if (triggersManagerEscalation) {
      pushToast({
        title: `${ticketId} auto-escalated to Manager`,
        description: `Reached ${activeCount} active rejections within 14 days.`,
        variant: 'error',
      });
    } else if (triggersTeamLeadFlag) {
      pushToast({
        title: `${ticketId} flagged for Team Lead`,
        description: `Reached ${activeCount} active rejections within 14 days.`,
        variant: 'warning',
      });
    } else {
      pushToast({
        title: `Assignment rejected for ${ticketId}`,
        description: `Returned to Unassigned Queue (${activeCount} active rejection${activeCount === 1 ? '' : 's'} in 14d).`,
        variant: 'info',
      });
    }
  };

  const reassignTicket = (ticketId: string, agentId: string | null, note?: string) => {
    const now = new Date().toISOString();
    const targetAgent = state.employees.find((e) => e.id === agentId);
    const detailText = targetAgent
      ? `Assigned to ${targetAgent.name}${note ? ` — ${note.trim()}` : ''}`
      : `Returned to Unassigned Queue${note ? ` — ${note.trim()}` : ''}`;

    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        const nextStatus = agentId
          ? t.status === 'Open' || t.status === 'Escalated'
            ? 'Assigned'
            : t.status
          : 'Open';
        return {
          ...t,
          assignedAgentId: agentId,
          status: nextStatus,
          updatedAt: now,
          statusHistory:
            nextStatus !== t.status
              ? [
                  ...t.statusHistory,
                  {
                    id: makeId('sh'),
                    fromStatus: t.status,
                    toStatus: nextStatus,
                    changedById: currentUser.id,
                    changedAt: now,
                    note: detailText,
                  },
                ]
              : t.statusHistory,
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: agentId ? 'Reassigned Ticket' : 'Unassigned Ticket',
              detail: detailText,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        agentId ? 'Ticket Reassigned' : 'Ticket Unassigned',
        'Assignment',
        ticketId,
        `${currentUser.name}: ${detailText} (${ticketId})`
      ),
      notifications: targetAgent
        ? appendNotification(prev.notifications, {
            title: `Ticket Assigned: ${ticketId}`,
            message: `Assigned to ${targetAgent.name} by ${currentUser.name}.`,
            ticketId,
            severity: 'info',
          })
        : prev.notifications,
    }));

    pushToast({
      title: targetAgent ? `Assigned ${ticketId} to ${targetAgent.name}` : `Unassigned ${ticketId}`,
      description: 'Team workload metrics updated.',
      variant: 'success',
    });
  };

  const addComment = (ticketId: string, content: string, isInternal: boolean) => {
    const clean = content.trim();
    if (!clean) return;
    const now = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          updatedAt: now,
          comments: [
            ...t.comments,
            {
              id: makeId('cmt'),
              authorId: currentUser.id,
              content: clean,
              isInternal,
              createdAt: now,
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: isInternal ? 'Internal Update Added' : 'Public Comment Added',
              detail: clean.length > 90 ? `${clean.slice(0, 90)}…` : clean,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        isInternal ? 'Internal Note Added' : 'Comment Added',
        'Ticket',
        ticketId,
        `${currentUser.name} added ${isInternal ? 'an internal update' : 'a comment'} on ${ticketId}.`
      ),
    }));

    pushToast({
      title: isInternal ? 'Internal update posted' : 'Comment added',
      variant: 'success',
    });
  };

  const addAttachment = (
    ticketId: string,
    fileName: string,
    fileSize: string,
    fileType: string
  ) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          updatedAt: now,
          attachments: [
            ...t.attachments,
            {
              id: makeId('att'),
              fileName,
              fileSize,
              fileType,
              uploadedById: currentUser.id,
              uploadedAt: now,
            },
          ],
          activityLog: [
            {
              id: makeId('act'),
              actorId: currentUser.id,
              action: 'Attachment Added (Demo)',
              detail: `Attached ${fileName} (${fileSize}) — prototype metadata only`,
              timestamp: now,
            },
            ...t.activityLog,
          ],
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Attachment Added',
        'Ticket',
        ticketId,
        `${currentUser.name} attached demo file "${fileName}" to ${ticketId}.`
      ),
    }));

    pushToast({
      title: `Attached ${fileName}`,
      description: 'Prototype file metadata recorded (no server upload).',
      variant: 'info',
    });
  };

  const updateEmployeeAvailability = (employeeId: string, availability: AvailabilityStatus) => {
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!emp) return;

    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === employeeId ? { ...e, availability } : e
      ),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Availability Updated',
        'Employee',
        emp.employeeCode,
        `${emp.name} status updated to ${availability}.`
      ),
    }));

    pushToast({
      title: `${emp.name} marked as ${availability}`,
      variant: 'info',
    });
  };

  const toggleEmployeeAgentPermission = (employeeId: string) => {
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!emp) return;
    const nextIsAgent = !emp.isAgent;

    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === employeeId
          ? {
              ...e,
              isAgent: nextIsAgent,
              maxWorkload: nextIsAgent && e.maxWorkload === 0 ? 5 : e.maxWorkload,
            }
          : e
      ),
      auditLogs: appendAudit(
        prev.auditLogs,
        'Agent Permission Changed',
        'Employee',
        emp.employeeCode,
        `${currentUser.name} ${nextIsAgent ? 'granted' : 'revoked'} Agent permissions on ${emp.name}'s single employee account.`
      ),
    }));

    pushToast({
      title: nextIsAgent
        ? `Granted Agent permissions to ${emp.name}`
        : `Revoked Agent permissions from ${emp.name}`,
      description: 'Updated directly on their unified employee profile.',
      variant: 'success',
    });
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const resetDemoData = () => {
    const fresh = createSeedState();
    setState((prev) => ({ ...fresh, theme: prev.theme }));
    setSelectedTicketId(null);
    setFilterPreset(null);
    setActiveNav('dashboard');
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    pushToast({
      title: 'Demo dataset restored',
      description: 'All tickets, rejections, workloads, and audit logs reset to initial sample state.',
      variant: 'info',
    });
  };

  const value: TicketingContextValue = {
    state,
    activeNav,
    selectedTicketId,
    filterPreset,
    currentUser,
    toasts,
    navigateTo,
    openTicketDetail,
    closeTicketDetail,
    clearFilterPreset,
    setDemoRole,
    toggleTheme,
    setTheme,
    pushToast,
    dismissToast,
    createTicket,
    editTicket,
    acceptTicket,
    startWorkingTicket,
    claimTicket,
    resolveTicket,
    closeTicket,
    cancelTicket,
    escalateTicket,
    rejectTicket,
    reassignTicket,
    addComment,
    addAttachment,
    updateEmployeeAvailability,
    toggleEmployeeAgentPermission,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };

  return <TicketingContext.Provider value={value}>{children}</TicketingContext.Provider>;
};

export function useTicketing(): TicketingContextValue {
  const ctx = useContext(TicketingContext);
  if (!ctx) {
    throw new Error('useTicketing must be used inside TicketingProvider');
  }
  return ctx;
}
