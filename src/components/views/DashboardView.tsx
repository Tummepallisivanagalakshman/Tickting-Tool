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

const getPriorityColor = (priority: string, isDark: boolean): string => {
  switch (priority) {
    case 'Critical':
      return '#dc2626';
    case 'High':
      return '#d97706';
    case 'Medium':
      return isDark ? '#38bdf8' : '#0369a1';
    default:
      return isDark ? '#64748b' : '#475569';
  }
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
  const gridStroke = isDark ? '#183052' : '#d8e3f0';
  const axisColor = isDark ? '#93b4d8' : '#526d8e';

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
      accent: 'text-[#0c2340] dark:text-slate-100',
      onClick: () => navigateTo(targetTicketNav),
    },
    {
      label: 'Open & Queued',
      value: metrics.open,
      icon: Clock,
      accent: 'text-[#0369a1] dark:text-sky-400',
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
      accent: 'text-teal-700 dark:text-teal-400',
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
          <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
            Operations Dashboard
          </h1>
          <p className="text-sm text-[#526d8e] dark:text-slate-400 mt-1">
            Signed in as <span className="font-medium text-[#0c2340] dark:text-slate-200">{currentUser.name}</span> ·{' '}
            {currentUser.department} · {currentUser.team}
          </p>
        </div>

        {currentUser.isAgent && (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => navigateTo('my-tickets')}
              className="px-3 py-1.5 rounded-md bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] hover:border-[#0369a1] dark:hover:border-sky-400 text-[#314a68] dark:text-slate-300 transition-colors whitespace-nowrap"
            >
              My Submissions: <span className="font-mono font-semibold text-[#0c2340] dark:text-slate-100">{mySubmittedActive}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('assigned-tickets')}
              className="px-3 py-1.5 rounded-md bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] hover:border-[#0369a1] dark:hover:border-sky-400 text-[#314a68] dark:text-slate-300 transition-colors whitespace-nowrap"
            >
              Assigned Queue: <span className="font-mono font-semibold text-[#0369a1] dark:text-sky-400">{myAssignedActive}</span>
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
              className="text-left p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] hover:border-[#0369a1] dark:hover:border-sky-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0369a1]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#526d8e] dark:text-slate-400 truncate">
                  {card.label}
                </span>
                <Icon className="w-4 h-4 text-[#6680a1] dark:text-slate-400 shrink-0" />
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
        <section className="lg:col-span-2 p-5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
                14-Day Ticket Volume & Resolution Trends
              </h2>
              <p className="text-xs text-[#526d8e] dark:text-slate-400 mt-0.5">
                Daily tickets created vs. resolved across internal departments
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#314a68] dark:text-slate-400 shrink-0">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0369a1] dark:bg-sky-400 inline-block" />
                Created
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-600 dark:bg-teal-400 inline-block" />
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
                    backgroundColor: isDark ? '#0e213d' : '#ffffff',
                    borderColor: isDark ? '#244068' : '#cbd9ea',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: isDark ? '#f0f7ff' : '#0c2340',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke={isDark ? '#38bdf8' : '#0369a1'}
                  strokeWidth={2}
                  fill={isDark ? '#38bdf8' : '#0369a1'}
                  fillOpacity={isDark ? 0.16 : 0.1}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke={isDark ? '#2dd4bf' : '#0d9488'}
                  strokeWidth={2}
                  fill={isDark ? '#2dd4bf' : '#0d9488'}
                  fillOpacity={isDark ? 0.14 : 0.09}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Priority Distribution */}
        <section className="p-5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
              Ticket Priority Distribution
            </h2>
            <p className="text-xs text-[#526d8e] dark:text-slate-400 mt-0.5">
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
                  cursor={{ fill: isDark ? 'rgba(56,189,248,0.08)' : 'rgba(3,105,161,0.05)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0e213d' : '#ffffff',
                    borderColor: isDark ? '#244068' : '#cbd9ea',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: isDark ? '#f0f7ff' : '#0c2340',
                  }}
                />
                <Bar dataKey="count" name="Tickets" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {priorityData.map((entry) => (
                    <Cell key={entry.priority} fill={getPriorityColor(entry.priority, isDark)} />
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
        <section className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e4edf7] dark:border-[#183052] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
                Team Workload Overview
              </h2>
              <p className="text-xs text-[#526d8e] dark:text-slate-400 mt-0.5">
                Active ticket load against agent shift capacity
              </p>
            </div>
            {canRoleAccessNav(state.demoRole, 'team-workload') && (
              <button
                type="button"
                onClick={() => navigateTo('team-workload')}
                className="text-xs font-medium text-[#0369a1] dark:text-sky-400 hover:underline flex items-center gap-1 whitespace-nowrap"
              >
                Full View
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="divide-y divide-[#eef4fb] dark:divide-[#183052]">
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
                      <p className="text-sm font-medium text-[#0c2340] dark:text-slate-100 truncate">
                        {emp.name}
                      </p>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-[#526d8e] dark:text-slate-400 truncate">
                        {emp.team}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3">
                      <div className="flex-1 max-w-[180px] h-1.5 rounded-full bg-[#dce7f4] dark:bg-[#06101f] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isHigh ? 'bg-amber-600' : 'bg-[#0369a1] dark:bg-sky-400'
                          }`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-xs text-[#314a68] dark:text-slate-400">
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
        <section className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#e4edf7] dark:border-[#183052] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
                Recent Ticket Activity
              </h2>
              <p className="text-xs text-[#526d8e] dark:text-slate-400 mt-0.5">
                Live updates across submissions, assignments, and escalations
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCreateTicket}
              className="text-xs font-medium text-[#0369a1] dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              + New Ticket
            </button>
          </div>

          <ul className="divide-y divide-[#eef4fb] dark:divide-[#183052] flex-1">
            {recentActivity.map((item) => {
              const actor = empMap.get(item.actorId);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openTicketDetail(item.ticketId)}
                    className="w-full text-left px-5 py-3 hover:bg-[#f1f6fc] dark:hover:bg-[#132b4f] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 text-xs">
                        <span className="font-mono font-semibold text-[#0369a1] dark:text-sky-400 shrink-0">
                          {item.ticketId}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-[#0c2340] dark:text-slate-100 truncate">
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
