import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Filter,
  Plus,
  RotateCcw,
  Search,
  UserPlus,
} from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import {
  DepartmentName,
  Ticket,
  TicketPriority,
  TicketStatus,
} from '../../types/ticketing';
import {
  ALL_DEPARTMENTS,
  ALL_PRIORITIES,
  ALL_STATUSES,
  formatShortDate,
  getActiveRejections,
  isTicketActive,
  isTicketOverdue,
  TEAM_LEAD_REJECTION_FLAG_THRESHOLD,
} from '../../utils/ticketingHelpers';
import { PriorityIndicator, TicketStatusIndicator } from '../common/StatusDisplay';

export type TicketQueueMode = 'all' | 'my' | 'assigned' | 'unassigned';

interface TicketListViewProps {
  mode: TicketQueueMode;
  onOpenCreateTicket: () => void;
  onQuickReassign: (ticket: Ticket) => void;
  onQuickResolve: (ticket: Ticket) => void;
}

const MODE_COPY: Record<
  TicketQueueMode,
  { title: string; subtitle: string; emptyTitle: string; emptySubtitle: string }
> = {
  all: {
    title: 'All Tickets',
    subtitle: 'Organization-wide ticketing ledger across all seven internal departments.',
    emptyTitle: 'No matching tickets found',
    emptySubtitle: 'Adjust your active filters or create a new internal request.',
  },
  my: {
    title: 'My Tickets',
    subtitle:
      'Tickets you submitted as a requester — kept separate from your assigned agent work queue.',
    emptyTitle: 'You have no submitted tickets matching these filters',
    emptySubtitle: 'Submit a new request whenever you need support from another department.',
  },
  assigned: {
    title: 'Assigned Tickets',
    subtitle:
      'Tickets assigned to your Agent queue. Accept, start working, post internal updates, reject with reason, or resolve.',
    emptyTitle: 'Your assigned agent queue is clear',
    emptySubtitle: 'Claim open items from the Unassigned Queue or adjust your filters.',
  },
  unassigned: {
    title: 'Unassigned Queue',
    subtitle:
      'Incoming and returned tickets awaiting triage or agent ownership. Claim a ticket directly or assign to a teammate.',
    emptyTitle: 'Unassigned queue is empty',
    emptySubtitle: 'All active tickets currently have an assigned owner.',
  },
};

