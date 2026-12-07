import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import { DepartmentName, Ticket, TicketPriority } from '../../types/ticketing';
import {
  ALL_DEPARTMENTS,
  ALL_PRIORITIES,
  computeAgentActiveTicketCount,
} from '../../utils/ticketingHelpers';

interface TicketFormModalProps {
  open: boolean;
  editingTicket?: Ticket | null;
  onClose: () => void;
  onCreated?: (ticket: Ticket) => void;
}

function toDateInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const TicketFormModal: React.FC<TicketFormModalProps> = ({
  open,
  editingTicket,
  onClose,
  onCreated,
}) => {
  const { state, createTicket, editTicket } = useTicketing();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState<DepartmentName>('Support');
  const [priority, setPriority] = useState<TicketPriority>('Medium');
  const [dueDate, setDueDate] = useState('');
  const [assignedAgentId, setAssignedAgentId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const canAssignOnCreate =
    state.demoRole === 'team_lead' ||
    state.demoRole === 'manager' ||
    state.demoRole === 'admin';

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTicket) {
      setTitle(editingTicket.title);
      setDescription(editingTicket.description);
      setDepartment(editingTicket.department);
      setPriority(editingTicket.priority);
      setDueDate(toDateInputValue(editingTicket.dueAt));
      setAssignedAgentId(editingTicket.assignedAgentId ?? '');
    } else {
      const defaultDue = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      setTitle('');
      setDescription('');
      setDepartment('Support');
      setPriority('Medium');
      setDueDate(toDateInputValue(defaultDue.toISOString()));
      setAssignedAgentId('');
    }
  }, [open, editingTicket]);

  if (!open) return null;

  const eligibleAgents = state.employees.filter((e) => e.isAgent);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 6) {
      setError('Please enter a descriptive ticket title (at least 6 characters).');
      return;
    }
    if (description.trim().length < 15) {
      setError('Please provide enough context in the description (at least 15 characters).');
      return;
    }
    if (!dueDate) {
      setError('Please select a target due date.');
      return;
    }

    const dueIso = new Date(`${dueDate}T17:00:00`).toISOString();

    if (editingTicket) {
      editTicket(editingTicket.id, {
        title,
        description,
        department,
        priority,
        dueAt: dueIso,
      });
      onClose();
    } else {
      const created = createTicket({
        title,
        description,
        department,
        priority,
        dueAt: dueIso,
        assignedAgentId: canAssignOnCreate && assignedAgentId ? assignedAgentId : null,
      });
      onClose();
      if (onCreated) onCreated(created);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040b16]/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-form-modal-title"
    >
      <div className="bg-white dark:bg-[#0e213d] border border-[#cbd9ea] dark:border-[#244068] rounded-lg shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#e4edf7] dark:border-[#183052] flex items-center justify-between">
          <div>
            <h2
              id="ticket-form-modal-title"
              className="text-base font-semibold text-[#0c2340] dark:text-slate-100"
            >
              {editingTicket ? `Edit Ticket ${editingTicket.id}` : 'Create Internal Ticket'}
            </h2>
            <p className="text-xs text-[#526d8e] dark:text-[#93b4d8] mt-0.5">
              {editingTicket
                ? 'Update ticket metadata. Changes are logged in the audit trail.'
                : 'Submitted tickets appear immediately under My Tickets and the department queue.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded text-[#6f89a8] hover:text-[#0c2340] dark:hover:text-slate-200 hover:bg-[#eff5fc] dark:hover:bg-[#132b4f]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="ticket-title"
              className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
            >
              Ticket Title *
            </label>
            <input
              id="ticket-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Unable to export OCR batch manifest for Denver Facility"
              className="w-full h-9 px-3 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="ticket-dept"
                className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
              >
                Department *
              </label>
              <select
                id="ticket-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value as DepartmentName)}
                className="w-full h-9 px-2.5 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
              >
                {ALL_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ticket-priority"
                className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
              >
                Priority *
              </label>
              <select
                id="ticket-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full h-9 px-2.5 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ticket-due"
                className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
              >
                Target Due Date *
              </label>
              <input
                id="ticket-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 px-2.5 text-sm font-mono rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
                required
              />
            </div>
          </div>

          {!editingTicket && canAssignOnCreate && (
            <div>
              <label
                htmlFor="ticket-assignee"
                className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
              >
                Initial Assigned Agent (Optional)
              </label>
              <select
                id="ticket-assignee"
                value={assignedAgentId}
                onChange={(e) => setAssignedAgentId(e.target.value)}
                className="w-full h-9 px-2.5 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400"
              >
                <option value="">Leave in Unassigned Queue</option>
                {eligibleAgents.map((agent) => {
                  const activeCount = computeAgentActiveTicketCount(state.tickets, agent.id);
                  return (
                    <option key={agent.id} value={agent.id}>
                      {agent.name} ({agent.department} · {activeCount}/{agent.maxWorkload} ·{' '}
                      {agent.availability})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="ticket-desc"
              className="block text-xs font-semibold text-[#314a68] dark:text-slate-300 mb-1.5"
            >
              Description & Context *
            </label>
            <textarea
              id="ticket-desc"
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include impacted workflow, affected users, error codes, or steps to reproduce..."
              className="w-full p-3 text-sm rounded-md bg-[#f8fbff] dark:bg-[#06101f] border border-[#c5d6e9] dark:border-[#244068] text-[#0c2340] dark:text-slate-100 focus:outline-none focus:border-[#0369a1] dark:focus:border-sky-400 resize-y"
              required
            />
          </div>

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
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0369a1] hover:bg-[#075985] dark:bg-[#0284c7] dark:hover:bg-[#0ea5e9] rounded-md transition-colors"
            >
              {editingTicket ? 'Save Changes' : 'Submit Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
