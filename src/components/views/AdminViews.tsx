import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Info,
  Moon,
  RotateCcw,
  Search,
  Sun,
} from 'lucide-react';
import {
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
import { AuditLogEntry } from '../../types/ticketing';
import {
  ALL_DEPARTMENTS,
  ALL_STATUSES,
  exportTicketsToCsv,
  formatDateTime,
  getActiveRejections,
  isTicketActive,
  isTicketOverdue,
  MANAGER_REJECTION_ESCALATION_THRESHOLD,
  TEAM_LEAD_REJECTION_FLAG_THRESHOLD,
} from '../../utils/ticketingHelpers';

export const ReportsAnalyticsView: React.FC = () => {
  const { state, pushToast } = useTicketing();

  const departmentStats = useMemo(() => {
    return ALL_DEPARTMENTS.map((dept) => {
      const tickets = state.tickets.filter((t) => t.department === dept);
      const active = tickets.filter((t) => isTicketActive(t.status)).length;
      const resolved = tickets.filter(
        (t) => t.status === 'Resolved' || t.status === 'Closed'
      ).length;
      const overdue = tickets.filter((t) => isTicketOverdue(t)).length;
      const activeRejections = tickets.reduce(
        (sum, t) => sum + getActiveRejections(t.rejections).length,
        0
      );
      return {
        department: dept,
        active,
        resolved,
        overdue,
        activeRejections,
        total: tickets.length,
      };
    });
  }, [state.tickets]);

  const statusStats = useMemo(() => {
    return ALL_STATUSES.map((status) => ({
      status,
      count: state.tickets.filter((t) => t.status === status).length,
    })).filter((s) => s.count > 0);
  }, [state.tickets]);

  const agentStats = useMemo(() => {
    return state.employees
      .filter((e) => e.isAgent)
      .map((emp) => {
        const assignedActive = state.tickets.filter(
          (t) => t.assignedAgentId === emp.id && isTicketActive(t.status)
        ).length;
        const resolved = state.tickets.filter(
          (t) =>
            t.assignedAgentId === emp.id &&
            (t.status === 'Resolved' || t.status === 'Closed')
        ).length;
        const rejectionsSubmitted = state.tickets.reduce(
          (acc, t) => acc + t.rejections.filter((r) => r.agentId === emp.id).length,
          0
        );
        return { emp, assignedActive, resolved, rejectionsSubmitted };
      })
      .sort((a, b) => b.resolved + b.assignedActive - (a.resolved + a.assignedActive));
  }, [state.employees, state.tickets]);

  const resolutionRate = useMemo(() => {
    const nonCancelled = state.tickets.filter((t) => t.status !== 'Cancelled');
    if (nonCancelled.length === 0) return 0;
    const completed = nonCancelled.filter(
      (t) => t.status === 'Resolved' || t.status === 'Closed'
    ).length;
    return Math.round((completed / nonCancelled.length) * 100);
  }, [state.tickets]);

  const isDark = state.theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisColor = isDark ? '#94a3b8' : '#64748b';

  const handleExportCsv = () => {
    exportTicketsToCsv(state.tickets, state.employees);
    pushToast({
      title: 'CSV report downloaded',
      description: `Exported ${state.tickets.length} live prototype ticket records.`,
      variant: 'success',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Reports & Operational Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Live department throughput, status breakdown, agent workload velocity, and rejection
            insights derived directly from prototype state.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="h-9 px-3.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV Report
        </button>
      </div>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completion Rate</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            {resolutionRate}%
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Overdue</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-1.5">
            {state.tickets.filter((t) => isTicketOverdue(t)).length}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Rejections (14d)</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1.5">
            {state.tickets.reduce((sum, t) => sum + getActiveRejections(t.rejections).length, 0)}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Agents</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {state.employees.filter((e) => e.isAgent).length}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Ticket Volume by Department
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Active vs. Resolved/Closed volume across all seven departments
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={departmentStats}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="department"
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
                <Bar dataKey="active" name="Active" fill="#2563eb" radius={[3, 3, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved/Closed" fill="#16a34a" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Ticket Status Breakdown
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Current lifecycle distribution across all tracked tickets
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusStats} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="status"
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
                <Bar dataKey="count" name="Tickets" radius={[3, 3, 0, 0]} maxBarSize={36}>
                  {statusStats.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={
                        entry.status === 'Escalated'
                          ? '#dc2626'
                          : entry.status === 'Resolved'
                            ? '#16a34a'
                            : entry.status === 'In Progress'
                              ? '#d97706'
                              : '#2563eb'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Agent Performance Table */}
      <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Agent Throughput & Rejection Summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Agent</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4 text-right">Active Assigned</th>
                <th className="py-3 px-4 text-right">Max Capacity</th>
                <th className="py-3 px-4 text-right">Resolved / Closed</th>
                <th className="py-3 px-4 text-right">Rejections Logged</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {agentStats.map(({ emp, assignedActive, resolved, rejectionsSubmitted }) => (
                <tr key={emp.id}>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                    {emp.name}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                    {emp.department} · {emp.team}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100">
                    {assignedActive}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                    {emp.maxWorkload}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {resolved}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                    {rejectionsSubmitted}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export const AuditLogsView: React.FC = () => {
  const { state, openTicketDetail } = useTicketing();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'ALL' | AuditLogEntry['category']>('ALL');

  const empMap = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees]
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.auditLogs.filter((entry) => {
      if (category !== 'ALL' && entry.category !== category) return false;
      if (q) {
        const actorName = empMap.get(entry.actorId)?.name.toLowerCase() ?? '';
        return (
          entry.action.toLowerCase().includes(q) ||
          entry.summary.toLowerCase().includes(q) ||
          entry.targetId.toLowerCase().includes(q) ||
          actorName.includes(q)
        );
      }
      return true;
    });
  }, [state.auditLogs, category, search, empMap]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          System Audit Logs
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Immutable chronological trail recording ticket transitions, assignments, rejections,
          escalations, and employee permission updates.
        </p>
      </div>

      <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search audit action, target ID, actor, or summary..."
            className="w-full h-9 pl-9 pr-3 text-sm rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
          />
        </div>

        <select
          aria-label="Filter by audit category"
          value={category}
          onChange={(e) => setCategory(e.target.value as 'ALL' | AuditLogEntry['category'])}
          className="h-9 px-2.5 text-xs font-medium rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Categories</option>
          <option value="Ticket">Ticket</option>
          <option value="Assignment">Assignment</option>
          <option value="Rejection">Rejection</option>
          <option value="Escalation">Escalation</option>
          <option value="Employee">Employee</option>
          <option value="System">System</option>
        </select>
      </div>

      <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 whitespace-nowrap">Timestamp</th>
                <th className="py-3 px-4 whitespace-nowrap">Category</th>
                <th className="py-3 px-4 whitespace-nowrap">Actor</th>
                <th className="py-3 px-4 whitespace-nowrap">Action</th>
                <th className="py-3 px-4 whitespace-nowrap">Target</th>
                <th className="py-3 px-4">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredLogs.map((log) => {
                const actor = empMap.get(log.actorId);
                const isTicketTarget = log.targetId.startsWith('MRD-');
                return (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.category}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {actor?.name ?? 'System'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      {isTicketTarget ? (
                        <button
                          type="button"
                          onClick={() => openTicketDetail(log.targetId)}
                          className="text-blue-700 dark:text-blue-400 font-semibold hover:underline"
                        >
                          {log.targetId}
                        </button>
                      ) : (
                        <span className="text-slate-600 dark:text-slate-400">{log.targetId}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{log.summary}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const { state, setTheme, resetDemoData } = useTicketing();
  const [confirmingReset, setConfirmingReset] = useState(false);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings & Prototype Controls
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Manage appearance preferences, inspect active escalation rules, and reset local prototype
          data.
        </p>
      </div>

      {/* Appearance */}
      <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Interface Theme
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Choose between clean Light Mode and high-contrast Dark Mode.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`p-3.5 rounded-md border text-left flex items-center gap-3 transition-colors ${
              state.theme === 'light'
                ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Sun className="w-4 h-4 text-blue-600 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Light Theme</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Crisp white & slate daylight workspace
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`p-3.5 rounded-md border text-left flex items-center gap-3 transition-colors ${
              state.theme === 'dark'
                ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Moon className="w-4 h-4 text-blue-500 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Dark Theme</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Deep slate low-glare console
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Active Governance Rules */}
      <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Configured Escalation & Rejection Rules
        </h2>
        <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Account Model</dt>
            <dd className="font-medium text-slate-900 dark:text-slate-100">
              Unified single employee account with toggleable Agent permission flag
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Team Lead Auto-Flag Threshold</dt>
            <dd className="font-mono font-semibold text-amber-700 dark:text-amber-400">
              {TEAM_LEAD_REJECTION_FLAG_THRESHOLD} active rejections
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">
              Manager Auto-Escalation Threshold
            </dt>
            <dd className="font-mono font-semibold text-red-700 dark:text-red-400">
              {MANAGER_REJECTION_ESCALATION_THRESHOLD} active rejections
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Active Counter Reset Window</dt>
            <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              14 days (historical records permanently preserved)
            </dd>
          </div>
        </dl>
      </section>

      {/* Prototype Limitations & Future Production Boundary */}
      <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Frontend Prototype Scope & Future Production Integrations
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Meridian Desk is currently running as an interactive frontend prototype backed by
              mock data and browser <span className="font-mono">localStorage</span> persistence.
              The following production capabilities are intentionally separated for backend
              implementation and are not live in this preview:
            </p>
          </div>
        </div>
        <ul className="pl-6 list-disc text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
          <li>Real corporate SSO / OAuth authentication and server-enforced RBAC sessions</li>
          <li>Server-side relational database persistence and multi-user live sync</li>
          <li>Outbound email delivery and WhatsApp / chat alert integrations</li>
          <li>Real binary file storage and virus scanning for ticket attachments</li>
        </ul>
      </section>

      {/* Reset Demo Data */}
      <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Reset Local Demo Dataset
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Clears locally persisted edits and restores all 18 sample tickets, 14 employees,
              rejection test scenarios, and audit logs.
            </p>
          </div>

          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="h-9 px-3.5 rounded-md border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-700 dark:text-red-400 font-medium inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Confirm reset?
              </span>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmingReset(false);
                }}
                className="h-8 px-3 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Yes, Restore Defaults
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
