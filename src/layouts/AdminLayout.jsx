import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart2,
  Bell,
  BookOpen,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  Database,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderTree,
  Globe,
  HardDrive,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PlaySquare,
  PlusCircle,
  Receipt,
  RefreshCcw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  TrendingUp,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import ThemeToggle from '../components/common/ThemeToggle';
import LanguageSelector from '../components/common/LanguageSelector';
import { Trash2 } from 'lucide-react';
import NotificationBell from '../components/notifications/NotificationBell';
import Breadcrumbs from '../components/navigation/Breadcrumbs';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import adminService from '../services/adminService';
import { getInitials, normalizeArrayResponse } from '../utils/formatters';

const ADMIN_SECTIONS = [
  {
    id: 'dashboard',
    title: 'DASHBOARD',
    permission: 'dashboard.view',
    items: [
      { label: 'Overview', to: '/professional/dashboard', icon: LayoutDashboard },
      { label: 'Analytics', to: '/professional/analytics', icon: BarChart2, permission: 'analytics.view' },
      { label: 'System Activity', to: '/professional/activity', icon: Activity, permission: 'activity.view' },
    ],
  },
  {
    id: 'website',
    title: 'WEBSITE MANAGEMENT',
    permission: 'cms.manage',
    items: [
      { label: 'Manage Home Page', to: '/professional/cms/home', icon: LayoutTemplate },
      { label: 'Manage About Page', to: '/professional/cms/about', icon: FileText },
      { label: 'Manage Contact Page', to: '/professional/cms/contact', icon: Mail },
      { label: 'Manage FAQ Page', to: '/professional/cms/faq', icon: HelpCircle },
      { label: 'Manage Privacy Policy', to: '/professional/cms/privacy', icon: Shield },
      { label: 'Manage Terms & Conditions', to: '/professional/cms/terms', icon: FileCheck2 },
      { label: 'Manage Navigation Menu', to: '/professional/cms/navigation', icon: Layers },
      { label: 'Manage Footer', to: '/professional/cms/footer', icon: LayoutTemplate },
      { label: 'Manage Hero Sections', to: '/professional/cms/heroes', icon: Sparkles },
      { label: 'Manage Banners', to: '/professional/cms/banners', icon: Megaphone },
      { label: 'Manage Testimonials', to: '/professional/cms/testimonials', icon: Star },
      { label: 'Manage Instructors', to: '/professional/cms/instructors', icon: UserCheck },
      { label: 'Manage SEO Metadata', to: '/professional/cms/seo', icon: Globe },
      { label: 'Manage Website Images', to: '/professional/cms/images', icon: ImageIcon },
    ],
  },
  {
    id: 'courses',
    title: 'COURSE MANAGEMENT',
    permission: 'courses.manage',
    items: [
      { label: 'All Courses', to: '/professional/courses', icon: BookOpen },
      { label: 'Add Course', to: '/professional/courses/new', icon: PlusCircle },
      { label: 'Categories', to: '/professional/categories', icon: FolderTree, permission: 'categories.manage' },
      { label: 'Instructors', to: '/professional/instructors', icon: UserCheck, permission: 'instructors.manage' },
      { label: 'Manage Lessons', to: '/professional/lessons', icon: PlaySquare, permission: 'lessons.manage' },
      { label: 'Course Reviews', to: '/professional/reviews', icon: Star },
    ],
  },
  {
    id: 'students',
    title: 'STUDENT MANAGEMENT',
    permission: 'students.manage',
    items: [
      { label: 'All Students', to: '/professional/students', icon: Users },
      { label: 'Add Student', to: '/professional/students/new', icon: UserPlus },
      { label: 'Student Enrollment History', to: '/professional/students/enrollments', icon: FileSpreadsheet },
      { label: 'Student Progress', to: '/professional/students/progress', icon: TrendingUp },
      { label: 'Student Payments', to: '/professional/students/payments', icon: CreditCard },
      { label: 'Student Certificates', to: '/professional/students/certificates', icon: Award },
      { label: 'Suspended Students', to: '/professional/students/suspended', icon: UserX },
    ],
  },
  {
    id: 'admins',
    title: 'ADMIN MANAGEMENT',
    superAdminOnly: true,
    items: [
      { label: 'All Administrators', to: '/professional/admins', icon: Shield },
      { label: 'Create Administrator', to: '/professional/admins/new', icon: UserPlus },
      { label: 'Roles', to: '/professional/roles', icon: KeyRound },
      { label: 'Permissions', to: '/professional/permissions', icon: Lock },
      { label: 'Admin Activity Logs', to: '/professional/admin-logs', icon: Activity },
    ],
  },
  {
    id: 'enrollments',
    title: 'ENROLLMENT MANAGEMENT',
    permission: 'enrollments.manage',
    items: [
      { label: 'All Enrollments', to: '/professional/enrollments', icon: FileSpreadsheet },
      { label: 'Pending Requests', to: '/professional/enrollments/pending', icon: Clock },
      { label: 'Approved Enrollments', to: '/professional/enrollments/approved', icon: CheckCircle },
      { label: 'Rejected Enrollments', to: '/professional/enrollments/rejected', icon: XCircle },
    ],
  },
  {
    id: 'finance',
    title: 'FINANCIAL MANAGEMENT',
    permission: 'payments.manage',
    items: [
      { label: 'All Payments', to: '/professional/payments', icon: CreditCard },
      { label: 'Pending Payments', to: '/professional/payments/pending', icon: Clock },
      { label: 'Completed Payments', to: '/professional/payments/completed', icon: CheckCircle },
      { label: 'Failed Payments', to: '/professional/payments/failed', icon: ShieldAlert },
      { label: 'Refund Records', to: '/professional/refunds', icon: RefreshCcw },
      { label: 'Revenue Reports', to: '/professional/revenue-reports', icon: Receipt },
    ],
  },
  {
    id: 'communication',
    title: 'COMMUNICATION',
    permission: 'communication.manage',
    items: [
      { label: 'Notifications', to: '/professional/notifications', icon: Bell },
      { label: 'Announcements', to: '/professional/announcements', icon: Megaphone },
      { label: 'Messages', to: '/professional/messages', icon: MessageSquare },
      { label: 'Support Tickets', to: '/professional/support-tickets', icon: HelpCircle },
      { label: 'Newsletter Subscribers', to: '/professional/newsletter', icon: Mail },
    ],
  },
  {
    id: 'system',
    title: 'SYSTEM MANAGEMENT',
    items: [
      { label: 'General Settings', to: '/professional/settings/general', icon: Settings, permission: 'settings.manage' },
      { label: 'Website Settings', to: '/professional/settings/website', icon: Globe, permission: 'settings.manage' },
      { label: 'Security Settings', to: '/professional/settings/security', icon: Lock, permission: 'settings.manage' },
      { label: 'Account Settings', to: '/professional/settings/account', icon: UserCog },
      { label: 'Backup & Recovery', to: '/professional/backups', icon: HardDrive, permission: 'backups.manage' },
      { label: 'Recycle Bin (7d)', to: '/professional/recycle-bin', icon: Trash2 },
      { label: 'System Logs', to: '/professional/system-logs', icon: Database, permission: 'settings.manage' },
    ],
  },
  {
    id: 'reports',
    title: 'REPORTS',
    permission: 'reports.view',
    items: [
      { label: 'Student Reports', to: '/professional/reports/students', icon: Users },
      { label: 'Course Reports', to: '/professional/reports/courses', icon: BookOpen },
      { label: 'Enrollment Reports', to: '/professional/reports/enrollments', icon: FileSpreadsheet },
      { label: 'Financial Reports', to: '/professional/reports/financial', icon: Receipt },
      { label: 'Learning Progress Reports', to: '/professional/reports/progress', icon: TrendingUp },
    ],
  },
];

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    dashboard: true,
    website: false,
    courses: true,
    students: true,
    admins: false,
    enrollments: false,
    finance: false,
    communication: false,
    system: false,
    reports: false,
  });
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const debouncedQuery = useDebounce(searchQuery, 350);

  const { user, isSuperAdmin, hasPermission, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const profileRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    const closeMenus = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileMenuOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchResults([]);
    };
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, []);

  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setSearchResults([]);
      return;
    }
    let active = true;
    setSearching(true);
    adminService
      .globalSearch(debouncedQuery)
      .then((res) => {
        if (active) setSearchResults(normalizeArrayResponse(res, ['results', 'items', 'data']));
      })
      .catch(() => {
        if (active) setSearchResults([]);
      })
      .finally(() => {
        if (active) setSearching(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery]);

  // Build dynamic breadcrumbs from current path
  const pathSegments = location.pathname
    .replace(/^\/professional\/?/, '')
    .split('/')
    .filter(Boolean);
  const breadcrumbItems = pathSegments.map((seg, i) => ({
    label: seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    to: `/professional/${pathSegments.slice(0, i + 1).join('/')}`,
  }));

  const handleLogout = async () => {
    await logout();
    navigate('/professional/login');
  };

  const toggleGroup = (id) => setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#111827] text-[#1E293B] dark:text-slate-100">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Admin Sidebar (Responds cleanly to individual Light & Dark mode preference) */}
      <aside
        className={`fixed lg:sticky lg:top-0 inset-y-0 left-0 z-50 h-screen bg-white dark:bg-[#111827] text-[#1E293B] dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-72'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          {!collapsed ? (
            <Link to="/professional/dashboard">
              <BrandLogo size="sm" showTagline />
            </Link>
          ) : (
            <Link to="/professional/dashboard" className="mx-auto">
              <div className="w-9 h-9 rounded-xl bg-[#DC2626] text-white font-extrabold flex items-center justify-center">
                A
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
          {ADMIN_SECTIONS.map((section) => {
            if (section.superAdminOnly && !isSuperAdmin) return null;
            if (section.permission && !hasPermission(section.permission)) return null;

            const visibleItems = section.items.filter(
              (item) => !item.permission || hasPermission(item.permission)
            );
            if (visibleItems.length === 0) return null;

            const isOpen = openGroups[section.id];

            return (
              <div key={section.id}>
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(section.id)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase text-slate-400 hover:text-[#FACC15] transition-colors"
                  >
                    <span>{section.title}</span>
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                {(collapsed || isOpen) && (
                  <div className="mt-1 space-y-0.5">
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end
                          onClick={() => setMobileOpen(false)}
                          title={collapsed ? item.label : undefined}
                          className={({ isActive }) =>
                            `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                              isActive
                                ? 'bg-[#DC2626] text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#DC2626] dark:hover:text-white'
                            } ${collapsed ? 'justify-center' : ''}`
                          }
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#DC2626] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Admin Header */}
        <header className="h-16 sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:inline-flex p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#F97316] transition-colors"
              aria-label="Toggle sidebar collapse"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            {/* Admin Global Search */}
            <div ref={searchRef} className="relative flex-1 max-w-md hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search students, courses, enrollments..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs text-[#1E293B] dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#DC2626]"
              />
              {(searching || searchResults.length > 0) && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl z-50 max-h-72 overflow-y-auto">
                  {searching ? (
                    <p className="p-4 text-xs text-slate-500">Searching...</p>
                  ) : (
                    searchResults.map((res, idx) => (
                      <button
                        key={res.id || idx}
                        type="button"
                        onClick={() => {
                          setSearchResults([]);
                          setSearchQuery('');
                          if (res.url) navigate(res.url);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                      >
                        <p className="text-xs font-semibold text-[#1E293B] dark:text-white">
                          {res.title || res.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{res.type || 'Record'}</p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              target="_blank"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#F97316] transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-[#F97316]" />
              View Site
            </Link>
            <LanguageSelector compact />
            <ThemeToggle />
            <NotificationBell viewAllTo="/professional/notifications" />

            {/* Admin Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#DC2626] transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-[#DC2626] text-white text-xs font-bold flex items-center justify-center">
                  {getInitials(user?.full_name || user?.username)}
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-bold text-[#1E293B] dark:text-white leading-none">
                    {user?.full_name || user?.username || 'Administrator'}
                  </p>
                  <p className="text-[10px] font-medium text-[#F97316] uppercase mt-0.5">
                    {user?.role?.replace('_', ' ') || 'Admin'}
                  </p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl z-50 py-2">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-bold truncate">{user?.email}</p>
                    <p className="text-[11px] text-slate-500">Status: {user?.status || 'Active'}</p>
                  </div>
                  <Link
                    to="/professional/settings/account"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <UserCog className="w-4 h-4 text-[#F97316]" />
                    Account Settings
                  </Link>
                  <Link
                    to="/professional/settings/security"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Lock className="w-4 h-4 text-[#F97316]" />
                    Security Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Breadcrumbs */}
        <div className="px-4 sm:px-6 lg:px-8 py-3 border-b border-slate-200/70 dark:border-slate-800/70 bg-white/50 dark:bg-slate-900/40">
          <Breadcrumbs items={breadcrumbItems} homeTo="/professional/dashboard" />
        </div>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
