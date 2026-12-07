import React from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileClock,
  Inbox,
  LayoutDashboard,
  RotateCcw,
  Settings,
  Ticket as TicketIcon,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import { NavSectionId } from '../../types/ticketing';
import {
  canRoleAccessNav,
  getActiveRejections,
  isTicketActive,
  TEAM_LEAD_REJECTION_FLAG_THRESHOLD,
} from '../../utils/ticketingHelpers';

interface NavItemConfig {
  id: NavSectionId;
  label: string;
  group: 'Workspace' | 'Operations' | 'Organization';
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'Workspace', icon: LayoutDashboard },
  { id: 'all-tickets', label: 'All Tickets', group: 'Workspace', icon: TicketIcon },
  { id: 'my-tickets', label: 'My Tickets', group: 'Workspace', icon: ClipboardList },
  { id: 'assigned-tickets', label: 'Assigned Tickets', group: 'Workspace', icon: UserCheck },
  { id: 'unassigned-queue', label: 'Unassigned Queue', group: 'Operations', icon: Inbox },
  { id: 'team-workload', label: 'Team Workload', group: 'Operations', icon: Activity },
  { id: 'escalations', label: 'Escalations', group: 'Operations', icon: AlertTriangle },
  { id: 'rejection-tracking', label: 'Rejection Tracking', group: 'Operations', icon: RotateCcw },
  { id: 'employees', label: 'Employees', group: 'Organization', icon: Users },
  { id: 'departments-teams', label: 'Departments & Teams', group: 'Organization', icon: Building2 },
  { id: 'reports-analytics', label: 'Reports & Analytics', group: 'Organization', icon: BarChart3 },
  { id: 'audit-logs', label: 'Audit Logs', group: 'Organization', icon: FileClock },
  { id: 'settings', label: 'Settings', group: 'Organization', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { state, activeNav, currentUser, navigateTo } = useTicketing();

  const visibleItems = NAV_ITEMS.filter((item) => canRoleAccessNav(state.demoRole, item.id));

  const getCount = (id: NavSectionId): number | null => {
    switch (id) {
      case 'my-tickets':
        return state.tickets.filter(
          (t) => t.reporterId === currentUser.id && isTicketActive(t.status)
        ).length;
      case 'assigned-tickets':
        return state.tickets.filter(
          (t) => t.assignedAgentId === currentUser.id && isTicketActive(t.status)
        ).length;
      case 'unassigned-queue':
        return state.tickets.filter(
          (t) => t.assignedAgentId === null && t.status === 'Open'
        ).length;
      case 'escalations':
        return state.tickets.filter(
          (t) => t.escalationLevel !== 'None' && isTicketActive(t.status)
        ).length;
      case 'rejection-tracking':
        return state.tickets.filter(
          (t) => getActiveRejections(t.rejections).length >= TEAM_LEAD_REJECTION_FLAG_THRESHOLD
        ).length;
      default:
        return null;
    }
  };

  const groups: Array<'Workspace' | 'Operations' | 'Organization'> = [
    'Workspace',
    'Operations',
    'Organization',
  ];

  const handleSelect = (id: NavSectionId) => {
    navigateTo(id);
    onCloseMobile();
  };

  const sidebarContent = (isMobile: boolean) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
              M
            </div>
            {!isCollapsed && (
              <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
                Meridian Desk
              </span>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Sections */}
        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {groups.map((group) => {
            const groupItems = visibleItems.filter((i) => i.group === group);
            if (groupItems.length === 0) return null;

            return (
              <div key={group}>
                {!isCollapsed && (
                  <p className="px-2.5 mb-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
                    {group}
                  </p>
                )}
                <ul className="space-y-0.5">
                  {groupItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.id;
                    const count = getCount(item.id);
                    const isAlertCount =
                      (item.id === 'escalations' || item.id === 'rejection-tracking') &&
                      count !== null &&
                      count > 0;

                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(item.id)}
                          title={isCollapsed ? item.label : undefined}
                          className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                          } ${isCollapsed ? 'justify-center px-2' : ''}`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? 'text-blue-600 dark:text-blue-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            />
                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                          </span>

                          {!isCollapsed && count !== null && count > 0 && (
                            <span
                              className={`font-mono tabular-nums text-xs shrink-0 ${
                                isAlertCount
                                  ? 'text-red-600 dark:text-red-400 font-semibold'
                                  : isActive
                                    ? 'text-blue-700 dark:text-blue-300'
                                    : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Single-Account Footer Summary */}
        {!isCollapsed && (
          <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
            <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
              {currentUser.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {currentUser.department} · {currentUser.isAgent ? 'Agent enabled' : 'Standard access'}
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
