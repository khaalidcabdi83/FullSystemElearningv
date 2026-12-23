import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import EmptyState from '../common/EmptyState';

const CHART_PALETTE = ['#DC2626', '#F97316', '#FACC15', '#1E293B', '#10B981', '#6366F1'];

function ChartWrapper({ title, subtitle, height = 280, isEmpty, children }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
      <div className="mb-4">
        <h3 className="text-sm font-bold text-[#1E293B] dark:text-white">{title}</h3>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>
      {isEmpty ? (
        <EmptyState title="No chart data available" description="Data will appear once records exist in the backend." />
      ) : (
        <div style={{ width: '100%', height }}>
          <ResponsiveContainer>{children}</ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function TrendAreaChart({
  title,
  subtitle,
  data = [],
  xKey = 'label',
  dataKey = 'value',
  color = '#DC2626',
  height = 280,
}) {
  const safe = Array.isArray(data) ? data : [];
  return (
    <ChartWrapper title={title} subtitle={subtitle} height={height} isEmpty={safe.length === 0}>
      <AreaChart data={safe} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`grad-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.28} />
            <stop offset="95%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
        <XAxis dataKey={xKey} tick={{ fontSize: 11 }} stroke="#64748b" />
        <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
        <Tooltip
          contentStyle={{
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            fontSize: '12px',
          }}
        />
        <Area
          type="monotone"
          dataKey={dataKey}
          stroke={color}
          strokeWidth={2.5}
          fillOpacity={1}
          fill={`url(#grad-${dataKey})`}
        />
      </AreaChart>
    </ChartWrapper>
  );
}

export function CategoryBarChart({
  title,
  subtitle,
  data = [],
  xKey = 'label',
  bars = [{ dataKey: 'value', name: 'Total', color: '#F97316' }],
  height = 280,
}) {
  const safe = Array.isArray(data) ? data : [];
  return (
    <ChartWrapper title={title} subtitle={subtitle} height={height} isEmpty={safe.length === 0}>
      <BarChart data={safe} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
        <XAxis dataKey={xKey} tick={{ fontSize: 11 }} stroke="#64748b" />
        <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
        <Tooltip
          contentStyle={{
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            fontSize: '12px',
          }}
        />
        <Legend wrapperStyle={{ fontSize: '12px' }} />
        {bars.map((b, i) => (
          <Bar
            key={b.dataKey}
            dataKey={b.dataKey}
            name={b.name}
            fill={b.color || CHART_PALETTE[i % CHART_PALETTE.length]}
            radius={[6, 6, 0, 0]}
          />
        ))}
      </BarChart>
    </ChartWrapper>
  );
}

export function MultiLineChart({
  title,
  subtitle,
  data = [],
  xKey = 'label',
  lines = [{ dataKey: 'value', name: 'Series', color: '#DC2626' }],
  height = 280,
}) {
  const safe = Array.isArray(data) ? data : [];
  return (
    <ChartWrapper title={title} subtitle={subtitle} height={height} isEmpty={safe.length === 0}>
      <LineChart data={safe} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
        <XAxis dataKey={xKey} tick={{ fontSize: 11 }} stroke="#64748b" />
        <YAxis tick={{ fontSize: 11 }} stroke="#64748b" />
        <Tooltip
          contentStyle={{
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            fontSize: '12px',
          }}
        />
        <Legend wrapperStyle={{ fontSize: '12px' }} />
        {lines.map((l, i) => (
          <Line
            key={l.dataKey}
            type="monotone"
            dataKey={l.dataKey}
            name={l.name}
            stroke={l.color || CHART_PALETTE[i % CHART_PALETTE.length]}
            strokeWidth={2.5}
            dot={{ r: 3 }}
          />
        ))}
      </LineChart>
    </ChartWrapper>
  );
}

export function DistributionPieChart({
  title,
  subtitle,
  data = [],
  nameKey = 'name',
  valueKey = 'value',
  height = 280,
}) {
  const safe = Array.isArray(data) ? data : [];
  return (
    <ChartWrapper title={title} subtitle={subtitle} height={height} isEmpty={safe.length === 0}>
      <PieChart>
        <Pie
          data={safe}
          dataKey={valueKey}
          nameKey={nameKey}
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={90}
          paddingAngle={3}
        >
          {safe.map((_, idx) => (
            <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            fontSize: '12px',
          }}
        />
        <Legend wrapperStyle={{ fontSize: '12px' }} />
      </PieChart>
    </ChartWrapper>
  );
}
