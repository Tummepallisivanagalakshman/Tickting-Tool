import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  Menu,
  Moon,
  Plus,
  Search,
  Shield,
  Sun,
  UserCircle2,
  X,
} from 'lucide-react';
import { useTicketing } from '../../context/TicketingContext';
import { AvailabilityStatus } from '../../types/ticketing';
import {
  DEMO_ROLE_OPTIONS,
  formatRelativeTime,
  getEmployeeInitials,
  getRoleLabel,
} from '../../utils/ticketingHelpers';
import { AvailabilityIndicator, PriorityIndicator } from '../common/StatusDisplay';

interface TopBarProps {
  onOpenMobileMenu: () => void;
  onOpenCreateTicket: () => void;
}

const AVAILABILITIES: AvailabilityStatus[] = ['Available', 'Busy', 'On Break', 'On Leave'];

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu, onOpenCreateTicket }) => {
  const {
    state,
    currentUser,
    setDemoRole,
    toggleTheme,
    openTicketDetail,
    navigateTo,
    markNotificationRead,
    markAllNotificationsRead,
    updateEmployeeAvailability,
  } = useTicketing();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
        setRoleMenuOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const currentRoleOption =
    DEMO_ROLE_OPTIONS.find((r) => r.key === state.demoRole) ?? DEMO_ROLE_OPTIONS[1];

  const empMap = new Map(state.employees.map((e) => [e.id, e]));

  const searchMatches = searchQuery.trim()
    ? state.tickets
        .filter((t) => {
          const q = searchQuery.toLowerCase();
          const reporterName = empMap.get(t.reporterId)?.name.toLowerCase() ?? '';
          const agentName = t.assignedAgentId
            ? (empMap.get(t.assignedAgentId)?.name.toLowerCase() ?? '')
            : '';
          return (
            t.id.toLowerCase().includes(q) ||
            t.title.toLowerCase().includes(q) ||
            t.department.toLowerCase().includes(q) ||
            reporterName.includes(q) ||
            agentName.includes(q)
          );
        })
        .slice(0, 6)
    : [];

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  return (
    <header
      ref={containerRef}
      className="sticky top-0 z-30 h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4"
    >
      {/* Left: Mobile trigger + Global Ticket Search */}
      <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search tickets by ID, title, department, or person..."
            aria-label="Search tickets"
            className="w-full h-9 pl-9 pr-8 text-sm rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {searchOpen && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg overflow-hidden z-50">
              {searchMatches.length === 0 ? (
                <div className="p-4 text-sm text-slate-500 dark:text-slate-400">
                  No tickets matching "{searchQuery}".
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                  {searchMatches.map((ticket) => (
                    <li key={ticket.id}>
                      <button
                        type="button"
                        onClick={() => {
                          openTicketDetail(ticket.id);
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                            {ticket.id}
                          </span>
                          <PriorityIndicator priority={ticket.priority} />
                        </div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate mt-0.5">
                          {ticket.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {ticket.department} · {ticket.status}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Demo Role Switcher, Create Ticket CTA, Theme, Notifications, Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Demo Role Switcher (Clearly marked as Demo-Only) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setRoleMenuOpen((o) => !o);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            className="h-9 px-3 rounded-md border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/40 text-xs font-medium text-blue-800 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-950/70 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="hidden md:inline text-blue-600 dark:text-blue-400 font-normal">
              Demo Role:
            </span>
            <span className="font-semibold">{currentRoleOption.shortLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          </button>

          {roleMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50 overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Demo Role Switcher (Prototype Only)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  Switch perspectives without signing out. Agents share one unified employee account.
                </p>
              </div>
              <ul className="py-1 max-h-96 overflow-y-auto">
                {DEMO_ROLE_OPTIONS.map((option) => {
                  const selected = option.key === state.demoRole;
                  const emp = empMap.get(option.employeeId);
                  return (
                    <li key={option.key}>
                      <button
                        type="button"
                        onClick={() => {
                          setDemoRole(option.key);
                          setRoleMenuOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                          selected
                            ? 'bg-blue-50/80 dark:bg-blue-950/50'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              selected
                                ? 'text-blue-700 dark:text-blue-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {option.label}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {emp?.name} · {emp?.department}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {option.description}
                          </p>
                        </div>
                        {selected && (
                          <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Primary Action: New Ticket */}
        <button
          type="button"
          onClick={onOpenCreateTicket}
          className="h-9 px-3.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">New Ticket</span>
        </button>

        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${state.theme === 'light' ? 'dark' : 'light'} theme`}
          title={`Switch to ${state.theme === 'light' ? 'dark' : 'light'} theme`}
          className="h-9 w-9 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors shrink-0"
        >
          {state.theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((o) => !o);
              setRoleMenuOpen(false);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            className="relative h-9 w-9 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors shrink-0"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white font-mono tabular-nums text-[10px] font-semibold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
                {state.notifications.length === 0 ? (
                  <li className="p-4 text-sm text-slate-500 dark:text-slate-400 text-center">
                    No notifications yet.
                  </li>
                ) : (
                  state.notifications.slice(0, 10).map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationRead(item.id);
                          if (item.ticketId) {
                            openTicketDetail(item.ticketId);
                          }
                          setNotifOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors ${
                          !item.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-xs font-semibold leading-snug ${
                              item.severity === 'critical'
                                ? 'text-red-700 dark:text-red-400'
                                : item.severity === 'warning'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                          {item.message}
                        </p>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((o) => !o);
              setRoleMenuOpen(false);
              setNotifOpen(false);
            }}
            aria-label="Open user profile menu"
            className="h-9 pl-1.5 pr-2.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors shrink-0"
          >
            <span className="w-6 h-6 rounded bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {getEmployeeInitials(currentUser.name)}
            </span>
            <span className="hidden xl:inline text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
              {currentUser.name}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center shrink-0">
                    {getEmployeeInitials(currentUser.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {currentUser.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {currentUser.title}
                    </p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <div className="flex justify-between">
                    <span>Account ID</span>
                    <span className="font-mono text-slate-900 dark:text-slate-200">
                      {currentUser.employeeCode}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Profile Access</span>
                    <span className="font-medium text-slate-900 dark:text-slate-200">
                      {getRoleLabel(currentUser.role, currentUser.isAgent)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Department</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {currentUser.department}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3 border-b border-slate-200 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Set Availability
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {AVAILABILITIES.map((av) => {
                    const active = currentUser.availability === av;
                    return (
                      <button
                        key={av}
                        type="button"
                        onClick={() => updateEmployeeAvailability(currentUser.id, av)}
                        className={`px-2 py-1.5 rounded text-left border transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <AvailabilityIndicator availability={av} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('my-tickets');
                    setProfileOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded flex items-center gap-2"
                >
                  <UserCircle2 className="w-4 h-4 text-slate-400" />
                  View My Submitted Tickets
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                >
                  Prototype Settings & Reset Data
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
