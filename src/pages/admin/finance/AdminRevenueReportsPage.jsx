import React, { useEffect, useState } from 'react';
import { DollarSign, Receipt, RefreshCcw } from 'lucide-react';
import { CategoryBarChart, TrendAreaChart } from '../../../components/charts/AnalyticsCharts';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen from '../../../components/common/LoadingScreen';
import StatCard from '../../../components/common/StatCard';
import DataTable from '../../../components/tables/DataTable';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import paymentService from '../../../services/paymentService';
import {
  extractApiError,
  formatCurrency,
  normalizeObjectResponse,
} from '../../../utils/formatters';

export default function AdminRevenueReportsPage() {
  const [report, setReport] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Revenue Reports');

  const loadReport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await paymentService.getRevenueReports();
      setReport(normalizeObjectResponse(res));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load revenue reports.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  if (loading) return <LoadingScreen message="Loading revenue report..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Revenue Reports</h1>
        <p className="text-xs text-slate-500 mt-1">
          Gross revenue, net collections, refunds, and course-level income breakdown.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReport} />}

      <div className="grid sm:grid-cols-3 gap-4">
        <StatCard
          title="Gross Revenue"
          value={formatCurrency(report.gross_revenue ?? 0)}
          icon={DollarSign}
          accent="red"
        />
        <StatCard
          title="Completed Transactions"
          value={report.completed_count ?? 0}
          icon={Receipt}
          accent="emerald"
        />
        <StatCard
          title="Total Refunded"
          value={formatCurrency(report.total_refunded ?? 0)}
          icon={RefreshCcw}
          accent="orange"
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <TrendAreaChart
          title="Monthly Revenue Trend"
          data={report.monthly_revenue || []}
          xKey="month"
          dataKey="revenue"
          color="#DC2626"
        />
        <CategoryBarChart
          title="Revenue by Course"
          data={report.by_course || []}
          xKey="course"
          bars={[{ dataKey: 'revenue', name: 'Revenue ($)', color: '#F97316' }]}
        />
      </div>

      <DataTable
        columns={[
          { key: 'course', header: 'Course' },
          { key: 'transactions', header: 'Transactions' },
          { key: 'revenue', header: 'Revenue', render: (r) => formatCurrency(r.revenue) },
        ]}
        data={report.by_course || []}
        exportFilename="revenue-by-course"
      />
    </div>
  );
}
