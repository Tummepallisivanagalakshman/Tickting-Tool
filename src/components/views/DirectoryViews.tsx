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
          <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
            Employee Directory & Agent Permissions
          </h1>
          <p className="text-sm text-[#526d8e] dark:text-[#93b4d8] mt-1">
            Single-account architecture: each employee has one unified profile. Agent permissions
            are granted as an additional capability flag rather than a separate account.
          </p>
        </div>

        <div className="text-xs text-[#526d8e] dark:text-[#93b4d8] shrink-0">
          <span className="font-mono font-semibold text-[#0c2340] dark:text-slate-100">
            {state.employees.length}
          </span>{' '}
          employees ·{' '}
          <span className="font-mono font-semibold text-[#0369a1] dark:text-sky-400">
            {totalAgents}
          </span>{' '}
          with Agent permissions
        </div>
      </div>

      {/* Filters */}
      <div className="p-3.5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#6f89a8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, employee ID, email, or team..."
            className="w-full h-9 pl-9 pr-3 text-sm rounded-md bg-[#eff5fc] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
          />
        </div>

        <select
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value as DepartmentName | 'ALL')}
          className="h-9 px-2.5 text-xs font-medium rounded-md bg-[#eff5fc] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-200 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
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
          className="h-9 px-2.5 text-xs font-medium rounded-md bg-[#eff5fc] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-200 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
        >
          <option value="ALL">All Accounts</option>
          <option value="AGENTS">Agent Permissions Enabled</option>
          <option value="STANDARD">Standard Employee Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#cbd9ea] dark:border-[#183052] bg-[#f1f6fc] dark:bg-[#09182e] text-xs font-semibold text-[#47607e] dark:text-[#93b4d8]">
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
            <tbody className="divide-y divide-[#e4edf7] dark:divide-[#183052] text-sm">
              {filteredEmployees.map((emp) => {
                const activeCount = computeAgentActiveTicketCount(state.tickets, emp.id);
                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]/70 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-[#526d8e] dark:text-[#93b4d8] whitespace-nowrap">
                      {emp.employeeCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded bg-[#dce7f4] dark:bg-[#163156] text-[#0c2340] dark:text-sky-200 text-xs font-semibold flex items-center justify-center shrink-0">
                          {getEmployeeInitials(emp.name)}
                        </span>
                        <div>
                          <p className="font-medium text-[#0c2340] dark:text-slate-100">
                            {emp.name}
                          </p>
                          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8]">{emp.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-medium text-[#0c2340] dark:text-slate-200">
                        {emp.department}
                      </p>
                      <p className="text-[#526d8e] dark:text-[#93b4d8]">{emp.team}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#314a68] dark:text-slate-300 whitespace-nowrap">
                      {getRoleLabel(emp.role, emp.isAgent)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <AvailabilityIndicator availability={emp.availability} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#314a68] dark:text-slate-300 whitespace-nowrap">
                      {emp.isAgent ? `${activeCount} / ${emp.maxWorkload}` : '—'}
                    </td>
                    {canManagePermissions && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleEmployeeAgentPermission(emp.id)}
                          className={`px-2.5 py-1.5 rounded text-xs font-medium border inline-flex items-center gap-1.5 transition-colors ${
                            emp.isAgent
                              ? 'border-[#c5d6e9] dark:border-[#244068] text-[#314a68] dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-400'
                              : 'border-[#b6d4ee] dark:border-sky-800 bg-[#ebf4fd] dark:bg-sky-950/50 text-[#035388] dark:text-sky-300 hover:bg-[#dcebfa] dark:hover:bg-sky-950/80'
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
        <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
          Departments & Operational Teams
        </h1>
        <p className="text-sm text-[#526d8e] dark:text-[#93b4d8] mt-1">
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
              className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden flex flex-col"
            >
              <div className="p-5 border-b border-[#e4edf7] dark:border-[#183052]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#0369a1] dark:text-sky-400 shrink-0" />
                      <h2 className="text-base font-bold text-[#0c2340] dark:text-slate-100">
                        {dept.name}
                      </h2>
                      <span className="font-mono text-xs text-[#6f89a8]">{dept.code}</span>
                    </div>
                    <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-1.5 leading-relaxed">
                      {dept.description}
                    </p>
                  </div>

                  {canViewAllTickets && (
                    <button
                      type="button"
                      onClick={() => navigateTo('all-tickets', { department: dept.name })}
                      className="text-xs font-medium text-[#0369a1] dark:text-sky-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      Tickets
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Department Metrics Strip */}
                <div className="mt-4 pt-3.5 border-t border-[#e4edf7] dark:border-[#183052] grid grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-[#526d8e] dark:text-[#93b4d8]">Head</p>
                    <p className="font-medium text-[#0c2340] dark:text-slate-100 mt-0.5 truncate">
                      {head?.name ?? 'TBD'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#526d8e] dark:text-[#93b4d8]">SLA Target</p>
                    <p className="font-mono font-semibold text-[#0c2340] dark:text-slate-100 mt-0.5">
                      {dept.slaTargetHours}h
                    </p>
                  </div>
                  <div>
                    <p className="text-[#526d8e] dark:text-[#93b4d8]">Active Tickets</p>
                    <p className="font-mono font-semibold text-[#0369a1] dark:text-sky-400 mt-0.5">
                      {activeTickets}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#526d8e] dark:text-[#93b4d8]">Overdue</p>
                    <p
                      className={`font-mono font-semibold mt-0.5 ${
                        overdueTickets > 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-[#314a68] dark:text-slate-300'
                      }`}
                    >
                      {overdueTickets}
                    </p>
                  </div>
                </div>
              </div>

              {/* Teams List */}
              <div className="p-5 bg-[#f1f6fc] dark:bg-[#09182e] flex-1 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#47607e] dark:text-[#93b4d8] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    Teams ({dept.teams.length})
                  </span>
                  <span className="text-[#526d8e] dark:text-[#93b4d8] font-mono">
                    {deptMembers.length} staff · {deptAgents.length} agents
                  </span>
                </div>

                <div className="divide-y divide-[#d5e2f0] dark:divide-[#183052]">
                  {dept.teams.map((team) => {
                    const lead = empMap.get(team.leadId);
                    const memberCount = deptMembers.filter((m) => m.team === team.name).length;
                    return (
                      <div key={team.id} className="py-2.5 first:pt-0 last:pb-0 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0c2340] dark:text-slate-100">
                            {team.name}
                          </span>
                          <span className="font-mono text-[#526d8e] dark:text-[#93b4d8]">
                            {memberCount} member{memberCount === 1 ? '' : 's'}
                          </span>
                        </div>
                        <p className="text-[#526d8e] dark:text-[#93b4d8] mt-0.5">
                          Lead: {lead?.name ?? 'Unassigned'} · Coverage: {team.shiftCoverage}
                        </p>
                        <p className="text-[#526d8e] dark:text-[#93b4d8] mt-0.5">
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
