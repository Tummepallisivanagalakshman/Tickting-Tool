import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  Lock,
  MessageSquare,
  Paperclip,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import { Ticket } from '../../types/ticketing';
import {
  computeAgentActiveTicketCount,
  formatDateTime,
  formatRelativeTime,
  getActiveRejections,
  getArchivedRejections,
  getDaysUntilNextReset,
  getEmployeeInitials,
  getRoleLabel,
  isTicketActive,
  isTicketOverdue,
  MANAGER_REJECTION_ESCALATION_THRESHOLD,
  TEAM_LEAD_REJECTION_FLAG_THRESHOLD,
} from '../../utils/ticketingHelpers';
import {
  AvailabilityIndicator,
  EscalationIndicator,
  PriorityIndicator,
  TicketStatusIndicator,
} from '../common/StatusDisplay';
import { WorkflowModalType } from '../modals/WorkflowActionModals';

interface TicketDetailViewProps {
  ticket: Ticket;
  onEditTicket: (ticket: Ticket) => void;
  onOpenWorkflowModal: (type: WorkflowModalType, ticket: Ticket) => void;
}

export const TicketDetailView: React.FC<TicketDetailViewProps> = ({
  ticket,
  onEditTicket,
  onOpenWorkflowModal,
}) => {
  const {
    state,
    currentUser,
    closeTicketDetail,
    acceptTicket,
    startWorkingTicket,
    claimTicket,
    closeTicket,
    addComment,
  } = useTicketing();

  const [commentText, setCommentText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [historyTab, setHistoryTab] = useState<'activity' | 'status' | 'rejections'>('activity');

  const empMap = useMemo(
    () => new Map(state.employees.map((e) => [e.id, e])),
    [state.employees]
  );

  const reporter = empMap.get(ticket.reporterId);
  const assignedAgent = ticket.assignedAgentId ? empMap.get(ticket.assignedAgentId) : null;
  const active = isTicketActive(ticket.status);
  const overdue = isTicketOverdue(ticket);

  const activeRejections = getActiveRejections(ticket.rejections);
  const archivedRejections = getArchivedRejections(ticket.rejections);
  const daysToReset = getDaysUntilNextReset(ticket.rejections);

  // Role-based permission checks
  const isReporter = ticket.reporterId === currentUser.id;
  const isAssignedToMe = ticket.assignedAgentId === currentUser.id;
  const isLeadership =
    state.demoRole === 'team_lead' ||
    state.demoRole === 'manager' ||
    state.demoRole === 'admin';
  const canViewInternalNotes = state.demoRole !== 'employee';
  const canPostInternalNotes = state.demoRole !== 'employee';
  const canEdit = active && (isLeadership || (isReporter && ticket.status === 'Open'));
  const canClaim = active && ticket.assignedAgentId === null && currentUser.isAgent;
  const canAccept = isAssignedToMe && ticket.status === 'Assigned';
  const canStartWork =
    isAssignedToMe && ticket.status === 'Accepted';
  const canResolve =
    ((ticket.status === 'In Progress' || ticket.status === 'Escalated') &&
      (isAssignedToMe || isLeadership)) ||
    (isReporter && active && !isAssignedToMe);
  const canClose =
    ticket.status === 'Resolved' && (isLeadership || isReporter);
  const canEscalate =
    active &&
    (isAssignedToMe || isLeadership) &&
    ticket.escalationLevel !== 'Manager';
  const canReject = active && isAssignedToMe && currentUser.isAgent;
  const canReassign =
    active && (isLeadership || (state.demoRole === 'hr' && ticket.department === 'HR'));
  const canCancel = active && (isReporter || isLeadership);

  const visibleComments = ticket.comments.filter(
    (c) => !c.isInternal || canViewInternalNotes
  );

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(ticket.id, commentText, canPostInternalNotes && isInternalNote);
    setCommentText('');
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Primary Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={closeTicketDetail}
            className="h-9 px-3 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                {ticket.id}
              </span>
              <span>·</span>
              <span>{ticket.department}</span>
              <span>·</span>
              <TicketStatusIndicator status={ticket.status} />
              <span>·</span>
              <PriorityIndicator priority={ticket.priority} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => onEditTicket(ticket)}
              className="h-9 px-3 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
          )}
          {canClaim && (
            <button
              type="button"
              onClick={() => claimTicket(ticket.id)}
              className="h-9 px-3.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Claim Ticket
            </button>
          )}
          {canAccept && (
            <button
              type="button"
              onClick={() => acceptTicket(ticket.id)}
              className="h-9 px-3.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Accept Assignment
            </button>
          )}
          {canStartWork && !canAccept && (
            <button
              type="button"
              onClick={() => startWorkingTicket(ticket.id)}
              className="h-9 px-3.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Start Working
            </button>
          )}
          {canResolve && (
            <button
              type="button"
              onClick={() => onOpenWorkflowModal('resolve', ticket)}
              className="h-9 px-3.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Resolve
            </button>
          )}
          {canClose && (
            <button
              type="button"
              onClick={() => closeTicket(ticket.id)}
              className="h-9 px-3.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Close Ticket
            </button>
          )}
        </div>
      </div>

      {/* Alert Banners (Overdue / Escalation / Rejection Thresholds) */}
      {(overdue || ticket.escalationLevel !== 'None' || activeRejections.length >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD) && (
        <div className="space-y-2.5">
          {ticket.escalationLevel !== 'None' && (
            <div
              className={`p-3.5 rounded-lg border flex items-start gap-3 text-xs ${
                ticket.escalationLevel === 'Manager'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
              }`}
            >
              {ticket.escalationLevel === 'Manager' ? (
                <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              )}
              <div>
                <p className="font-semibold">
                  Escalated to {ticket.escalationLevel}
                  {activeRejections.length >= MANAGER_REJECTION_ESCALATION_THRESHOLD
                    ? ` · ${activeRejections.length} Active Rejections (14d)`
                    : activeRejections.length >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD
                      ? ` · Flagged at ${activeRejections.length} Active Rejections (14d)`
                      : ''}
                </p>
                {ticket.escalationReason && (
                  <p className="mt-0.5 opacity-90">{ticket.escalationReason}</p>
                )}
              </div>
            </div>
          )}

          {overdue && (
            <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 flex items-center gap-2.5 text-xs text-red-800 dark:text-red-300">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                <strong>SLA Overdue:</strong> Target resolution deadline was{' '}
                <span className="font-mono">{formatDateTime(ticket.dueAt)}</span>.
              </span>
            </div>
          )}
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns: Description, Conversation, Attachments, History */}
        <div className="lg:col-span-2 space-y-6">
          {/* Ticket Information */}
          <section className="p-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {ticket.title}
            </h1>
            <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {ticket.description}
            </p>

            {ticket.resolutionSummary && (
              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Resolution Summary
                </p>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                  {ticket.resolutionSummary}
                </p>
              </div>
            )}

            {ticket.cancellationReason && (
              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Cancellation Reason
                </p>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                  {ticket.cancellationReason}
                </p>
              </div>
            )}
          </section>

          {/* Attachments Section */}
          <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Attachments ({ticket.attachments.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Prototype file metadata only — no real file upload server connected
                </p>
              </div>
              {active && (
                <button
                  type="button"
                  onClick={() => onOpenWorkflowModal('attachment', ticket)}
                  className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  Add Attachment
                </button>
              )}
            </div>

            {ticket.attachments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No attachments recorded on this ticket.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {ticket.attachments.map((att) => {
                  const uploader = empMap.get(att.uploadedById);
                  return (
                    <li
                      key={att.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {att.fileName}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400">
                            {uploader?.name ?? 'User'} · {formatRelativeTime(att.uploadedAt)}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-slate-500 shrink-0">{att.fileSize}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Conversation History */}
          <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-slate-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Conversation History ({visibleComments.length})
                </h2>
              </div>
              {!canViewInternalNotes && (
                <span className="text-xs text-slate-400">Public updates only</span>
              )}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleComments.length === 0 ? (
                <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                  No messages yet. Post a reply or internal update below.
                </div>
              ) : (
                visibleComments.map((cmt) => {
                  const author = empMap.get(cmt.authorId);
                  return (
                    <div
                      key={cmt.id}
                      className={`p-5 ${
                        cmt.isInternal
                          ? 'bg-amber-50/40 dark:bg-amber-950/20'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="w-6 h-6 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-[11px] flex items-center justify-center shrink-0">
                            {getEmployeeInitials(author?.name ?? 'US')}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {author?.name ?? 'Unknown'}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {author ? getRoleLabel(author.role, author.isAgent) : ''}
                          </span>
                          {cmt.isInternal && (
                            <>
                              <span className="text-slate-400">·</span>
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                                <Lock className="w-3 h-3" />
                                Internal Note
                              </span>
                            </>
                          )}
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                          {formatDateTime(cmt.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {cmt.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Reply Composer */}
            <form
              onSubmit={handleCommentSubmit}
              className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3"
            >
              {canPostInternalNotes && (
                <div className="inline-flex items-center p-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(false)}
                    className={`px-3 py-1 rounded font-medium transition-colors ${
                      !isInternalNote
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Public Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(true)}
                    className={`px-3 py-1 rounded font-medium inline-flex items-center gap-1 transition-colors ${
                      isInternalNote
                        ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    Internal Agent Update
                  </button>
                </div>
              )}

              <textarea
                rows={3}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  isInternalNote
                    ? 'Write an internal agent/team note (not visible to standard Employee reporters)...'
                    : 'Write a reply visible to the reporter and assigned agents...'
                }
                className="w-full p-3 text-sm rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              />
              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isInternalNote ? 'Post Internal Update' : 'Send Comment'}
                </button>
              </div>
            </form>
          </section>

          {/* Activity Timeline / Status History / Rejection History Tabs */}
          <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-6 overflow-x-auto">
              {(
                [
                  { id: 'activity', label: `Activity Timeline (${ticket.activityLog.length})` },
                  { id: 'status', label: `Status History (${ticket.statusHistory.length})` },
                  { id: 'rejections', label: `Rejection History (${ticket.rejections.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryTab(tab.id)}
                  className={`pb-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                    historyTab === tab.id
                      ? 'border-blue-600 text-blue-700 dark:text-blue-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-5">
              {historyTab === 'activity' && (
                <ol className="space-y-4">
                  {ticket.activityLog.map((act) => {
                    const actor = empMap.get(act.actorId);
                    return (
                      <li key={act.id} className="flex items-start justify-between gap-4 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {act.action}
                          </p>
                          <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                            {actor?.name ?? 'System'} — {act.detail}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                          {formatDateTime(act.timestamp)}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}

              {historyTab === 'status' && (
                <ol className="space-y-3.5">
                  {[...ticket.statusHistory].reverse().map((entry) => {
                    const actor = empMap.get(entry.changedById);
                    return (
                      <li
                        key={entry.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            {entry.fromStatus ? (
                              <>
                                <span className="text-slate-500">{entry.fromStatus}</span>
                                <span className="text-slate-400">→</span>
                              </>
                            ) : (
                              <span className="text-slate-400">Initial:</span>
                            )}
                            <TicketStatusIndicator status={entry.toStatus} />
                          </div>
                          <p className="text-slate-500 dark:text-slate-400 mt-1">
                            By {actor?.name ?? 'System'}
                            {entry.note ? ` · ${entry.note}` : ''}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                          {formatDateTime(entry.changedAt)}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}

              {historyTab === 'rejections' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs pb-3 border-b border-slate-100 dark:border-slate-800">
                    <span>
                      Active (last 14d):{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        {activeRejections.length}
                      </strong>
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span>
                      Archived (&gt;14d):{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        {archivedRejections.length}
                      </strong>
                    </span>
                    {daysToReset !== null && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">|</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          Oldest active resets in{' '}
                          <span className="font-mono font-semibold">{daysToReset}d</span>
                        </span>
                      </>
                    )}
                  </div>

                  {ticket.rejections.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No assignment rejections recorded for this ticket.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {[...ticket.rejections].reverse().map((rej) => {
                        const agent = empMap.get(rej.agentId);
                        const isArchived = archivedRejections.some((a) => a.id === rej.id);
                        return (
                          <li
                            key={rej.id}
                            className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {agent?.name ?? 'Unknown Agent'}
                                </span>
                                <span className="text-slate-400">·</span>
                                <span
                                  className={
                                    isArchived
                                      ? 'text-slate-400'
                                      : 'text-amber-700 dark:text-amber-400 font-medium'
                                  }
                                >
                                  {isArchived ? 'Archived (>14d)' : 'Active (14d window)'}
                                </span>
                              </div>
                              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                                {formatDateTime(rej.rejectedAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-600 dark:text-slate-400">{rej.reason}</p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Sidebar: Role Actions, Metadata, Reporter, Assignment */}
        <aside className="space-y-5">
          {/* Workflow Actions Card */}
          <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Available Role Actions
            </h2>
            <div className="space-y-2">
              {canAccept && (
                <button
                  type="button"
                  onClick={() => acceptTicket(ticket.id)}
                  className="w-full h-9 px-3 rounded-md bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white flex items-center gap-2 transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Accept Assignment
                </button>
              )}
              {canStartWork && (
                <button
                  type="button"
                  onClick={() => startWorkingTicket(ticket.id)}
                  className="w-full h-9 px-3 rounded-md bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white flex items-center gap-2 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  Start Working
                </button>
              )}
              {canResolve && (
                <button
                  type="button"
                  onClick={() => onOpenWorkflowModal('resolve', ticket)}
                  className="w-full h-9 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white flex items-center gap-2 transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark as Resolved
                </button>
              )}
              {canClose && (
                <button
                  type="button"
                  onClick={() => closeTicket(ticket.id)}
                  className="w-full h-9 px-3 rounded-md bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-xs font-semibold text-white dark:text-slate-900 flex items-center gap-2 transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Close Ticket
                </button>
              )}
              {canReassign && (
                <button
                  type="button"
                  onClick={() => onOpenWorkflowModal('reassign', ticket)}
                  className="w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Reassign Ticket
                </button>
              )}
              {canEscalate && (
                <button
                  type="button"
                  onClick={() => onOpenWorkflowModal('escalate', ticket)}
                  className="w-full h-9 px-3 rounded-md border border-amber-200 dark:border-amber-900/70 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2 transition-colors"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Escalate Ticket
                </button>
              )}
              {canReject && (
                <button
                  type="button"
                  onClick={() => onOpenWorkflowModal('reject', ticket)}
                  className="w-full h-9 px-3 rounded-md border border-red-200 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-red-700 dark:text-red-400 flex items-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reject Assignment (Reason Req.)
                </button>
              )}
              {canCancel && (
                <button
                  type="button"
                  onClick={() => onOpenWorkflowModal('cancel', ticket)}
                  className="w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-400 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2 transition-colors"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Cancel Ticket
                </button>
              )}
              {isAssignedToMe &&
                (ticket.status === 'Assigned' || ticket.status === 'Accepted') && (
                  <p className="pt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {ticket.status === 'Assigned'
                      ? 'Accept assignment and start working to unlock Mark as Resolved.'
                      : 'Click Start Working to move this ticket to In Progress and unlock Mark as Resolved.'}
                  </p>
                )}
              {!canAccept &&
                !canStartWork &&
                !canResolve &&
                !canClose &&
                !canReassign &&
                !canEscalate &&
                !canReject &&
                !canCancel && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No additional workflow transitions available for your active demo role on this
                    ticket status.
                  </p>
                )}
            </div>
          </section>

          {/* Ticket Details Summary */}
          <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
            <h2 className="font-semibold text-slate-500 dark:text-slate-400">
              Ticket Information
            </h2>
            <dl className="space-y-2.5">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Ticket ID</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {ticket.id}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Department</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {ticket.department}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Escalation</dt>
                <dd>
                  <EscalationIndicator level={ticket.escalationLevel} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Active Rejections (14d)</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {activeRejections.length} / {ticket.rejections.length} total
                </dd>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">Created</dt>
                <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {formatDateTime(ticket.createdAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Last Updated</dt>
                <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {formatDateTime(ticket.updatedAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Target Due</dt>
                <dd
                  className={`font-mono tabular-nums ${
                    overdue
                      ? 'text-red-600 dark:text-red-400 font-semibold'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {formatDateTime(ticket.dueAt)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Reporter Details */}
          <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
            <h2 className="font-semibold text-slate-500 dark:text-slate-400">Reporter Details</h2>
            {reporter ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold flex items-center justify-center shrink-0">
                    {getEmployeeInitials(reporter.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {reporter.name}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 truncate">{reporter.title}</p>
                  </div>
                </div>
                <p className="text-slate-600 dark:text-slate-400">
                  {reporter.department} · {reporter.team}
                </p>
                <p className="font-mono text-[11px] text-slate-500 truncate">{reporter.email}</p>
              </div>
            ) : (
              <p className="text-slate-500">Unknown reporter</p>
            )}
          </section>

          {/* Assignment Details */}
          <section className="p-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
            <h2 className="font-semibold text-slate-500 dark:text-slate-400">Assignment Details</h2>
            {assignedAgent ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded bg-blue-600 text-white font-semibold flex items-center justify-center shrink-0">
                    {getEmployeeInitials(assignedAgent.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {assignedAgent.name}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 truncate">
                      {assignedAgent.team}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-500 dark:text-slate-400">Availability</span>
                  <AvailabilityIndicator availability={assignedAgent.availability} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Active Load</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {computeAgentActiveTicketCount(state.tickets, assignedAgent.id)} /{' '}
                    {assignedAgent.maxWorkload}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Shift</span>
                  <span className="text-slate-700 dark:text-slate-300">{assignedAgent.shift}</span>
                </div>
              </div>
            ) : (
              <p className="text-slate-500 dark:text-slate-400">
                Currently unassigned and waiting in the Unassigned Queue.
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
