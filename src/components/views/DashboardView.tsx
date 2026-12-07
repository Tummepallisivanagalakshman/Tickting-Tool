import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Inbox,
  PlayCircle,
  Ticket as TicketIcon,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTicketing } from '../../context/TicketingContext';
import {
  ALL_PRIORITIES,
  canRoleAccessNav,
  computeAgentActiveTicketCount,
  formatRelativeTime,
  isTicketActive,
  isTicketOverdue,
} from '../../utils/ticketingHelpers';
import { AvailabilityIndicator, TicketStatusIndicator } from '../common/StatusDisplay';

interface DashboardViewProps {
  onOpenCreateTicket: () => void;
}

const PRIORITY_COLORS: Record<string, string> = {
  Critical: '#dc2626',
  High: '#d97706',
  Medium: '#2563eb',
  Low: '#64748b',
};

export const DashboardView: React.FC<DashboardViewProps> = ({ onOpenCreateTicket }) => {
  const { state, currentUser, navigateTo, openTicketDetail } = useTicketing();

  const empMap = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees]
  );

  // Scoped metrics: regular Employee sees their own ticket summary + company highlights,
  // while Agent / Lead / Manager / HR / Admin see full operational queue totals.
  const isRegularEmployee = state.demoRole === 'employee';
  const relevantTickets = useMemo(() => {
    if (isRegularEmployee) {
      return state.tickets.filter((t) => t.reporterId === currentUser.id);
    }
    return state.tickets;
  }, [state.tickets, isRegularEmployee, currentUser.id]);

  const metrics = useMemo(() => {
    const total = relevantTickets.length;
    const open = relevantTickets.filter(
      (t) => t.status === 'Open' || t.status === 'Assigned' || t.status === 'Accepted'
    ).length;
    const inProgress = relevantTickets.filter(
      (t) => t.status === 'In Progress' || t.status === 'Escalated'
    ).length;
    const resolved = relevantTickets.filter(
      (t) => t.status === 'Resolved' || t.status === 'Closed'
    ).length;
    const unassigned = relevantTickets.filter(
      (t) => t.assignedAgentId === null && isTicketActive(t.status)
    ).length;
    const overdue = relevantTickets.filter((t) => isTicketOverdue(t)).length;

    return { total, open, inProgress, resolved, unassigned, overdue };
  }, [relevantTickets]);

  const mySubmittedActive = useMemo(
    () =>
      state.tickets.filter(
        (t) => t.reporterId === currentUser.id && isTicketActive(t.status)
      ).length,
    [state.tickets, currentUser.id]
  );

  const myAssignedActive = useMemo(
    () =>
      state.tickets.filter(
        (t) => t.assignedAgentId === currentUser.id && isTicketActive(t.status)
      ).length,
    [state.tickets, currentUser.id]
  );

  // 14-day ticket trends computed dynamically from ticket timestamps
  const trendData = useMemo(() => {
    const days: Array<{ label: string; created: number; resolved: number }> = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
      const label = dayStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      const created = state.tickets.filter((t) => {
        const ts = new Date(t.createdAt).getTime();
        return ts >= dayStart.getTime() && ts < dayEnd.getTime();
      }).length;

      const resolved = state.tickets.filter((t) =>
        t.statusHistory.some((h) => {
          const ts = new Date(h.changedAt).getTime();
          return (
            (h.toStatus === 'Resolved' || h.toStatus === 'Closed') &&
            ts >= dayStart.getTime() &&
            ts < dayEnd.getTime()
          );
        })
      ).length;

      days.push({ label, created, resolved });
    }
    return days;
  }, [state.tickets]);

  const priorityData = useMemo(() => {
    return ALL_PRIORITIES.map((priority) => {
      const count = relevantTickets.filter((t) => t.priority === priority).length;
      const pct =
        relevantTickets.length > 0 ? Math.round((count / relevantTickets.length) * 100) : 0;
      return { priority, count, pct };
    });
  }, [relevantTickets]);

  const teamWorkloadList = useMemo(() => {
    return state.employees
      .filter((e) => e.isAgent && e.maxWorkload > 0)
      .map((emp) => ({
        emp,
        active: computeAgentActiveTicketCount(state.tickets, emp.id),
      }))
      .sort((a, b) => b.active / b.emp.maxWorkload - a.active / a.emp.maxWorkload)
      .slice(0, 6);
  }, [state.employees, state.tickets]);

  const recentActivity = useMemo(() => {
    const flattened = state.tickets.flatMap((ticket) =>
      ticket.activityLog.map((entry) => ({
        ...entry,
        ticketId: ticket.id,
        ticketTitle: ticket.title,
        ticketStatus: ticket.status,
      }))
    );
    return flattened
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 7);
  }, [state.tickets]);

  const isDark = state.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisColor = isDark ? '#94a3b8' : '#64748b';

  const targetTicketNav = canRoleAccessNav(state.demoRole, 'all-tickets')
    ? 'all-tickets'
    : canRoleAccessNav(state.demoRole, 'assigned-tickets')
      ? 'assigned-tickets'
      : 'my-tickets';

  const kpiCards = [
    {
      label: isRegularEmployee ? 'My Total Tickets' : 'Total Tickets',
      value: metrics.total,
      icon: TicketIcon,
      accent: 'text-slate-900 dark:text-slate-100',
      onClick: () => navigateTo(targetTicketNav),
    },
    {
      label: 'Open & Queued',
      value: metrics.open,
      icon: Clock,
      accent: 'text-blue-700 dark:text-blue-400',
      onClick: () => navigateTo(targetTicketNav, { status: 'Open' }),
    },
    {
      label: 'In Progress',
      value: metrics.inProgress,
      icon: PlayCircle,
      accent: 'text-amber-700 dark:text-amber-400',
      onClick: () => navigateTo(targetTicketNav, { status: 'In Progress' }),
    },
    {
      label: 'Resolved & Closed',
      value: metrics.resolved,
      icon: CheckCircle2,
      accent: 'text-emerald-700 dark:text-emerald-400',
      onClick: () => navigateTo(targetTicketNav, { status: 'Resolved' }),
    },
    {
      label: 'Unassigned',
      value: metrics.unassigned,
      icon: Inbox,
      accent: 'text-slate-900 dark:text-slate-100',
      onClick: () =>
        navigateTo(
          canRoleAccessNav(state.demoRole, 'unassigned-queue')
            ? 'unassigned-queue'
            : targetTicketNav,
          { status: 'UNASSIGNED' }
        ),
    },
    {
      label: 'Overdue SLA',
      value: metrics.overdue,
      icon: AlertTriangle,
      accent:
        metrics.overdue > 0
          ? 'text-red-700 dark:text-red-400'
          : 'text-slate-900 dark:text-slate-100',
      onClick: () => navigateTo(targetTicketNav, { status: 'OVERDUE' }),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Operations Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Signed in as <span className="font-medium text-slate-800 dark:text-slate-200">{currentUser.name}</span> ·{' '}
            {currentUser.department} · {currentUser.team}
          </p>
        </div>

        {currentUser.isAgent && (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => navigateTo('my-tickets')}
              className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap"
            >
              My Submissions: <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{mySubmittedActive}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('assigned-tickets')}
              className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap"
            >
              Assigned Queue: <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">{myAssignedActive}</span>
            </button>
          </div>
        )}
      </div>

      {/* 6 KPI Stat Grid */}
      <section aria-label="Key ticketing metrics" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="text-left p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                  {card.label}
                </span>
                <Icon className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <p className={`text-2xl font-display font-bold font-mono tabular-nums mt-2.5 ${card.accent}`}>
                {card.value}
              </p>
            </button>
          );
        })}
      </section>

      {/* Charts Row: Ticket Trends + Priority Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 14-Day Ticket Trends */}
        <section className="lg:col-span-2 p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                14-Day Ticket Volume & Resolution Trends
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Daily tickets created vs. resolved across internal departments
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 shrink-0">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
                Created
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                Resolved
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: isDark ? '#f1f5f9' : '#0f172a',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="#2563eb"
                  fillOpacity={isDark ? 0.16 : 0.08}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#16a34a"
                  strokeWidth={2}
                  fill="#16a34a"
                  fillOpacity={isDark ? 0.14 : 0.08}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Priority Distribution */}
        <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ticket Priority Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Breakdown across {relevantTickets.length} tracked tickets
            </p>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="priority"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: isDark ? '#f1f5f9' : '#0f172a',
                  }}
                />
                <Bar dataKey="count" name="Tickets" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {priorityData.map((entry) => (
                    <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
            {priorityData.map((item) => (
              <div key={item.priority} className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">{item.priority}</span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {item.count} <span className="text-slate-400">({item.pct}%)</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Row: Team Workload Snapshot + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Team Workload Snapshot */}
        <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Team Workload Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Active ticket load against agent shift capacity
              </p>
            </div>
            {canRoleAccessNav(state.demoRole, 'team-workload') && (
              <button
                type="button"
                onClick={() => navigateTo('team-workload')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 whitespace-nowrap"
              >
                Full View
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {teamWorkloadList.map(({ emp, active }) => {
              const ratio = emp.maxWorkload > 0 ? Math.min(100, (active / emp.maxWorkload) * 100) : 0;
              const isHigh = ratio >= 80;
              return (
                <div
                  key={emp.id}
                  className="px-5 py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {emp.name}
                      </p>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {emp.team}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3">
                      <div className="flex-1 max-w-[180px] h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isHigh ? 'bg-amber-600' : 'bg-blue-600'
                          }`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                        {active} / {emp.maxWorkload}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <AvailabilityIndicator availability={emp.availability} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Activity Stream */}
        <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent Ticket Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live updates across submissions, assignments, and escalations
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCreateTicket}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              + New Ticket
            </button>
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {recentActivity.map((item) => {
              const actor = empMap.get(item.actorId);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openTicketDetail(item.ticketId)}
                    className="w-full text-left px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 text-xs">
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                          {item.ticketId}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.action}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                        {formatRelativeTime(item.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-1">
                      {actor?.name ?? 'System'}: {item.detail}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                      <TicketStatusIndicator status={item.ticketStatus} />
                      <span>·</span>
                      <span className="truncate">{item.ticketTitle}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
};
