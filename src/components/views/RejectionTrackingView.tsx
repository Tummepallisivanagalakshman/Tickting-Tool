import React, { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, Clock, History, RotateCcw } from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import {
  formatDateTime,
  getActiveRejections,
  getArchivedRejections,
  getDaysUntilNextReset,
  MANAGER_REJECTION_ESCALATION_THRESHOLD,
  TEAM_LEAD_REJECTION_FLAG_THRESHOLD,
} from '../../utils/ticketingHelpers';
import { TicketStatusIndicator } from '../common/StatusDisplay';

export const RejectionTrackingView: React.FC = () => {
  const { state, openTicketDetail } = useTicketing();
  const [filterMode, setFilterMode] = useState<'all' | 'flagged' | 'escalated' | 'archived'>('all');

  const empMap = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees]
  );

  const ticketsWithRejections = useMemo(() => {
    return state.tickets
      .filter((t) => t.rejections.length > 0)
      .map((ticket) => {
        const active = getActiveRejections(ticket.rejections);
        const archived = getArchivedRejections(ticket.rejections);
        const daysUntilReset = getDaysUntilNextReset(ticket.rejections);
        return {
          ticket,
          activeCount: active.length,
          archivedCount: archived.length,
          totalCount: ticket.rejections.length,
          daysUntilReset,
        };
      })
      .sort((a, b) => b.activeCount - a.activeCount || b.totalCount - a.totalCount);
  }, [state.tickets]);

  const filteredSummaries = useMemo(() => {
    return ticketsWithRejections.filter((item) => {
      if (filterMode === 'flagged') {
        return (
          item.activeCount >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD &&
          item.activeCount < MANAGER_REJECTION_ESCALATION_THRESHOLD
        );
      }
      if (filterMode === 'escalated') {
        return item.activeCount >= MANAGER_REJECTION_ESCALATION_THRESHOLD;
      }
      if (filterMode === 'archived') {
        return item.archivedCount > 0;
      }
      return true;
    });
  }, [ticketsWithRejections, filterMode]);

  const allRejectionEvents = useMemo(() => {
    return state.tickets
      .flatMap((ticket) => {
        const archivedIds = new Set(getArchivedRejections(ticket.rejections).map((r) => r.id));
        return ticket.rejections.map((rej) => ({
          ...rej,
          ticketId: ticket.id,
          ticketTitle: ticket.title,
          department: ticket.department,
          isArchived: archivedIds.has(rej.id),
        }));
      })
      .sort((a, b) => new Date(b.rejectedAt).getTime() - new Date(a.rejectedAt).getTime());
  }, [state.tickets]);

  const metrics = useMemo(() => {
    const flagged = ticketsWithRejections.filter(
      (i) => i.activeCount >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD
    ).length;
    const managerEscalated = ticketsWithRejections.filter(
      (i) => i.activeCount >= MANAGER_REJECTION_ESCALATION_THRESHOLD
    ).length;
    const archivedEvents = allRejectionEvents.filter((e) => e.isArchived).length;
    return {
      trackedTickets: ticketsWithRejections.length,
      flagged,
      managerEscalated,
      archivedEvents,
    };
  }, [ticketsWithRejections, allRejectionEvents]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0c2340] dark:text-slate-100">
          Rejection Tracking & Threshold Governance
        </h1>
        <p className="text-sm text-[#526d8e] dark:text-[#93b4d8] mt-1">
          Tracks mandatory agent rejection reasons per ticket with automated 5-rejection Team Lead
          flags, 7-rejection Manager escalations, and a rolling 14-day active counter reset that
          preserves full historical records.
        </p>
      </div>

      {/* Policy Threshold Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Team Lead Flag Threshold
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-xl font-display font-bold font-mono tabular-nums text-[#0c2340] dark:text-slate-100 mt-1.5">
            {TEAM_LEAD_REJECTION_FLAG_THRESHOLD} active rejections
          </p>
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-1">
            Currently flagged: <span className="font-mono font-semibold">{metrics.flagged}</span>{' '}
            ticket{metrics.flagged === 1 ? '' : 's'}
          </p>
        </div>

        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-red-700 dark:text-red-400">
              Manager Auto-Escalation
            </span>
            <AlertOctagon className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="text-xl font-display font-bold font-mono tabular-nums text-[#0c2340] dark:text-slate-100 mt-1.5">
            {MANAGER_REJECTION_ESCALATION_THRESHOLD} active rejections
          </p>
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-1">
            Escalated to Manager:{' '}
            <span className="font-mono font-semibold">{metrics.managerEscalated}</span> ticket
            {metrics.managerEscalated === 1 ? '' : 's'}
          </p>
        </div>

        <div className="p-4 rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0369a1] dark:text-sky-400">
              14-Day Rolling Window
            </span>
            <History className="w-4 h-4 text-[#0369a1] dark:text-sky-400" />
          </div>
          <p className="text-xl font-display font-bold font-mono tabular-nums text-[#0c2340] dark:text-slate-100 mt-1.5">
            14-day active reset
          </p>
          <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-1">
            Archived historical entries preserved:{' '}
            <span className="font-mono font-semibold">{metrics.archivedEvents}</span>
          </p>
        </div>
      </div>

      {/* Per-Ticket Rejection Counter Table */}
      <section className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e4edf7] dark:border-[#183052] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
              Rejection Count Per Ticket
            </h2>
            <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-0.5">
              Compare active 14-day counts against preserved all-time historical totals
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-md bg-[#dce7f4] dark:bg-[#09182e] border border-[#cbd9ea] dark:border-[#183052] text-xs self-start">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'flagged', label: 'Team Lead Flag (5–6)' },
                { id: 'escalated', label: 'Manager Escalated (7+)' },
                { id: 'archived', label: 'Has >14d Archived' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-2.5 py-1 rounded font-medium whitespace-nowrap transition-colors ${
                  filterMode === tab.id
                    ? 'bg-[#0c2340] dark:bg-[#0284c7] text-white shadow-xs'
                    : 'text-[#314a68] dark:text-[#93b4d8] hover:text-[#0c2340] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#cbd9ea] dark:border-[#183052] bg-[#f1f6fc] dark:bg-[#09182e] text-xs font-semibold text-[#47607e] dark:text-[#93b4d8]">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Active (14d)</th>
                <th className="py-3 px-4 text-right">Archived (&gt;14d)</th>
                <th className="py-3 px-4 text-right">Historical Total</th>
                <th className="py-3 px-4">Threshold State</th>
                <th className="py-3 px-4 text-right">Next Window Roll-off</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4edf7] dark:divide-[#183052] text-sm">
              {filteredSummaries.map(
                ({ ticket, activeCount, archivedCount, totalCount, daysUntilReset }) => {
                  const isManager = activeCount >= MANAGER_REJECTION_ESCALATION_THRESHOLD;
                  const isTeamLead =
                    activeCount >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD && !isManager;

                  return (
                    <tr
                      key={ticket.id}
                      onClick={() => openTicketDetail(ticket.id)}
                      className="hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]/70 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs font-semibold text-[#0369a1] dark:text-sky-400">
                          {ticket.id}
                        </span>
                        <p className="text-xs font-medium text-[#0c2340] dark:text-slate-100 mt-0.5 line-clamp-1 max-w-md">
                          {ticket.title}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#314a68] dark:text-slate-300">
                        {ticket.department}
                      </td>
                      <td className="py-3 px-4">
                        <TicketStatusIndicator status={ticket.status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold">
                        <span
                          className={
                            isManager
                              ? 'text-red-700 dark:text-red-400'
                              : isTeamLead
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-[#0c2340] dark:text-slate-100'
                          }
                        >
                          {activeCount}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#526d8e] dark:text-[#93b4d8]">
                        {archivedCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-medium text-[#0c2340] dark:text-slate-200">
                        {totalCount}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {isManager ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-red-700 dark:text-red-400">
                            <AlertOctagon className="w-3.5 h-3.5" />
                            Escalated to Manager
                          </span>
                        ) : isTeamLead ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Flagged for Team Lead
                          </span>
                        ) : activeCount === 4 ? (
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            1 away from Team Lead flag
                          </span>
                        ) : (
                          <span className="text-[#526d8e] dark:text-[#93b4d8]">
                            Below threshold
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#526d8e] dark:text-[#93b4d8]">
                        {daysUntilReset !== null ? `in ${daysUntilReset}d` : 'Reset complete'}
                      </td>
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Complete Historical Rejection Ledger */}
      <section className="rounded-lg bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#1d385e] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e4edf7] dark:border-[#183052] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#6f89a8]" />
            <h2 className="text-sm font-semibold text-[#0c2340] dark:text-slate-100">
              Complete Rejection History Log ({allRejectionEvents.length})
            </h2>
          </div>
          <span className="text-xs text-[#526d8e] dark:text-[#93b4d8]">
            Historical records preserved permanently after 14-day active reset
          </span>
        </div>

        <ul className="divide-y divide-[#e4edf7] dark:divide-[#183052]">
          {allRejectionEvents.map((event) => {
            const agent = empMap.get(event.agentId);
            return (
              <li
                key={event.id}
                className="px-5 py-3.5 hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]/70 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openTicketDetail(event.ticketId)}
                      className="font-mono font-semibold text-[#0369a1] dark:text-sky-400 hover:underline"
                    >
                      {event.ticketId}
                    </button>
                    <span className="text-[#8ba2be]">·</span>
                    <span className="font-semibold text-[#0c2340] dark:text-slate-100">
                      {agent?.name ?? 'Unknown Agent'}
                    </span>
                    <span className="text-[#8ba2be]">·</span>
                    <span className="text-[#526d8e] dark:text-[#93b4d8]">{event.department}</span>
                    <span className="text-[#8ba2be]">·</span>
                    <span
                      className={
                        event.isArchived
                          ? 'text-[#6f89a8] inline-flex items-center gap-1'
                          : 'text-amber-700 dark:text-amber-400 font-medium inline-flex items-center gap-1'
                      }
                    >
                      <Clock className="w-3 h-3" />
                      {event.isArchived ? 'Archived (>14d)' : 'Active (14d window)'}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-[#6f89a8] shrink-0">
                    {formatDateTime(event.rejectedAt)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#314a68] dark:text-slate-300 leading-relaxed">
                  {event.reason}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};