export const TicketListView: React.FC<TicketListViewProps> = ({
  mode,
  onOpenCreateTicket,
  onQuickReassign,
  onQuickResolve,
}) => {
  const {
    state,
    currentUser,
    filterPreset,
    clearFilterPreset,
    openTicketDetail,
    acceptTicket,
    startWorkingTicket,
    claimTicket,
    closeTicket,
  } = useTicketing();

  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState<DepartmentName | 'ALL'>('ALL');
  const [priority, setPriority] = useState<TicketPriority | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    TicketStatus | 'ALL' | 'OVERDUE' | 'UNASSIGNED'
  >('ALL');

  const prevModeRef = useRef<TicketQueueMode>(mode);

  // Reset filters when switching between ticket queues (unless arriving with a deep-link preset)
  useEffect(() => {
    if (prevModeRef.current !== mode) {
      prevModeRef.current = mode;
      if (!filterPreset) {
        setStatusFilter('ALL');
        setPriority('ALL');
        setDepartment('ALL');
        setSearch('');
      }
    }
  }, [mode, filterPreset]);

  // Apply dashboard / directory deep-link presets without wiping them on clear
  useEffect(() => {
    if (filterPreset) {
      setStatusFilter(filterPreset.status ?? 'ALL');
      setPriority(filterPreset.priority ?? 'ALL');
      setDepartment(filterPreset.department ?? 'ALL');
      setSearch(filterPreset.search ?? '');
      clearFilterPreset();
    }
  }, [filterPreset, clearFilterPreset]);

  const empMap = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees]
  );

  const canReassign =
    state.demoRole === 'team_lead' ||
    state.demoRole === 'manager' ||
    state.demoRole === 'admin';

  const baseTickets = useMemo(() => {
    switch (mode) {
      case 'my':
        return state.tickets.filter((t) => t.reporterId === currentUser.id);
      case 'assigned':
        return state.tickets.filter((t) => t.assignedAgentId === currentUser.id);
      case 'unassigned':
        return state.tickets.filter(
          (t) => t.assignedAgentId === null && isTicketActive(t.status)
        );
      case 'all':
      default:
        return state.tickets;
    }
  }, [state.tickets, mode, currentUser.id]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseTickets.filter((t) => {
      if (department !== 'ALL' && t.department !== department) return false;
      if (priority !== 'ALL' && t.priority !== priority) return false;

      if (statusFilter === 'OVERDUE') {
        if (!isTicketOverdue(t)) return false;
      } else if (statusFilter === 'UNASSIGNED') {
        if (t.assignedAgentId !== null || !isTicketActive(t.status)) return false;
      } else if (statusFilter !== 'ALL' && t.status !== statusFilter) {
        return false;
      }

      if (q) {
        const reporterName = empMap.get(t.reporterId)?.name.toLowerCase() ?? '';
        const agentName = t.assignedAgentId
          ? (empMap.get(t.assignedAgentId)?.name.toLowerCase() ?? '')
          : '';
        const matches =
          t.id.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q) ||
          reporterName.includes(q) ||
          agentName.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [baseTickets, department, priority, statusFilter, search, empMap]);

  const hasActiveFilters =
    search.trim() !== '' ||
    department !== 'ALL' ||
    priority !== 'ALL' ||
    statusFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setDepartment('ALL');
    setPriority('ALL');
    setStatusFilter('ALL');
  };

  const copy = MODE_COPY[mode];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
            {copy.title}
          </h1>
          <p className="text-sm text-[#526d8e] dark:text-slate-400 mt-1">{copy.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateTicket}
          className="h-9 px-3.5 rounded-md bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Create Ticket
        </button>
      </div>

      {/* Filter Bar */}
      <div className="p-3.5 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#5b7494] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ID, title, reporter, or agent..."
            aria-label="Filter tickets"
            className="w-full h-9 pl-9 pr-3 text-sm rounded-md bg-[#eff5fc] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 placeholder:text-[#6680a1] dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-[#5b7494] dark:text-slate-400 hidden sm:block" />

          <select
            aria-label="Filter by department"
            value={department}
            onChange={(e) => setDepartment(e.target.value as DepartmentName | 'ALL')}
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
            aria-label="Filter by priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TicketPriority | 'ALL')}
            className="h-9 px-2.5 text-xs font-medium rounded-md bg-[#eff5fc] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-200 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
          >
            <option value="ALL">All Priorities</option>
            {ALL_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          {mode !== 'unassigned' && (
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as TicketStatus | 'ALL' | 'OVERDUE' | 'UNASSIGNED'
                )
              }
              className="h-9 px-2.5 text-xs font-medium rounded-md bg-[#eff5fc] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-200 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
            >
              <option value="ALL">All Statuses</option>
              <option value="OVERDUE">Overdue SLA Only</option>
              <option value="UNASSIGNED">Unassigned Active</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 px-2.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Quick Status Tabs (All / Active / In Progress / Resolved / Closed) */}
      {mode !== 'unassigned' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#dce7f4] dark:bg-[#09182e] border border-[#cbd9ea] dark:border-[#183052] text-xs">
            {(
              [
                { id: 'ALL', label: 'All', count: baseTickets.length },
                {
                  id: 'In Progress',
                  label: 'In Progress',
                  count: baseTickets.filter((t) => t.status === 'In Progress').length,
                },
                {
                  id: 'Resolved',
                  label: 'Resolved',
                  count: baseTickets.filter((t) => t.status === 'Resolved').length,
                },
                {
                  id: 'Closed',
                  label: 'Closed',
                  count: baseTickets.filter((t) => t.status === 'Closed').length,
                },
                {
                  id: 'OVERDUE',
                  label: 'Overdue',
                  count: baseTickets.filter((t) => isTicketOverdue(t)).length,
                },
              ] as const
            ).map((tab) => {
              const activeTab = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    activeTab
                      ? 'bg-[#0c2340] dark:bg-[#0284c7] text-white shadow-xs'
                      : 'text-[#314a68] dark:text-slate-400 hover:text-[#0c2340] dark:hover:text-slate-100'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`font-mono tabular-nums text-[11px] ${activeTab ? 'text-sky-200 dark:text-sky-100' : 'text-[#5b7494] dark:text-slate-400'}`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="text-xs text-[#526d8e] dark:text-slate-400">
            Showing{' '}
            <span className="font-mono font-semibold text-[#0c2340] dark:text-slate-100">
              {filteredTickets.length}
            </span>{' '}
            of <span className="font-mono">{baseTickets.length}</span> tickets
          </span>
        </div>
      )}

      {mode === 'unassigned' && (
        <div className="flex items-center justify-between text-xs text-[#526d8e] dark:text-slate-400">
          <span>
            Showing{' '}
            <span className="font-mono font-semibold text-[#0c2340] dark:text-slate-100">
              {filteredTickets.length}
            </span>{' '}
            of <span className="font-mono">{baseTickets.length}</span> unassigned tickets
          </span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden">
        {filteredTickets.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
              {copy.emptyTitle}
            </p>
            <p className="text-xs text-[#526d8e] dark:text-slate-400 mt-1 max-w-md mx-auto">
              {copy.emptySubtitle}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#cbd9ea] dark:border-[#244068] text-[#314a68] dark:text-slate-300 hover:bg-[#f1f6fc] dark:hover:bg-[#132b4f]"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenCreateTicket}
                className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9] text-white"
              >
                Create Ticket
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#d5e2f0] dark:border-[#183052] bg-[#f1f6fc] dark:bg-[#09182e] text-xs font-semibold text-[#47607e] dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Ticket ID</th>
                  <th className="py-3 px-4 min-w-[260px]">Title & Context</th>
                  <th className="py-3 px-4 whitespace-nowrap">Department</th>
                  <th className="py-3 px-4 whitespace-nowrap">Reporter</th>
                  <th className="py-3 px-4 whitespace-nowrap">Assigned Agent</th>
                  <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Updated</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef4fb] dark:divide-[#183052] text-sm">
                {filteredTickets.map((ticket) => {
                  const reporter = empMap.get(ticket.reporterId);
                  const agent = ticket.assignedAgentId
                    ? empMap.get(ticket.assignedAgentId)
                    : null;
                  const overdue = isTicketOverdue(ticket);
                  const activeRejections = getActiveRejections(ticket.rejections).length;

                  return (
                    <tr
                      key={ticket.id}
                      onClick={() => openTicketDetail(ticket.id)}
                      className="hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]/70 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-[#0369a1] dark:text-sky-400 whitespace-nowrap align-top">
                        {ticket.id}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <p className="font-medium text-[#0c2340] dark:text-slate-100 leading-snug line-clamp-1">
                          {ticket.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            Created {formatShortDate(ticket.createdAt)}
                          </span>
                          {overdue && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                                <AlertTriangle className="w-3 h-3" />
                                Overdue
                              </span>
                            </>
                          )}
                          {activeRejections > 0 && (
                            <>
                              <span>·</span>
                              <span
                                className={`font-mono tabular-nums ${
                                  activeRejections >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD
                                    ? 'text-red-600 dark:text-red-400 font-semibold'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {activeRejections} rejection{activeRejections === 1 ? '' : 's'} (14d)
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap align-top">
                        {ticket.department}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap align-top">
                        {reporter?.name ?? 'Unknown'}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap align-top">
                        {agent ? (
                          <span className="text-slate-900 dark:text-slate-200 font-medium">
                            {agent.name}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <PriorityIndicator priority={ticket.priority} />
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <TicketStatusIndicator status={ticket.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap align-top">
                        {formatShortDate(ticket.updatedAt)}
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {(mode === 'assigned' || mode === 'all') &&
                            ticket.assignedAgentId === currentUser.id &&
                            ticket.status === 'Assigned' && (
                              <button
                                type="button"
                                onClick={() => acceptTicket(ticket.id)}
                                className="px-2.5 py-1 text-xs font-semibold rounded bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9] text-white transition-colors"
                              >
                                Accept
                              </button>
                            )}
                          {(mode === 'assigned' || mode === 'all') &&
                            ticket.assignedAgentId === currentUser.id &&
                            ticket.status === 'Accepted' && (
                              <button
                                type="button"
                                onClick={() => startWorkingTicket(ticket.id)}
                                className="px-2.5 py-1 text-xs font-semibold rounded bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9] text-white transition-colors"
                              >
                                Start Work
                              </button>
                            )}
                          {((mode === 'my' &&
                            isTicketActive(ticket.status) &&
                            ticket.reporterId === currentUser.id &&
                            ticket.assignedAgentId !== currentUser.id) ||
                            ((ticket.status === 'In Progress' || ticket.status === 'Escalated') &&
                              (ticket.assignedAgentId === currentUser.id || canReassign))) && (
                              <button
                                type="button"
                                onClick={() => onQuickResolve(ticket)}
                                className="px-2.5 py-1 text-xs font-semibold rounded bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors"
                              >
                                Resolve
                              </button>
                            )}
                          {ticket.status === 'Resolved' &&
                            (ticket.reporterId === currentUser.id || canReassign) && (
                              <button
                                type="button"
                                onClick={() => closeTicket(ticket.id)}
                                className="px-2.5 py-1 text-xs font-semibold rounded bg-[#0c2340] dark:bg-[#0284c7] text-white hover:bg-[#14355e] dark:hover:bg-[#0ea5e9] transition-colors"
                              >
                                Close
                              </button>
                            )}
                          {mode === 'unassigned' && currentUser.isAgent && (
                            <button
                              type="button"
                              onClick={() => claimTicket(ticket.id)}
                              className="px-2.5 py-1 text-xs font-semibold rounded bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9] text-white transition-colors"
                            >
                              Claim
                            </button>
                          )}
                          {canReassign && isTicketActive(ticket.status) && (
                            <button
                              type="button"
                              onClick={() => onQuickReassign(ticket)}
                              title="Assign / Reassign"
                              className="p-1.5 rounded border border-[#cbd9ea] dark:border-[#244068] text-[#314a68] dark:text-slate-300 hover:bg-[#eaf2fc] dark:hover:bg-[#132b4f]"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openTicketDetail(ticket.id)}
                            className="px-2.5 py-1 text-xs font-medium rounded border border-[#cbd9ea] dark:border-[#244068] text-[#314a68] dark:text-slate-300 hover:bg-[#eaf2fc] dark:hover:bg-[#132b4f] transition-colors"
                          >
                            Open
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
