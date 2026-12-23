import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  FileEdit,
  FileSpreadsheet,
  Mail,
  Megaphone,
  MessageSquare,
  PlaySquare,
  Shield,
  UserCheck,
  Users,
  UserX,
  XCircle,
} from 'lucide-react';
import {
  CategoryBarChart,
  DistributionPieChart,
  MultiLineChart,
  TrendAreaChart,
} from '../../components/charts/AnalyticsCharts';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import adminService from '../../services/adminService';
import {
  extractApiError,
  formatCurrency,
  formatDateTime,
  normalizeArrayResponse,
  normalizeObjectResponse,
} from '../../utils/formatters';

export default function AdminOverviewPage() {
  const [summary, setSummary] = useState({});
  const [analytics, setAnalytics] = useState({});
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Admin Overview');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, anaRes, actRes] = await Promise.allSettled([
        adminService.getDashboardSummary(),
        adminService.getAnalytics(),
        adminService.getSystemActivities({ limit: 12 }),
      ]);

      if (sumRes.status === 'fulfilled') setSummary(normalizeObjectResponse(sumRes.value));
      if (anaRes.status === 'fulfilled') setAnalytics(normalizeObjectResponse(anaRes.value));
      if (actRes.status === 'fulfilled') {
        setActivities(normalizeArrayResponse(actRes.value, ['activities', 'items', 'data']));
      }

      if (sumRes.status === 'rejected' && anaRes.status === 'rejected') {
        setError('Unable to fetch dashboard overview from the PHP REST API.');
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingScreen message="Loading executive overview..." />;

  const summaryCards = [
    { title: 'Total Students', value: summary.total_students ?? 0, icon: Users, accent: 'slate' },
    { title: 'Active Students', value: summary.active_students ?? 0, icon: UserCheck, accent: 'emerald' },
    { title: 'Suspended Students', value: summary.suspended_students ?? 0, icon: UserX, accent: 'red' },
    { title: 'Total Administrators', value: summary.total_admins ?? 0, icon: Shield, accent: 'orange' },
    { title: 'Active Courses', value: summary.active_courses ?? 0, icon: BookOpen, accent: 'emerald' },
    { title: 'Draft Courses', value: summary.draft_courses ?? 0, icon: FileEdit, accent: 'slate' },
    { title: 'Pending Courses', value: summary.pending_courses ?? 0, icon: Clock, accent: 'yellow' },
    { title: 'Total Lessons', value: summary.total_lessons ?? 0, icon: PlaySquare, accent: 'orange' },
    { title: 'Total Enrollments', value: summary.total_enrollments ?? 0, icon: FileSpreadsheet, accent: 'slate' },
    { title: 'Pending Enrollments', value: summary.pending_enrollments ?? 0, icon: Clock, accent: 'yellow' },
    { title: 'Approved Enrollments', value: summary.approved_enrollments ?? 0, icon: CheckCircle2, accent: 'emerald' },
    { title: 'Rejected Enrollments', value: summary.rejected_enrollments ?? 0, icon: XCircle, accent: 'red' },
    { title: 'Total Revenue', value: formatCurrency(summary.total_revenue ?? 0), icon: DollarSign, accent: 'red' },
    { title: 'Pending Payments', value: summary.pending_payments ?? 0, icon: CreditCard, accent: 'yellow' },
    { title: 'Completed Payments', value: summary.completed_payments ?? 0, icon: CreditCard, accent: 'emerald' },
    { title: 'Total Certificates', value: summary.total_certificates ?? 0, icon: Award, accent: 'orange' },
  ];

  const recentAdminActivities = Array.isArray(analytics.recent_admin_activities)
    ? analytics.recent_admin_activities
    : activities.filter((a) => /admin/i.test(String(a.actor_role || a.user_role || ''))).slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            System Overview
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time metrics, enrollment intelligence, financial volume, and live system events.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/professional/analytics"
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#F97316]"
          >
            Full Analytics
          </Link>
          <Link
            to="/professional/courses/new"
            className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700"
          >
            + New Course
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      {/* All 16 Required Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card) => (
          <StatCard
            key={card.title}
            title={card.title}
            value={card.value}
            icon={card.icon}
            accent={card.accent}
          />
        ))}
      </section>

      {/* Communication Telemetry Overview */}
      {summary.communication && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#DC2626]" />
                Communication &amp; Delivery Overview
              </h2>
              <p className="text-xs text-slate-500">
                Real-time message delivery, inbox volume, unread queues, and announcement read receipts.
              </p>
            </div>
            <div className="flex gap-2">
              <Link to="/professional/messages" className="text-xs font-semibold text-[#DC2626] hover:underline">
                Open Messages →
              </Link>
              <Link to="/professional/announcements" className="text-xs font-semibold text-[#F97316] hover:underline">
                Announcements →
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <StatCard title="Total Messages" value={summary.communication.total_messages ?? 0} icon={MessageSquare} accent="slate" />
            <StatCard title="Admin Sent" value={summary.communication.sent_messages ?? 0} icon={Mail} accent="orange" />
            <StatCard title="Admin Received" value={summary.communication.received_messages ?? 0} icon={Mail} accent="emerald" />
            <StatCard title="Unread Queue" value={summary.communication.unread_messages ?? 0} icon={Mail} accent="red" />
            <StatCard title="Announcements" value={summary.communication.total_announcements ?? 0} icon={Megaphone} accent="yellow" />
            <StatCard title="Published" value={summary.communication.published_announcements ?? 0} icon={CheckCircle2} accent="emerald" />
            <StatCard
              title="Read Receipts"
              value={`${summary.communication.announcement_deliveries_read ?? 0}/${summary.communication.announcement_deliveries_total ?? 0}`}
              icon={Megaphone}
              accent="orange"
            />
          </div>
        </section>
      )}

      {/* Analytics Charts */}
      <section className="grid lg:grid-cols-2 gap-6">
        <TrendAreaChart
          title="Student Registration Growth"
          subtitle="Monthly newly registered students"
          data={analytics.student_growth || []}
          xKey="month"
          dataKey="count"
          color="#DC2626"
        />
        <CategoryBarChart
          title="Monthly Enrollment Statistics"
          subtitle="Approved vs pending & rejected enrollments"
          data={analytics.monthly_enrollments || []}
          xKey="month"
          bars={[
            { dataKey: 'approved', name: 'Approved', color: '#10B981' },
            { dataKey: 'pending', name: 'Pending', color: '#FACC15' },
            { dataKey: 'rejected', name: 'Rejected', color: '#DC2626' },
          ]}
        />
        <TrendAreaChart
          title="Revenue Statistics"
          subtitle="Completed tuition revenue over time"
          data={analytics.revenue_trend || []}
          xKey="month"
          dataKey="revenue"
          color="#F97316"
        />
        <DistributionPieChart
          title="Course Popularity"
          subtitle="Top courses by active enrollments"
          data={analytics.course_popularity || []}
          nameKey="course"
          valueKey="enrollments"
        />
      </section>

      <section className="grid lg:grid-cols-2 gap-6">
        <CategoryBarChart
          title="Course Completion Statistics"
          subtitle="Completion rates across top courses"
          data={analytics.course_completion || []}
          xKey="course"
          bars={[{ dataKey: 'completion_rate', name: 'Completion %', color: '#DC2626' }]}
        />
        <MultiLineChart
          title="Student Learning Activity"
          subtitle="Daily/weekly lesson completions & logins"
          data={analytics.student_activity || []}
          xKey="label"
          lines={[
            { dataKey: 'logins', name: 'Logins', color: '#1E293B' },
            { dataKey: 'lessons_completed', name: 'Lessons Completed', color: '#F97316' },
          ]}
        />
      </section>

      {/* System Activity Center & Recent Administrative Activities */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#DC2626]" />
              <h2 className="text-base font-bold">System Activity Center</h2>
            </div>
            <Link to="/professional/activity" className="text-xs font-semibold text-[#DC2626] hover:underline">
              View All Events →
            </Link>
          </div>

          {activities.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No system events recorded yet"
              description="Real events from backend audit logs will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Description</th>
                    <th className="py-2.5 pr-3">User</th>
                    <th className="py-2.5 pr-3">Action</th>
                    <th className="py-2.5 pr-3">Resource</th>
                    <th className="py-2.5 pr-3">Date &amp; Time</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activities.map((act, idx) => (
                    <tr key={act.id || idx}>
                      <td className="py-3 pr-3 font-medium">{act.description}</td>
                      <td className="py-3 pr-3 text-slate-500">{act.user_name || act.actor_name || 'System'}</td>
                      <td className="py-3 pr-3 font-semibold text-[#F97316]">{act.action_type}</td>
                      <td className="py-3 pr-3 text-slate-500">{act.resource || act.related_resource || '—'}</td>
                      <td className="py-3 pr-3 text-slate-400 whitespace-nowrap">
                        {formatDateTime(act.created_at)}
                      </td>
                      <td className="py-3">
                        <StatusBadge status={act.status || 'Completed'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="text-base font-bold">Recent Administrative Activities</h2>
          {recentAdminActivities.length === 0 ? (
            <EmptyState title="No recent admin actions" />
          ) : (
            <ul className="space-y-3">
              {recentAdminActivities.map((item, idx) => (
                <li
                  key={item.id || idx}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1"
                >
                  <p className="font-semibold text-[#1E293B] dark:text-white">{item.description}</p>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>{item.user_name || item.actor_name}</span>
                    <span>{formatDateTime(item.created_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
