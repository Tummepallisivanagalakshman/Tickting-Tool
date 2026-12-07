import React, { useMemo, useState } from 'react';
import { ArrowRight, Building2, Search, ShieldCheck, ShieldOff, Users } from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import { DepartmentName } from '../../types/ticketing';
import {
  ALL_DEPARTMENTS,
  canRoleAccessNav,
  computeAgentActiveTicketCount,
  getEmployeeInitials,
  getRoleLabel,
  isTicketActive,
  isTicketOverdue,
} from '../../utils/ticketingHelpers';
import { AvailabilityIndicator } from '../common/StatusDisplay';

export const EmployeesView: React.FC = () => {
  const { state, toggleEmployeeAgentPermission } = useTicketing();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<DepartmentName | 'ALL'>('ALL');
  const [agentFilter, setAgentFilter] = useState<'ALL' | 'AGENTS' | 'STANDARD'>('ALL');

  const canManagePermissions = state.demoRole === 'hr' || state.demoRole === 'admin';

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.employees.filter((emp) => {
      if (deptFilter !== 'ALL' && emp.department !== deptFilter) return false;
      if (agentFilter === 'AGENTS' && !emp.isAgent) return false;
      if (agentFilter === 'STANDARD' && emp.isAgent) return false;
      if (q) {
        return (
          emp.name.toLowerCase().includes(q) ||
          emp.employeeCode.toLowerCase().includes(q) ||
          emp.email.toLowerCase().includes(q) ||
          emp.team.toLowerCase().includes(q) ||
          emp.title.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.employees, search, deptFilter, agentFilter]);

  const totalAgents = state.employees.filter((e) => e.isAgent).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Employee Directory & Agent Permissions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Single-account architecture: each employee has one unified profile. Agent permissions
            are granted as an additional capability flag rather than a separate account.
          </p>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {state.employees.length}
          </span>{' '}
          employees ·{' '}
          <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
            {totalAgents}
          </span>{' '}
          with Agent permissions
        </div>
      </div>

      {/* Filters */}
      <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, employee ID, email, or team..."
            className="w-full h-9 pl-9 pr-3 text-sm rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
          />
        </div>

        <select
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value as DepartmentName | 'ALL')}
          className="h-9 px-2.5 text-xs font-medium rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Departments</option>
          {ALL_DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by agent permission"
          value={agentFilter}
          onChange={(e) => setAgentFilter(e.target.value as 'ALL' | 'AGENTS' | 'STANDARD')}
          className="h-9 px-2.5 text-xs font-medium rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Accounts</option>
          <option value="AGENTS">Agent Permissions Enabled</option>
          <option value="STANDARD">Standard Employee Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Account ID</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department & Team</th>
                <th className="py-3 px-4">Access Profile</th>
                <th className="py-3 px-4">Availability</th>
                <th className="py-3 px-4 text-right">Active Load</th>
                {canManagePermissions && (
                  <th className="py-3 px-4 text-right">Agent Permission</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredEmployees.map((emp) => {
                const activeCount = computeAgentActiveTicketCount(state.tickets, emp.id);
                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {emp.employeeCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center shrink-0">
                          {getEmployeeInitials(emp.name)}
                        </span>
                        <div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {emp.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{emp.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {emp.department}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">{emp.team}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {getRoleLabel(emp.role, emp.isAgent)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <AvailabilityIndicator availability={emp.availability} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {emp.isAgent ? `${activeCount} / ${emp.maxWorkload}` : '—'}
                    </td>
                    {canManagePermissions && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleEmployeeAgentPermission(emp.id)}
                          className={`px-2.5 py-1.5 rounded text-xs font-medium border inline-flex items-center gap-1.5 transition-colors ${
                            emp.isAgent
                              ? 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-400'
                              : 'border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 hover:bg-blue-100/70 dark:hover:bg-blue-950/70'
                          }`}
                        >
                          {emp.isAgent ? (
                            <>
                              <ShieldOff className="w-3.5 h-3.5" />
                              Revoke Agent
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Grant Agent
                            </>
                          )}
                        </button>
                      </td>
                    )}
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

export const DepartmentsTeamsView: React.FC = () => {
  const { state, navigateTo } = useTicketing();

  const empMap = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees]
  );

  const canViewAllTickets = canRoleAccessNav(state.demoRole, 'all-tickets');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Departments & Operational Teams
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Seven core company departments with team routing structure, SLA targets, and live ticket
          volumes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {state.departments.map((dept) => {
          const head = empMap.get(dept.headId);
          const deptMembers = state.employees.filter((e) => e.department === dept.name);
          const deptAgents = deptMembers.filter((e) => e.isAgent);
          const deptTickets = state.tickets.filter((t) => t.department === dept.name);
          const activeTickets = deptTickets.filter((t) => isTicketActive(t.status)).length;
          const overdueTickets = deptTickets.filter((t) => isTicketOverdue(t)).length;

          return (
            <section
              key={dept.name}
              className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
            >
              <div className="p-5 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {dept.name}
                      </h2>
                      <span className="font-mono text-xs text-slate-400">{dept.code}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                      {dept.description}
                    </p>
                  </div>

                  {canViewAllTickets && (
                    <button
                      type="button"
                      onClick={() => navigateTo('all-tickets', { department: dept.name })}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      Tickets
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Department Metrics Strip */}
                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Head</p>
                    <p className="font-medium text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {head?.name ?? 'TBD'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">SLA Target</p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {dept.slaTargetHours}h
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Active Tickets</p>
                    <p className="font-mono font-semibold text-blue-700 dark:text-blue-400 mt-0.5">
                      {activeTickets}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Overdue</p>
                    <p
                      className={`font-mono font-semibold mt-0.5 ${
                        overdueTickets > 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {overdueTickets}
                    </p>
                  </div>
                </div>
              </div>

              {/* Teams List */}
              <div className="p-5 bg-slate-50/50 dark:bg-slate-950/30 flex-1 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    Teams ({dept.teams.length})
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 font-mono">
                    {deptMembers.length} staff · {deptAgents.length} agents
                  </span>
                </div>

                <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {dept.teams.map((team) => {
                    const lead = empMap.get(team.leadId);
                    const memberCount = deptMembers.filter((m) => m.team === team.name).length;
                    return (
                      <div key={team.id} className="py-2.5 first:pt-0 last:pb-0 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {team.name}
                          </span>
                          <span className="font-mono text-slate-500 dark:text-slate-400">
                            {memberCount} member{memberCount === 1 ? '' : 's'}
                          </span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                          Lead: {lead?.name ?? 'Unassigned'} · Coverage: {team.shiftCoverage}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                          {team.focusArea}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
