import React, { useEffect, useState } from 'react';
import {
  CategoryBarChart,
  DistributionPieChart,
  MultiLineChart,
  TrendAreaChart,
} from '../../components/charts/AnalyticsCharts';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { FormSelect } from '../../components/forms/FormControls';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import adminService from '../../services/adminService';
import { extractApiError, normalizeObjectResponse } from '../../utils/formatters';

export default function AdminAnalyticsPage() {
  const [range, setRange] = useState('12m');
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Analytics');

  const loadAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getAnalytics({ range });
      setAnalytics(normalizeObjectResponse(res));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load analytics data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [range]);

  if (loading) return <LoadingScreen message="Loading analytics..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Platform Analytics</h1>
          <p className="text-xs text-slate-500 mt-1">
            Deep performance insights across student growth, enrollments, revenue, and completion.
          </p>
        </div>
        <div className="w-44">
          <FormSelect
            value={range}
            onChange={(e) => setRange(e.target.value)}
            options={[
              { value: '30d', label: 'Last 30 Days' },
              { value: '90d', label: 'Last 90 Days' },
              { value: '6m', label: 'Last 6 Months' },
              { value: '12m', label: 'Last 12 Months' },
            ]}
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadAnalytics} />}

      <div className="grid lg:grid-cols-2 gap-6">
        <TrendAreaChart
          title="Student Registration Growth"
          data={analytics.student_growth || []}
          xKey="month"
          dataKey="count"
          color="#DC2626"
        />
        <CategoryBarChart
          title="Monthly Enrollment Statistics"
          data={analytics.monthly_enrollments || []}
          xKey="month"
          bars={[
            { dataKey: 'approved', name: 'Approved', color: '#10B981' },
            { dataKey: 'pending', name: 'Pending', color: '#FACC15' },
            { dataKey: 'rejected', name: 'Rejected', color: '#DC2626' },
          ]}
        />
        <DistributionPieChart
          title="Course Popularity"
          data={analytics.course_popularity || []}
          nameKey="course"
          valueKey="enrollments"
        />
        <TrendAreaChart
          title="Revenue Statistics"
          data={analytics.revenue_trend || []}
          xKey="month"
          dataKey="revenue"
          color="#F97316"
        />
        <CategoryBarChart
          title="Course Completion Statistics"
          data={analytics.course_completion || []}
          xKey="course"
          bars={[{ dataKey: 'completion_rate', name: 'Completion %', color: '#DC2626' }]}
        />
        <MultiLineChart
          title="Student Activity"
          data={analytics.student_activity || []}
          xKey="label"
          lines={[
            { dataKey: 'logins', name: 'Logins', color: '#1E293B' },
            { dataKey: 'lessons_completed', name: 'Lessons Completed', color: '#F97316' },
          ]}
        />
      </div>
    </div>
  );
}
