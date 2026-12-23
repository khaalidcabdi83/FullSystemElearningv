import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookCheck,
  BookOpen,
  CreditCard,
  FileText,
  HelpCircle,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PlaySquare,
  ShieldCheck,
  User,
  UserCog,
  X,
} from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import ThemeToggle from '../components/common/ThemeToggle';
import LanguageSelector from '../components/common/LanguageSelector';
import NotificationBell from '../components/notifications/NotificationBell';
import { useAuth } from '../context/AuthContext';
import { getInitials, resolveMediaUrl } from '../utils/formatters';

const STUDENT_NAV = [
  { label: 'Overview', to: '/student/dashboard', icon: LayoutDashboard },
  { label: 'My Profile', to: '/student/profile', icon: User },
  { label: 'Personal Information', to: '/student/personal-info', icon: UserCog },
  { label: 'My Courses', to: '/student/courses', icon: BookOpen },
  { label: 'My Lessons', to: '/student/lessons', icon: PlaySquare },
  { label: 'Learning Progress', to: '/student/progress', icon: BarChart3 },
  { label: 'Completed Courses', to: '/student/completed-courses', icon: BookCheck },
  { label: 'Certificates', to: '/student/certificates', icon: Award },
  { label: 'My Payments', to: '/student/payments', icon: CreditCard },
  { label: 'Enrollment History', to: '/student/enrollments', icon: History },
  { label: 'Notifications', to: '/student/notifications', icon: Bell },
  { label: 'Messages', to: '/student/messages', icon: MessageSquare },
  { label: 'Support Tickets', to: '/student/support-tickets', icon: HelpCircle },
  { label: 'Security Settings', to: '/student/security', icon: ShieldCheck },
  { label: 'Change Password', to: '/student/change-password', icon: KeyRound },
];

export default function StudentLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const avatar = resolveMediaUrl(user?.avatar || user?.profile_picture);

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#111827] text-[#1E293B] dark:text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <Link to="/">
            <BrandLogo size="sm" showTagline />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          {avatar ? (
            <img src={avatar} alt={user?.full_name} className="w-10 h-10 rounded-xl object-cover" />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#DC2626] text-white font-bold text-sm flex items-center justify-center shrink-0">
              {getInitials(user?.full_name || user?.username)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1E293B] dark:text-white truncate">
              {user?.full_name || 'Student'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              ID: {user?.student_code || user?.id || '—'}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {STUDENT_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#DC2626] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#DC2626]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800">
            <Link
              to="/courses"
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#F97316] hover:bg-orange-50 dark:hover:bg-orange-950/30 transition-colors"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Browse Catalog</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </nav>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-bold text-[#1E293B] dark:text-white truncate">
              Student Learning Portal
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <LanguageSelector compact />
            <ThemeToggle />
            <NotificationBell viewAllTo="/student/notifications" />
            <Link
              to="/student/profile"
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#F97316] transition-colors"
            >
              <span>{user?.username || user?.full_name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
