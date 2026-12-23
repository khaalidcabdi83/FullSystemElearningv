import React, { useCallback, useEffect, useState } from 'react';
import { CategoryBarChart } from '../../../components/charts/AnalyticsCharts';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen from '../../../components/common/LoadingScreen';
import StatCard from '../../../components/common/StatCard';
import { FormInput } from '../../../components/forms/FormControls';
import DataTable from '../../../components/tables/DataTable';
import { extractApiError, normalizeArrayResponse, normalizeObjectResponse } from '../../../utils/formatters';

export default function ReportModuleView({
  title,
  subtitle,
  fetcher,
  columns = [],
  chartTitle = '',
  chartXKey = 'label',
  chartDataKey = 'value',
  exportFilename = 'report',
}) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [summary, setSummary] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        ...(fromDate ? { from: fromDate } : {}),
        ...(toDate ? { to: toDate } : {}),
      };
      const res = await fetcher(params);
      const obj = normalizeObjectResponse(res);
      const list = Array.isArray(obj.rows)
        ? obj.rows
        : Array.isArray(obj.records)
        ? obj.records
        : normalizeArrayResponse(res);
      setRows(list);
      setSummary(Array.isArray(obj.summary) ? obj.summary : []);
      setChartData(Array.isArray(obj.chart) ? obj.chart : []);
    } catch (err) {
      setError(extractApiError(err, `Failed to load ${title}.`));
    } finally {
      setLoading(false);
    }
  }, [fetcher, fromDate, toDate, title]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (loading) return <LoadingScreen message={`Generating ${title}...`} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <FormInput
            label="From Date"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
          <FormInput
            label="To Date"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
          <button
            type="button"
            onClick={loadReport}
            className="px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
          >
            Apply Filter
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReport} />}

      {summary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summary.map((s, idx) => (
            <StatCard key={idx} title={s.label} value={s.value} accent={idx % 2 === 0 ? 'red' : 'orange'} />
          ))}
        </div>
      )}

      {chartData.length > 0 && (
        <CategoryBarChart
          title={chartTitle || title}
          data={chartData}
          xKey={chartXKey}
          bars={[{ dataKey: chartDataKey, name: 'Total', color: '#DC2626' }]}
        />
      )}

      <DataTable
        columns={columns}
        data={rows}
        exportFilename={exportFilename}
      />
    </div>
  );
}
