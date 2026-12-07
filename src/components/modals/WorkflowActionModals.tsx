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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040b16]/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workflow-modal-title"
    >
      <div className="bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#244068] rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#e4edf7] dark:border-[#183052] flex items-center justify-between">
          <h2
            id="workflow-modal-title"
            className="text-base font-semibold text-[#0c2340] dark:text-slate-100"
          >
            {titleMap[modalType]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded text-[#6f89a8] hover:text-[#0c2340] dark:hover:text-slate-200 hover:bg-[#eff5fc] dark:hover:bg-[#132b4f]"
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
              <div className="p-3.5 rounded-md bg-[#f1f6fc] dark:bg-[#09182e] border border-[#d5e2f0] dark:border-[#183052] text-xs text-[#314a68] dark:text-[#93b4d8] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>Active rejections (last 14 days)</span>
                  <span className="font-mono font-semibold text-[#0c2340] dark:text-slate-100">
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
                  className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
                >
                  Mandatory Rejection Reason *
                </label>
                <textarea
                  id="reject-reason"
                  rows={4}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this ticket cannot be handled by your role/team (e.g., requires Development DB access or wrong department routing)..."
                  className="w-full p-3 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
                  required
                />
              </div>
            </>
          )}

          {/* ESCALATE TICKET */}
          {modalType === 'escalate' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5">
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
                          ? 'border-[#0369a1] dark:border-sky-400 bg-[#ebf4fd] dark:bg-sky-950/60 text-[#035388] dark:text-sky-300'
                          : 'border-[#c5d6e9] dark:border-[#244068] text-[#314a68] dark:text-slate-300 hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]'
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
                  className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
                >
                  Escalation Reason *
                </label>
                <textarea
                  id="escalate-reason"
                  rows={4}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="State blockers, SLA risk, or required leadership approvals..."
                  className="w-full p-3 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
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
                className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
              >
                Mandatory Cancellation Reason *
              </label>
              <textarea
                id="cancel-reason"
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Duplicate request, issue resolved independently, or no longer needed..."
                className="w-full p-3 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
                required
              />
            </div>
          )}

          {/* RESOLVE TICKET */}
          {modalType === 'resolve' && (
            <div>
              <label
                htmlFor="resolve-summary"
                className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
              >
                Resolution Summary *
              </label>
              <textarea
                id="resolve-summary"
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Document root cause and actions completed to resolve this ticket..."
                className="w-full p-3 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
                required
              />
            </div>
          )}

          {/* REASSIGN TICKET */}
          {modalType === 'reassign' && (
            <>
              <div>
                <p className="text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-2">
                  Select Agent (showing live workload & availability)
                </p>
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  <button
                    type="button"
                    onClick={() => setSelectedAgentId('')}
                    className={`w-full text-left px-3 py-2 rounded-md border text-xs transition-colors ${
                      selectedAgentId === ''
                        ? 'border-[#0369a1] dark:border-sky-400 bg-[#ebf4fd] dark:bg-sky-950/60 text-[#035388] dark:text-sky-300 font-semibold'
                        : 'border-[#d5e2f0] dark:border-[#183052] text-[#314a68] dark:text-slate-300 hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]'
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
                            ? 'border-[#0369a1] dark:border-sky-400 bg-[#ebf4fd] dark:bg-sky-950/60'
                            : 'border-[#d5e2f0] dark:border-[#183052] hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0c2340] dark:text-slate-100 truncate">
                            {agent.name}
                          </p>
                          <p className="text-[11px] text-[#526d8e] dark:text-[#93b4d8] truncate">
                            {agent.department} · {agent.team}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <AvailabilityIndicator availability={agent.availability} />
                          <span
                            className={`font-mono tabular-nums text-xs ${
                              atCap
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : 'text-[#314a68] dark:text-slate-300'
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
                  className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
                >
                  Handoff Note (Optional)
                </label>
                <input
                  id="reassign-note"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional routing context for the assigned agent..."
                  className="w-full h-9 px-3 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
                />
              </div>
            </>
          )}

          {/* PROTOTYPE ATTACHMENT */}
          {modalType === 'attachment' && (
            <>
              <div className="p-3 rounded-md bg-[#f1f6fc] dark:bg-[#09182e] border border-[#d5e2f0] dark:border-[#183052] text-xs text-[#314a68] dark:text-[#93b4d8]">
                Prototype interaction only — adds file metadata to this ticket locally without
                uploading files to a backend server.
              </div>

              <div>
                <p className="text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-2">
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
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md border border-[#d5e2f0] dark:border-[#183052] hover:bg-[#f4f8fd] dark:hover:bg-[#132b4f] text-left transition-colors"
                    >
                      <span className="flex items-center gap-2 text-xs font-medium text-[#0c2340] dark:text-slate-200 truncate">
                        <Paperclip className="w-3.5 h-3.5 text-[#6f89a8] shrink-0" />
                        {file.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#526d8e] dark:text-[#93b4d8] shrink-0">
                        {file.size}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="custom-file-name"
                  className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
                >
                  Or Enter Custom Filename
                </label>
                <input
                  id="custom-file-name"
                  type="text"
                  value={customFileName}
                  onChange={(e) => setCustomFileName(e.target.value)}
                  placeholder="e.g., network-capture-dec07.pcap"
                  className="w-full h-9 px-3 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
                />
              </div>
            </>
          )}

          <div className="pt-3 border-t border-[#e4edf7] dark:border-[#183052] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#314a68] dark:text-slate-300 bg-white dark:bg-[#0e213d] border border-[#c5d6e9] dark:border-[#244068] rounded-md hover:bg-[#eff5fc] dark:hover:bg-[#132b4f] transition-colors"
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
                    : modalType === 'resolve'
                      ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
                      : 'bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9]'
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
