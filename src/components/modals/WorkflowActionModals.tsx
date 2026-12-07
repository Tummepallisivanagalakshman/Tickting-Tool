import React, { useEffect, useState } from 'react';
import { AlertOctagon, AlertTriangle, Paperclip, X } from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import { EscalationLevel, Ticket } from '../../types/ticketing';
import {
  computeAgentActiveTicketCount,
  getActiveRejections,
  MANAGER_REJECTION_ESCALATION_THRESHOLD,
  TEAM_LEAD_REJECTION_FLAG_THRESHOLD,
} from '../../utils/ticketingHelpers';
import { AvailabilityIndicator } from '../common/StatusDisplay';

export type WorkflowModalType =
  | 'reject'
  | 'escalate'
  | 'cancel'
  | 'resolve'
  | 'reassign'
  | 'attachment'
  | null;

interface WorkflowActionModalsProps {
  modalType: WorkflowModalType;
  ticket: Ticket | null;
  onClose: () => void;
}

const DEMO_SAMPLE_FILES = [
  { name: 'workstation-diagnostics-log.txt', size: '142 KB', type: 'text/plain' },
  { name: 'approval-signoff-sheet.pdf', size: '380 KB', type: 'application/pdf' },
  { name: 'batch-error-screenshot.png', size: '1.1 MB', type: 'image/png' },
  { name: 'affected-accounts-export.csv', size: '28 KB', type: 'text/csv' },
];

