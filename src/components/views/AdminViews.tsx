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
  const gridStroke = isDark ? '#183052' : '#d8e3f0';
  const axisColor = isDark ? '#93b4d8' : '#526d8e';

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
          <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
            Reports & Operational Analytics
          </h1>
          <p className="text-sm text-[#526d8e] dark:text-[#93b4d8] mt-1">
            Live department throughput, status breakdown, agent workload velocity, and rejection
            insights derived directly from prototype state.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="h-9 px-3.5 rounded-md bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV Report
        </button>
      </div>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8]">Completion Rate</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400 mt-1.5">
            {resolutionRate}%
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8]">Active Overdue</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-1.5">
            {state.tickets.filter((t) => isTicketOverdue(t)).length}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8]">Active Rejections (14d)</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1.5">
            {state.tickets.reduce((sum, t) => sum + getActiveRejections(t.rejections).length, 0)}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8]">Active Agents</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-[#0c2340] dark:text-slate-100 mt-1.5">
            {state.employees.filter((e) => e.isAgent).length}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100 mb-1">
            Ticket Volume by Department
          </h2>
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mb-4">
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
                  cursor={{ fill: isDark ? 'rgba(56,189,248,0.08)' : 'rgba(3,105,161,0.05)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0e213d' : '#ffffff',
                    borderColor: isDark ? '#244068' : '#cbd9ea',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: isDark ? '#f0f7ff' : '#0c2340',
                  }}
                />
                <Bar dataKey="active" name="Active" fill={isDark ? '#38bdf8' : '#0369a1'} radius={[3, 3, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved/Closed" fill={isDark ? '#2dd4bf' : '#0d9488'} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100 mb-1">
            Ticket Status Breakdown
          </h2>
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mb-4">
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
                  cursor={{ fill: isDark ? 'rgba(56,189,248,0.08)' : 'rgba(3,105,161,0.05)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#0e213d' : '#ffffff',
                    borderColor: isDark ? '#244068' : '#cbd9ea',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: isDark ? '#f0f7ff' : '#0c2340',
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
                            ? isDark
                              ? '#2dd4bf'
                              : '#0d9488'
                            : entry.status === 'In Progress'
                              ? '#d97706'
                              : isDark
                                ? '#38bdf8'
                                : '#0369a1'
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
      <section className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e4edf7] dark:border-[#183052]">
          <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
            Agent Throughput & Rejection Summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#cbd9ea] dark:border-[#183052] bg-[#f1f6fc] dark:bg-[#09182e] text-xs font-semibold text-[#47607e] dark:text-[#93b4d8]">
                <th className="py-3 px-4">Agent</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4 text-right">Active Assigned</th>
                <th className="py-3 px-4 text-right">Max Capacity</th>
                <th className="py-3 px-4 text-right">Resolved / Closed</th>
                <th className="py-3 px-4 text-right">Rejections Logged</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4edf7] dark:divide-[#183052] text-sm">
              {agentStats.map(({ emp, assignedActive, resolved, rejectionsSubmitted }) => (
                <tr key={emp.id} className="hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]/70 transition-colors">
                  <td className="py-3 px-4 font-medium text-[#0c2340] dark:text-slate-100">
                    {emp.name}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#526d8e] dark:text-[#93b4d8]">
                    {emp.department} · {emp.team}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#0c2340] dark:text-slate-100">
                    {assignedActive}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#526d8e] dark:text-[#93b4d8]">
                    {emp.maxWorkload}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-teal-700 dark:text-teal-400">
                    {resolved}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#314a68] dark:text-slate-300">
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
        <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
          System Audit Logs
        </h1>
        <p className="text-sm text-[#526d8e] dark:text-[#93b4d8] mt-1">
          Immutable chronological trail recording ticket transitions, assignments, rejections,
          escalations, and employee permission updates.
        </p>
      </div>

      <div className="p-3.5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#6f89a8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search audit action, target ID, actor, or summary..."
            className="w-full h-9 pl-9 pr-3 text-sm rounded-md bg-[#eff5fc] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
          />
        </div>

        <select
          aria-label="Filter by audit category"
          value={category}
          onChange={(e) => setCategory(e.target.value as 'ALL' | AuditLogEntry['category'])}
          className="h-9 px-2.5 text-xs font-medium rounded-md bg-[#eff5fc] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-200 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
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

      <div className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#cbd9ea] dark:border-[#183052] bg-[#f1f6fc] dark:bg-[#09182e] text-xs font-semibold text-[#47607e] dark:text-[#93b4d8]">
                <th className="py-3 px-4 whitespace-nowrap">Timestamp</th>
                <th className="py-3 px-4 whitespace-nowrap">Category</th>
                <th className="py-3 px-4 whitespace-nowrap">Actor</th>
                <th className="py-3 px-4 whitespace-nowrap">Action</th>
                <th className="py-3 px-4 whitespace-nowrap">Target</th>
                <th className="py-3 px-4">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4edf7] dark:divide-[#183052] text-xs">
              {filteredLogs.map((log) => {
                const actor = empMap.get(log.actorId);
                const isTicketTarget = log.targetId.startsWith('MRD-');
                return (
                  <tr key={log.id} className="hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]/70 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-[#526d8e] dark:text-[#93b4d8] whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#314a68] dark:text-slate-300 whitespace-nowrap">
                      {log.category}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0c2340] dark:text-slate-100 whitespace-nowrap">
                      {actor?.name ?? 'System'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0c2340] dark:text-slate-200 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      {isTicketTarget ? (
                        <button
                          type="button"
                          onClick={() => openTicketDetail(log.targetId)}
                          className="text-[#0369a1] dark:text-sky-400 font-semibold hover:underline"
                        >
                          {log.targetId}
                        </button>
                      ) : (
                        <span className="text-[#526d8e] dark:text-[#93b4d8]">{log.targetId}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#526d8e] dark:text-[#93b4d8]">{log.summary}</td>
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
        <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
          Settings & Prototype Controls
        </h1>
        <p className="text-sm text-[#526d8e] dark:text-[#93b4d8] mt-1">
          Manage appearance preferences, inspect active escalation rules, and reset local prototype
          data.
        </p>
      </div>

      {/* Appearance */}
      <section className="p-5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
            Interface Theme
          </h2>
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-0.5">
            Switch between Arctic Ice Light Mode and Midnight Navy Dark Mode.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`p-3.5 rounded-md border text-left flex items-center gap-3 transition-colors ${
              state.theme === 'light'
                ? 'border-[#0369a1] bg-[#ebf4fd] dark:bg-sky-950/50'
                : 'border-[#c5d6e9] dark:border-[#244068] hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]'
            }`}
          >
            <Sun className="w-4 h-4 text-[#0369a1] shrink-0" />
            <div>
              <p className="text-xs font-semibold text-[#0c2340] dark:text-slate-100">Light Theme</p>
              <p className="text-[11px] text-[#526d8e] dark:text-[#93b4d8]">
                Arctic ice & ocean cerulean daylight workspace
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`p-3.5 rounded-md border text-left flex items-center gap-3 transition-colors ${
              state.theme === 'dark'
                ? 'border-sky-400 bg-[#ebf4fd] dark:bg-sky-950/60'
                : 'border-[#c5d6e9] dark:border-[#244068] hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]'
            }`}
          >
            <Moon className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-[#0c2340] dark:text-slate-100">Dark Theme</p>
              <p className="text-[11px] text-[#526d8e] dark:text-[#93b4d8]">
                Midnight navy console with sky-azure accents
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Active Governance Rules */}
      <section className="p-5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] space-y-3">
        <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
          Configured Escalation & Rejection Rules
        </h2>
        <dl className="divide-y divide-[#e4edf7] dark:divide-[#183052] text-xs">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-[#526d8e] dark:text-[#93b4d8]">Account Model</dt>
            <dd className="font-medium text-[#0c2340] dark:text-slate-100">
              Unified single employee account with toggleable Agent permission flag
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-[#526d8e] dark:text-[#93b4d8]">Team Lead Auto-Flag Threshold</dt>
            <dd className="font-mono font-semibold text-amber-700 dark:text-amber-400">
              {TEAM_LEAD_REJECTION_FLAG_THRESHOLD} active rejections
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-[#526d8e] dark:text-[#93b4d8]">
              Manager Auto-Escalation Threshold
            </dt>
            <dd className="font-mono font-semibold text-red-700 dark:text-red-400">
              {MANAGER_REJECTION_ESCALATION_THRESHOLD} active rejections
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-[#526d8e] dark:text-[#93b4d8]">Active Counter Reset Window</dt>
            <dd className="font-mono font-semibold text-[#0c2340] dark:text-slate-100">
              14 days (historical records permanently preserved)
            </dd>
          </div>
        </dl>
      </section>

      {/* Prototype Limitations & Future Production Boundary */}
      <section className="p-5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] space-y-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#0369a1] dark:text-sky-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
              Frontend Prototype Scope & Future Production Integrations
            </h2>
            <p className="text-xs text-[#314a68] dark:text-slate-300 mt-1 leading-relaxed">
              Meridian Desk is currently running as an interactive frontend prototype backed by
              mock data and browser <span className="font-mono">localStorage</span> persistence.
              The following production capabilities are intentionally separated for backend
              implementation and are not live in this preview:
            </p>
          </div>
        </div>
        <ul className="pl-6 list-disc text-xs text-[#526d8e] dark:text-[#93b4d8] space-y-1.5">
          <li>Real corporate SSO / OAuth authentication and server-enforced RBAC sessions</li>
          <li>Server-side relational database persistence and multi-user live sync</li>
          <li>Outbound email delivery and WhatsApp / chat alert integrations</li>
          <li>Real binary file storage and virus scanning for ticket attachments</li>
        </ul>
      </section>

      {/* Reset Demo Data */}
      <section className="p-5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] space-y-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
              Reset Local Demo Dataset
            </h2>
            <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-0.5">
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
                className="h-8 px-3 rounded-md border border-[#c5d6e9] dark:border-[#244068] text-xs font-medium text-[#314a68] dark:text-slate-300 hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]"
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
