import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import { AvailabilityStatus, DepartmentName } from '../../types/ticketing';
import {
  ALL_DEPARTMENTS,
  computeAgentActiveTicketCount,
  getEmployeeInitials,
} from '../../utils/ticketingHelpers';
import { AvailabilityIndicator } from '../common/StatusDisplay';

const AVAILABILITY_OPTIONS: AvailabilityStatus[] = [
  'Available',
  'Busy',
  'On Break',
  'On Leave',
];

export const TeamWorkloadView: React.FC = () => {
  const { state, currentUser, updateEmployeeAvailability } = useTicketing();
  const [departmentFilter, setDepartmentFilter] = useState<DepartmentName | 'ALL'>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  const canManageOthers =
    state.demoRole === 'team_lead' ||
    state.demoRole === 'manager' ||
    state.demoRole === 'admin';

  const agents = useMemo(() => {
    return state.employees
      .filter((e) => e.isAgent)
      .map((emp) => {
        const activeCount = computeAgentActiveTicketCount(state.tickets, emp.id);
        const utilization =
          emp.maxWorkload > 0 ? Math.round((activeCount / emp.maxWorkload) * 100) : 0;
        return { emp, activeCount, utilization };
      });
  }, [state.employees, state.tickets]);

  const filteredAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return agents
      .filter(({ emp }) => {
        if (departmentFilter !== 'ALL' && emp.department !== departmentFilter) return false;
        if (availabilityFilter !== 'ALL' && emp.availability !== availabilityFilter) return false;
        if (q) {
          return (
            emp.name.toLowerCase().includes(q) ||
            emp.team.toLowerCase().includes(q) ||
            emp.department.toLowerCase().includes(q) ||
            emp.shift.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.utilization - a.utilization);
  }, [agents, departmentFilter, availabilityFilter, search]);

  const summary = useMemo(() => {
    return {
      available: agents.filter((a) => a.emp.availability === 'Available').length,
      busy: agents.filter((a) => a.emp.availability === 'Busy').length,
      onBreak: agents.filter((a) => a.emp.availability === 'On Break').length,
      onLeave: agents.filter((a) => a.emp.availability === 'On Leave').length,
      totalActive: agents.reduce((acc, item) => acc + item.activeCount, 0),
      totalCapacity: agents.reduce((acc, item) => acc + item.emp.maxWorkload, 0),
    };
  }, [agents]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Team Workload & Shift Availability
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Live active ticket counts, maximum shift capacity, and real-time availability across
          employees with Agent permissions.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Available</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            {summary.available}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Busy</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1.5">
            {summary.busy}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">On Break</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-1.5">
            {summary.onBreak}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">On Leave</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1.5">
            {summary.onLeave}
          </p>
        </div>
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 col-span-2 md:col-span-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active / Capacity</p>
          <p className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            {summary.totalActive}
            <span className="text-sm font-normal text-slate-400">/{summary.totalCapacity}</span>
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee, team, or shift..."
            className="w-full h-9 pl-9 pr-3 text-sm rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
          />
        </div>

        <select
          aria-label="Filter by department"
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value as DepartmentName | 'ALL')}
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
          aria-label="Filter by availability"
          value={availabilityFilter}
          onChange={(e) =>
            setAvailabilityFilter(e.target.value as AvailabilityStatus | 'ALL')
          }
          className="h-9 px-2.5 text-xs font-medium rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Availabilities</option>
          {AVAILABILITY_OPTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      {/* Workload Table */}
      <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Team & Department</th>
                <th className="py-3 px-4">Availability</th>
                <th className="py-3 px-4 text-right">Active Tickets</th>
                <th className="py-3 px-4 text-right">Max Workload</th>
                <th className="py-3 px-4 min-w-[160px]">Capacity Utilization</th>
                <th className="py-3 px-4">Current Shift</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredAgents.map(({ emp, activeCount, utilization }) => {
                const canEditStatus = canManageOthers || emp.id === currentUser.id;
                const isOver = utilization >= 100;
                const isHigh = utilization >= 75 && !isOver;

                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                          {getEmployeeInitials(emp.name)}
                        </span>
                        <div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {emp.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {emp.title}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-200">{emp.team}</p>
                      <p className="text-slate-500 dark:text-slate-400">{emp.department}</p>
                    </td>
                    <td className="py-3 px-4">
                      {canEditStatus ? (
                        <select
                          aria-label={`Availability for ${emp.name}`}
                          value={emp.availability}
                          onChange={(e) =>
                            updateEmployeeAvailability(
                              emp.id,
                              e.target.value as AvailabilityStatus
                            )
                          }
                          className="h-8 px-2 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
                        >
                          {AVAILABILITY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <AvailabilityIndicator availability={emp.availability} />
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {activeCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                      {emp.maxWorkload}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isOver
                                ? 'bg-red-600'
                                : isHigh
                                  ? 'bg-amber-600'
                                  : 'bg-blue-600'
                            }`}
                            style={{ width: `${Math.min(100, utilization)}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 w-9 text-right">
                          {utilization}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {emp.shift}
                    </td>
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
