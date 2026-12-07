import React, { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, Clock, UserPlus } from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import { EscalationLevel, Ticket } from '../../types/ticketing';
import {
  formatDateTime,
  getActiveRejections,
  isTicketActive,
  isTicketOverdue,
} from '../../utils/ticketingHelpers';
import {
  EscalationIndicator,
  PriorityIndicator,
  TicketStatusIndicator,
} from '../common/StatusDisplay';

interface EscalationsViewProps {
  onReassignTicket: (ticket: Ticket) => void;
  onEscalateTicket: (ticket: Ticket) => void;
}

export const EscalationsView: React.FC<EscalationsViewProps> = ({
  onReassignTicket,
  onEscalateTicket,
}) => {
  const { state, openTicketDetail } = useTicketing();
  const [levelFilter, setLevelFilter] = useState<'ALL' | EscalationLevel>('ALL');

  const empMap = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees]
  );

  const escalatedTickets = useMemo(() => {
    return state.tickets
      .filter((t) => t.escalationLevel !== 'None' && isTicketActive(t.status))
      .filter((t) => levelFilter === 'ALL' || t.escalationLevel === levelFilter)
      .sort((a, b) => {
        if (a.escalationLevel === 'Manager' && b.escalationLevel !== 'Manager') return -1;
        if (b.escalationLevel === 'Manager' && a.escalationLevel !== 'Manager') return 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [state.tickets, levelFilter]);

  const managerCount = state.tickets.filter(
    (t) => t.escalationLevel === 'Manager' && isTicketActive(t.status)
  ).length;
  const teamLeadCount = state.tickets.filter(
    (t) => t.escalationLevel === 'Team Lead' && isTicketActive(t.status)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
            Escalations Center
          </h1>
          <p className="text-sm text-[#526d8e] dark:text-[#93b4d8] mt-1">
            Active manual and threshold-triggered escalations requiring Team Lead or Manager
            intervention.
          </p>
        </div>

        {/* Level Filter Segmented Control */}
        <div className="inline-flex items-center p-1 rounded-md bg-[#dce7f4] dark:bg-[#09182e] border border-[#cbd9ea] dark:border-[#183052] text-xs self-start">
          {(
            [
              { id: 'ALL', label: `All (${managerCount + teamLeadCount})` },
              { id: 'Manager', label: `Manager (${managerCount})` },
              { id: 'Team Lead', label: `Team Lead (${teamLeadCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLevelFilter(tab.id)}
              className={`px-3 py-1.5 rounded font-medium whitespace-nowrap transition-colors ${
                levelFilter === tab.id
                  ? 'bg-[#0c2340] dark:bg-[#0284c7] text-white shadow-xs'
                  : 'text-[#314a68] dark:text-[#93b4d8] hover:text-[#0c2340] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Escalation Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#526d8e] dark:text-[#93b4d8]">
              Manager Escalations (Critical / 7+ Rejections)
            </p>
            <p className="text-2xl font-display font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-1">
              {managerCount}
            </p>
          </div>
          <AlertOctagon className="w-6 h-6 text-red-600 dark:text-red-400" />
        </div>

        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#526d8e] dark:text-[#93b4d8]">
              Team Lead Flags & Escalations (5+ Rejections)
            </p>
            <p className="text-2xl font-display font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">
              {teamLeadCount}
            </p>
          </div>
          <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
        </div>
      </div>

      {/* Escalated Tickets Table */}
      <div className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden">
        {escalatedTickets.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
              No active escalations in this category
            </p>
            <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-1">
              Tickets escalated manually or auto-triggered at 5 or 7 rejections appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e4edf7] dark:divide-[#183052]">
            {escalatedTickets.map((ticket) => {
              const agent = ticket.assignedAgentId ? empMap.get(ticket.assignedAgentId) : null;
              const activeRej = getActiveRejections(ticket.rejections).length;
              const overdue = isTicketOverdue(ticket);

              return (
                <div
                  key={ticket.id}
                  className="p-5 hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => openTicketDetail(ticket.id)}
                        className="font-mono font-semibold text-[#0369a1] dark:text-sky-400 hover:underline"
                      >
                        {ticket.id}
                      </button>
                      <span className="text-[#8ba2be]">·</span>
                      <EscalationIndicator level={ticket.escalationLevel} />
                      <span className="text-[#8ba2be]">·</span>
                      <PriorityIndicator priority={ticket.priority} />
                      <span className="text-[#8ba2be]">·</span>
                      <TicketStatusIndicator status={ticket.status} />
                      {overdue && (
                        <>
                          <span className="text-[#8ba2be]">·</span>
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                            <Clock className="w-3 h-3" />
                            Overdue
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openTicketDetail(ticket.id)}
                      className="block text-left text-base font-semibold text-[#0c2340] dark:text-slate-100 hover:text-[#0369a1] dark:hover:text-sky-400 transition-colors"
                    >
                      {ticket.title}
                    </button>

                    {ticket.escalationReason && (
                      <p className="text-xs text-[#314a68] dark:text-slate-300">
                        {ticket.escalationReason}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526d8e] dark:text-[#93b4d8] pt-0.5">
                      <span>{ticket.department}</span>
                      <span>·</span>
                      <span>Owner: {agent?.name ?? 'Unassigned'}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {activeRej} active rejection{activeRej === 1 ? '' : 's'} (14d)
                      </span>
                      {ticket.escalatedAt && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            Escalated {formatDateTime(ticket.escalatedAt)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onReassignTicket(ticket)}
                      className="h-8 px-3 rounded-md border border-[#c5d6e9] dark:border-[#244068] hover:bg-[#eff5fc] dark:hover:bg-[#132b4f] text-xs font-medium text-[#0c2340] dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Reassign
                    </button>
                    {ticket.escalationLevel === 'Team Lead' && (
                      <button
                        type="button"
                        onClick={() => onEscalateTicket(ticket)}
                        className="h-8 px-3 rounded-md border border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-xs font-medium text-amber-800 dark:text-amber-300 whitespace-nowrap"
                      >
                        Escalate to Manager
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openTicketDetail(ticket.id)}
                      className="h-8 px-3 rounded-md bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9] text-white text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
