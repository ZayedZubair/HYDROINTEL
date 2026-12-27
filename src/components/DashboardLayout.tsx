import React, { useState } from 'react';
import {
  LayoutDashboard,
  BrainCircuit,
  MapPin,
  BarChart3,
  MessageSquareText,
  FileText,
  Settings,
  Menu,
  X,
  Moon,
  Sun,
  Home,
  LogOut,
  LogIn,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { AppRoute, UserProfile } from '../types';

interface DashboardLayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  user: UserProfile | null;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_GROUPS: {
  label: string;
  items: {
    route: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}[] = [
  {
    label: 'Workspace',
    items: [{ route: 'overview', label: 'Overview', icon: LayoutDashboard }],
  },
  {
    label: 'Intelligence',
    items: [
      { route: 'predict', label: 'Flood Prediction', icon: BrainCircuit },
      { route: 'weather', label: 'Weather Forecast', icon: CloudRain },
      { route: 'map', label: 'Risk Map', icon: MapPin },
      { route: 'history', label: 'Historical Analysis', icon: BarChart3 },
      { route: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
    ],
  },
  {
    label: 'Preparedness',
    items: [
      { route: 'preparedness', label: 'Preparedness Center', icon: ShieldCheck },
      { route: 'reports', label: 'Reports', icon: FileText },
    ],
  },
  {
    label: 'System',
    items: [{ route: 'settings', label: 'Settings', icon: Settings }],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  overview: 'Overview',
  predict: 'Flood Risk Prediction',
  weather: 'Live Weather & 7-Day Forecast',
  preparedness: 'Emergency Preparedness Center',
  map: 'Interactive Risk Map',
  history: 'Historical Data Analysis',
  assistant: 'Environmental AI Assistant',
  reports: 'PDF Reports',
  settings: 'Settings & Documentation',
};

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  activeRoute,
  onNavigate,
  theme,
  onToggleTheme,
  user,
  onLogout,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] dark:bg-[#07101D] text-[#0F172A] dark:text-[#F1F5F9] transition-colors duration-200">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed / Collapsible Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen shrink-0 flex flex-col bg-white dark:bg-[#0B1525] border-r border-slate-200/90 dark:border-white/10 transition-[width,transform] duration-200 ${
          collapsed ? 'lg:w-[74px]' : 'lg:w-[260px]'
        } w-[264px] ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand row */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200/90 dark:border-white/10">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="text-slate-900 dark:text-white overflow-hidden cursor-pointer"
            title="Return to HYDROINTEL Homepage"
          >
            <BrandLogo size={28} showWordmark={!collapsed} />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Dashboard navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNavClick(item.route)}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0284C7]/12 dark:bg-[#28A7E8]/15 text-[#0284C7] dark:text-[#28A7E8]'
                        : 'text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                  >
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom controls */}
        <div className="p-3 border-t border-slate-200 dark:border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
            title="Public Homepage"
          >
            <Home className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Public Homepage</span>}
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={`hidden lg:flex w-full items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            {!collapsed && <span>Collapse sidebar</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top SaaS Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-white/90 dark:bg-[#0B1525]/90 backdrop-blur-md border-b border-slate-200/90 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-xs font-semibold tracking-wider text-slate-400 dark:text-slate-500">
                HYDROINTEL
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600">/</span>
              <h1 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white truncate">
                {ROUTE_TITLES[activeRoute] || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#111D30] border border-slate-200/80 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-[#28A7E8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="truncate max-w-[140px]">{user.fullName}</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Log out"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-xs text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
                  Guest Mode
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Login</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Compact Persistent Dashboard Footer */}
        <footer className="border-t border-slate-200/80 dark:border-white/10 px-4 sm:px-6 lg:px-8 py-4 mt-auto">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>© {new Date().getFullYear()} HYDROINTEL · Environmental Intelligence Platform</span>
            <span>
              Created &amp; Developed by{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200 tracking-wide">
                ZAYED ZUBAIR
              </span>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
};
