import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Bell,
  BookCheck,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  ListChecks,
  Mail,
  Phone,
  PlayCircle,
  TrendingUp,
} from 'lucide-react';
import { CategoryBarChart, TrendAreaChart } from '../../components/charts/AnalyticsCharts';
import CourseCard from '../../components/common/CourseCard';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import userService from '../../services/userService';
import {
  extractApiError,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPercentage,
  getInitials,
  normalizeObjectResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function StudentOverviewPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Student Overview');

  const loadDashboard = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await userService.getStudentDashboard(user.id);
      setDashboard(normalizeObjectResponse(res));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load your student dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingScreen message="Loading your dashboard..." />;

  const profile = dashboard?.student || user || {};
  const stats = dashboard?.stats || {};
  const progressChart = Array.isArray(dashboard?.learning_progress_chart)
    ? dashboard.learning_progress_chart
    : [];
  const completionChart = Array.isArray(dashboard?.course_completion_chart)
    ? dashboard.course_completion_chart
    : [];
  const recentActivities = Array.isArray(dashboard?.recent_activity)
    ? dashboard.recent_activity
    : [];
  const recentCourses = Array.isArray(dashboard?.recent_courses)
    ? dashboard.recent_courses
    : [];
  const upcomingActivities = Array.isArray(dashboard?.upcoming_activities)
    ? dashboard.upcoming_activities
    : [];
  const recentNotifications = Array.isArray(dashboard?.recent_notifications)
    ? dashboard.recent_notifications
    : [];
  const recentAnnouncements = Array.isArray(dashboard?.recent_announcements)
    ? dashboard.recent_announcements
    : [];
  const recentPayments = Array.isArray(dashboard?.recent_payments)
    ? dashboard.recent_payments
    : [];
  const recommendedCourses = Array.isArray(dashboard?.recommended_courses)
    ? dashboard.recommended_courses
    : [];

  const avatar = resolveMediaUrl(profile.avatar || profile.profile_picture);

  return (
    <div className="space-y-8">
      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      {/* Student Profile Card */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          {avatar ? (
            <img
              src={avatar}
              alt={profile.full_name}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-[#DC2626]"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-[#DC2626] text-white text-2xl font-extrabold flex items-center justify-center shrink-0">
              {getInitials(profile.full_name || profile.username)}
            </div>
          )}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#1E293B] dark:text-white">
                {profile.full_name || 'Student'}
              </h2>
              <StatusBadge status={profile.status || 'Active'} />
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span>
                Username: <strong className="text-[#1E293B] dark:text-white">@{profile.username}</strong>
              </span>
              <span>
                Student ID:{' '}
                <strong className="text-[#DC2626]">{profile.student_code || profile.id}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-[#F97316]" />
                {profile.email}
              </span>
              {profile.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#F97316]" />
                  {profile.phone}
                </span>
              )}
              <span>Registered: {formatDate(profile.created_at || profile.registration_date)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/student/profile"
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#F97316] transition-colors"
          >
            Edit Profile
          </Link>
          <Link
            to="/student/courses"
            className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700 transition-colors"
          >
            Continue Learning
          </Link>
        </div>
      </section>

      {/* 8 Required Dashboard Statistics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Enrolled Courses"
          value={stats.total_enrolled_courses ?? 0}
          icon={BookOpen}
          accent="red"
        />
        <StatCard
          title="Active Courses"
          value={stats.active_courses ?? 0}
          icon={PlayCircle}
          accent="orange"
        />
        <StatCard
          title="Completed Courses"
          value={stats.completed_courses ?? 0}
          icon={BookCheck}
          accent="emerald"
        />
        <StatCard
          title="Pending Enrollments"
          value={stats.pending_enrollments ?? 0}
          icon={Clock}
          accent="yellow"
        />
        <StatCard
          title="Total Lessons Completed"
          value={stats.completed_lessons ?? 0}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Remaining Lessons"
          value={stats.remaining_lessons ?? 0}
          icon={ListChecks}
          accent="orange"
        />
        <StatCard
          title="Overall Learning Progress"
          value={formatPercentage(stats.overall_progress ?? 0)}
          icon={TrendingUp}
          accent="red"
        />
        <StatCard
          title="Certificates Earned"
          value={stats.certificates_earned ?? 0}
          icon={Award}
          accent="yellow"
        />
      </section>

      {/* Analytics Charts */}
      <section className="grid lg:grid-cols-2 gap-6">
        <TrendAreaChart
          title="Learning Progress Over Time"
          subtitle="Lessons completed and study momentum"
          data={progressChart}
          xKey="label"
          dataKey="value"
          color="#DC2626"
        />
        <CategoryBarChart
          title="Course Completion Breakdown"
          subtitle="Completion percentage across your enrolled courses"
          data={completionChart}
          xKey="course"
          bars={[{ dataKey: 'progress', name: 'Completion %', color: '#F97316' }]}
        />
      </section>

      {/* Recently Accessed Courses & Recent Activity */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">Recently Accessed Courses</h3>
            <Link to="/student/courses" className="text-xs font-semibold text-[#DC2626] hover:underline">
              View All →
            </Link>
          </div>
          {recentCourses.length === 0 ? (
            <EmptyState title="No recently accessed courses" description="Enroll in a course to start learning." />
          ) : (
            <div className="space-y-3">
              {recentCourses.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">{c.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Instructor: {c.instructor_name || 'Faculty'} • {c.completed_lessons || 0}/
                      {c.total_lessons || 0} lessons
                    </p>
                    <div className="mt-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-[#DC2626] h-full rounded-full"
                        style={{ width: formatPercentage(c.progress || 0) }}
                      />
                    </div>
                  </div>
                  <Link
                    to={`/student/courses/${c.id}`}
                    className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700 shrink-0 text-center"
                  >
                    Continue
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h3 className="text-base font-bold">Recent Learning Activity</h3>
          {recentActivities.length === 0 ? (
            <EmptyState title="No recent learning activity" />
          ) : (
            <ul className="space-y-3">
              {recentActivities.map((act, idx) => (
                <li
                  key={act.id || idx}
                  className="flex items-start gap-3 text-xs pb-3 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1E293B] dark:text-white">{act.description}</p>
                    <p className="text-slate-400 mt-0.5">{formatDateTime(act.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Upcoming Activities, Notifications, Recent Payments */}
      <section className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-sm">
            <CalendarClock className="w-4 h-4 text-[#F97316]" />
            Upcoming Activities
          </div>
          {upcomingActivities.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming scheduled activities.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {upcomingActivities.map((item, idx) => (
                <li key={item.id || idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-slate-500 mt-0.5">{formatDateTime(item.due_date || item.date)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-bold text-sm">
              <Bell className="w-4 h-4 text-[#DC2626]" />
              Notifications &amp; Announcements
            </span>
            <Link to="/student/notifications" className="text-xs font-semibold text-[#DC2626] hover:underline">
              All
            </Link>
          </div>
          {recentNotifications.length === 0 && recentAnnouncements.length === 0 ? (
            <p className="text-xs text-slate-500">No recent notifications or announcements.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {recentAnnouncements.slice(0, 2).map((a) => (
                <li key={`ann-${a.id}`} className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60">
                  <Link to={`/student/notifications?announcement=${a.id}`} className="block">
                    <p className="font-bold text-[#F97316]">Announcement: {a.title}</p>
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">{a.body || a.content}</p>
                  </Link>
                </li>
              ))}
              {recentNotifications.slice(0, 3).map((n, idx) => (
                <li key={n.id || idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <p className="font-semibold">{n.title}</p>
                  <p className="text-slate-500 line-clamp-2 mt-0.5">{n.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 font-bold text-sm">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              Recent Payments
            </span>
            <Link to="/student/payments" className="text-xs font-semibold text-[#DC2626] hover:underline">
              All
            </Link>
          </div>
          {recentPayments.length === 0 ? (
            <p className="text-xs text-slate-500">No payment records found.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {recentPayments.map((p, idx) => (
                <li
                  key={p.id || idx}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{p.course_title || p.reference}</p>
                    <p className="text-slate-500">{formatDate(p.created_at)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold">{formatCurrency(p.amount)}</p>
                    <StatusBadge status={p.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Recommended Published Courses */}
      {recommendedCourses.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold">Recommended Courses For You</h3>
            <Link to="/courses" className="text-xs font-semibold text-[#DC2626] hover:underline">
              Explore Catalog →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recommendedCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
