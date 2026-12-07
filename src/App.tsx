/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ToastContainer } from './components/common/StatusDisplay';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { TicketFormModal } from './components/modals/TicketFormModal';
import {
  WorkflowActionModals,
  WorkflowModalType,
} from './components/modals/WorkflowActionModals';
import {
  AuditLogsView,
  ReportsAnalyticsView,
  SettingsView,
} from './components/views/AdminViews';
import { DashboardView } from './components/views/DashboardView';
import {
  DepartmentsTeamsView,
  EmployeesView,
} from './components/views/DirectoryViews';
import { EscalationsView } from './components/views/EscalationsView';
import { RejectionTrackingView } from './components/views/RejectionTrackingView';
import { TeamWorkloadView } from './components/views/TeamWorkloadView';
import { TicketDetailView } from './components/views/TicketDetailView';
import { TicketListView } from './components/views/TicketListView';
import { TicketingProvider, useTicketing } from './context/TicketingContext';
import { Ticket } from './types/ticketing';

const MeridianDeskShell: React.FC = () => {
  const {
    state,
    activeNav,
    selectedTicketId,
    toasts,
    dismissToast,
    openTicketDetail,
  } = useTicketing();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [ticketFormOpen, setTicketFormOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);
  const [workflowModal, setWorkflowModal] = useState<{
    type: WorkflowModalType;
    ticket: Ticket | null;
  }>({ type: null, ticket: null });

  const selectedTicket = selectedTicketId
    ? (state.tickets.find((t) => t.id === selectedTicketId) ?? null)
    : null;

  const handleOpenCreateTicket = () => {
    setEditingTicket(null);
    setTicketFormOpen(true);
  };

  const handleOpenEditTicket = (ticket: Ticket) => {
    setEditingTicket(ticket);
    setTicketFormOpen(true);
  };

  const handleOpenWorkflowModal = (type: WorkflowModalType, ticket: Ticket) => {
    setWorkflowModal({ type, ticket });
  };

  const renderMainContent = () => {
    if (selectedTicket) {
      return (
        <TicketDetailView
          ticket={selectedTicket}
          onEditTicket={handleOpenEditTicket}
          onOpenWorkflowModal={handleOpenWorkflowModal}
        />
      );
    }

    switch (activeNav) {
      case 'dashboard':
        return <DashboardView onOpenCreateTicket={handleOpenCreateTicket} />;
      case 'all-tickets':
        return (
          <TicketListView
            mode="all"
            onOpenCreateTicket={handleOpenCreateTicket}
            onQuickReassign={(t) => handleOpenWorkflowModal('reassign', t)}
            onQuickResolve={(t) => handleOpenWorkflowModal('resolve', t)}
          />
        );
      case 'my-tickets':
        return (
          <TicketListView
            mode="my"
            onOpenCreateTicket={handleOpenCreateTicket}
            onQuickReassign={(t) => handleOpenWorkflowModal('reassign', t)}
            onQuickResolve={(t) => handleOpenWorkflowModal('resolve', t)}
          />
        );
      case 'assigned-tickets':
        return (
          <TicketListView
            mode="assigned"
            onOpenCreateTicket={handleOpenCreateTicket}
            onQuickReassign={(t) => handleOpenWorkflowModal('reassign', t)}
            onQuickResolve={(t) => handleOpenWorkflowModal('resolve', t)}
          />
        );
      case 'unassigned-queue':
        return (
          <TicketListView
            mode="unassigned"
            onOpenCreateTicket={handleOpenCreateTicket}
            onQuickReassign={(t) => handleOpenWorkflowModal('reassign', t)}
            onQuickResolve={(t) => handleOpenWorkflowModal('resolve', t)}
          />
        );
      case 'team-workload':
        return <TeamWorkloadView />;
      case 'escalations':
        return (
          <EscalationsView
            onReassignTicket={(t) => handleOpenWorkflowModal('reassign', t)}
            onEscalateTicket={(t) => handleOpenWorkflowModal('escalate', t)}
          />
        );
      case 'rejection-tracking':
        return <RejectionTrackingView />;
      case 'employees':
        return <EmployeesView />;
      case 'departments-teams':
        return <DepartmentsTeamsView />;
      case 'reports-analytics':
        return <ReportsAnalyticsView />;
      case 'audit-logs':
        return <AuditLogsView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#e9f0f8] dark:bg-[#06101f] text-[#0c2340] dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCreateTicket={handleOpenCreateTicket}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {renderMainContent()}
        </main>
      </div>

      {/* Create / Edit Ticket Modal */}
      <TicketFormModal
        open={ticketFormOpen}
        editingTicket={editingTicket}
        onClose={() => {
          setTicketFormOpen(false);
          setEditingTicket(null);
        }}
        onCreated={(created) => {
          openTicketDetail(created.id);
        }}
      />

      {/* Workflow Modals (Reject, Escalate, Cancel, Resolve, Reassign, Attachment) */}
      <WorkflowActionModals
        modalType={workflowModal.type}
        ticket={workflowModal.ticket}
        onClose={() => setWorkflowModal({ type: null, ticket: null })}
      />

      {/* Live Toast Feedback */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default function App() {
  return (
    <TicketingProvider>
      <MeridianDeskShell />
    </TicketingProvider>
  );
}