export const WorkflowActionModals: React.FC<WorkflowActionModalsProps> = ({
  modalType,
  ticket,
  onClose,
}) => {
  const {
    state,
    rejectTicket,
    escalateTicket,
    cancelTicket,
    resolveTicket,
    reassignTicket,
    addAttachment,
  } = useTicketing();

  const [reason, setReason] = useState('');
  const [escalationLevel, setEscalationLevel] = useState<EscalationLevel>('Team Lead');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [customFileName, setCustomFileName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!modalType || !ticket) return;
    setReason('');
    setError(null);
    setSelectedAgentId(ticket.assignedAgentId ?? '');
    setCustomFileName('');
    setEscalationLevel(
      state.demoRole === 'team_lead' || ticket.escalationLevel === 'Team Lead'
        ? 'Manager'
        : 'Team Lead'
    );
  }, [modalType, ticket, state.demoRole]);

  if (!modalType || !ticket) return null;

  const activeRejectionsCount = getActiveRejections(ticket.rejections).length;
  const projectedRejections = activeRejectionsCount + 1;
  const eligibleAgents = state.employees.filter((e) => e.isAgent);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (modalType === 'reject') {
      if (reason.trim().length < 10) {
        setError('A mandatory rejection reason of at least 10 characters is required.');
        return;
      }
      rejectTicket(ticket.id, reason);
      onClose();
      return;
    }

    if (modalType === 'cancel') {
      if (reason.trim().length < 8) {
        setError('Please enter a mandatory cancellation reason (at least 8 characters).');
        return;
      }
      cancelTicket(ticket.id, reason);
      onClose();
      return;
    }

    if (modalType === 'escalate') {
      if (reason.trim().length < 10) {
        setError('Please describe why this ticket requires escalation (at least 10 characters).');
        return;
      }
      escalateTicket(ticket.id, escalationLevel, reason);
      onClose();
      return;
    }

    if (modalType === 'resolve') {
      if (reason.trim().length < 10) {
        setError('Please provide a brief resolution summary (at least 10 characters).');
        return;
      }
      resolveTicket(ticket.id, reason);
      onClose();
      return;
    }

    if (modalType === 'reassign') {
      reassignTicket(ticket.id, selectedAgentId || null, reason || undefined);
      onClose();
      return;
    }

    if (modalType === 'attachment') {
      if (!customFileName.trim()) {
        setError('Select a sample file or enter a filename to simulate an attachment.');
        return;
      }
      addAttachment(ticket.id, customFileName.trim(), '256 KB', 'application/octet-stream');
      onClose();
    }
  };

  const titleMap: Record<Exclude<WorkflowModalType, null>, string> = {
    reject: `Reject Assignment — ${ticket.id}`,
    escalate: `Escalate Ticket — ${ticket.id}`,
    cancel: `Cancel Ticket — ${ticket.id}`,
    resolve: `Resolve Ticket — ${ticket.id}`,
    reassign: `Reassign Ticket — ${ticket.id}`,
    attachment: `Add Demo Attachment — ${ticket.id}`,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workflow-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2
            id="workflow-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {titleMap[modalType]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* REJECT ASSIGNMENT */}
          {modalType === 'reject' && (
            <>
              <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>Active rejections (last 14 days)</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {activeRejectionsCount} → {projectedRejections}
                  </span>
                </div>
                <p>
                  Rejecting returns this ticket to the Unassigned Queue and permanently records your
                  reason in Rejection Tracking.
                </p>
              </div>

              {projectedRejections >= MANAGER_REJECTION_ESCALATION_THRESHOLD ? (
                <div className="p-3 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-start gap-2.5 text-xs text-red-800 dark:text-red-300">
                  <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>
                    Submitting this rejection brings the 14-day counter to{' '}
                    <span className="font-mono font-semibold">{projectedRejections}</span>, which
                    will <strong>auto-escalate this ticket to a Manager</strong>.
                  </p>
                </div>
              ) : projectedRejections >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD ? (
                <div className="p-3 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>
                    Submitting this rejection brings the 14-day counter to{' '}
                    <span className="font-mono font-semibold">{projectedRejections}</span>, which
                    will <strong>automatically flag this ticket for Team Lead review</strong>.
                  </p>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="reject-reason"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Mandatory Rejection Reason *
                </label>
                <textarea
                  id="reject-reason"
                  rows={4}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this ticket cannot be handled by your role/team (e.g., requires Development DB access or wrong department routing)..."
                  className="w-full p-3 text-sm rounded-md bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  required
                />
              </div>
            </>
          )}

          {/* ESCALATE TICKET */}
          {modalType === 'escalate' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Escalation Target *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['Team Lead', 'Manager'] as EscalationLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setEscalationLevel(lvl)}
                      className={`px-3 py-2.5 rounded-md border text-xs font-semibold text-left transition-colors ${
                        escalationLevel === lvl
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label
                  htmlFor="escalate-reason"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Escalation Reason *
                </label>
                <textarea
                  id="escalate-reason"
                  rows={4}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="State blockers, SLA risk, or required leadership approvals..."
                  className="w-full p-3 text-sm rounded-md bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  required
                />
              </div>
            </>
          )}

          {/* CANCEL TICKET */}
          {modalType === 'cancel' && (
            <div>
              <label
                htmlFor="cancel-reason"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Mandatory Cancellation Reason *
              </label>
              <textarea
                id="cancel-reason"
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Duplicate request, issue resolved independently, or no longer needed..."
                className="w-full p-3 text-sm rounded-md bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                required
              />
            </div>
          )}

          {/* RESOLVE TICKET */}
          {modalType === 'resolve' && (
            <div>
              <label
                htmlFor="resolve-summary"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Resolution Summary *
              </label>
              <textarea
                id="resolve-summary"
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Document root cause and actions completed to resolve this ticket..."
                className="w-full p-3 text-sm rounded-md bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                required
              />
            </div>
          )}

          {/* REASSIGN TICKET */}
          {modalType === 'reassign' && (
            <>
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Select Agent (showing live workload & availability)
                </p>
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  <button
                    type="button"
                    onClick={() => setSelectedAgentId('')}
                    className={`w-full text-left px-3 py-2 rounded-md border text-xs transition-colors ${
                      selectedAgentId === ''
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Return to Unassigned Queue
                  </button>
                  {eligibleAgents.map((agent) => {
                    const active = computeAgentActiveTicketCount(state.tickets, agent.id);
                    const atCap = active >= agent.maxWorkload && agent.maxWorkload > 0;
                    const selected = selectedAgentId === agent.id;

                    return (
                      <button
                        key={agent.id}
                        type="button"
                        onClick={() => setSelectedAgentId(agent.id)}
                        className={`w-full text-left px-3 py-2 rounded-md border transition-colors flex items-center justify-between gap-2 ${
                          selected
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {agent.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {agent.department} · {agent.team}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <AvailabilityIndicator availability={agent.availability} />
                          <span
                            className={`font-mono tabular-nums text-xs ${
                              atCap
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {active}/{agent.maxWorkload}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="reassign-note"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Handoff Note (Optional)
                </label>
                <input
                  id="reassign-note"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional routing context for the assigned agent..."
                  className="w-full h-9 px-3 text-sm rounded-md bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>
            </>
          )}

          {/* PROTOTYPE ATTACHMENT */}
          {modalType === 'attachment' && (
            <>
              <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                Prototype interaction only — adds file metadata to this ticket locally without
                uploading files to a backend server.
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Quick Sample Files
                </p>
                <div className="space-y-1.5">
                  {DEMO_SAMPLE_FILES.map((file) => (
                    <button
                      key={file.name}
                      type="button"
                      onClick={() => {
                        addAttachment(ticket.id, file.name, file.size, file.type);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors"
                    >
                      <span className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {file.name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">
                        {file.size}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="custom-file-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Or Enter Custom Filename
                </label>
                <input
                  id="custom-file-name"
                  type="text"
                  value={customFileName}
                  onChange={(e) => setCustomFileName(e.target.value)}
                  placeholder="e.g., network-capture-dec07.pcap"
                  className="w-full h-9 px-3 text-sm rounded-md bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>
            </>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-4 py-2 text-xs font-semibold text-white rounded-md transition-colors ${
                modalType === 'reject' || modalType === 'cancel'
                  ? 'bg-red-600 hover:bg-red-700'
                  : modalType === 'escalate'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {modalType === 'reject'
                ? 'Confirm Rejection'
                : modalType === 'escalate'
                  ? `Escalate to ${escalationLevel}`
                  : modalType === 'cancel'
                    ? 'Cancel Ticket'
                    : modalType === 'resolve'
                      ? 'Mark Resolved'
                      : modalType === 'reassign'
                        ? 'Save Assignment'
                        : 'Attach File'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
