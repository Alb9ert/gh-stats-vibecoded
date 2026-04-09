import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  CartesianGrid,
} from 'recharts'
import type { DashboardData } from '../../lib/types'

interface Props {
  data: DashboardData
}

const COLORS = {
  approved: '#22c55e',
  changesRequested: '#f59e0b',
  commented: '#6366f1',
  total: '#6366f1',
}

const tooltipStyle = {
  contentStyle: {
    background: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: 8,
    fontSize: 12,
    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.08)',
  },
  labelStyle: { color: '#111827', fontFamily: 'monospace', fontWeight: 700 },
}

export function Charts({ data }: Props) {
  const topUsers = data.userStats.slice(0, 10)

  const reviewBreakdownData = [
    { name: 'Approved', value: data.userStats.reduce((s, u) => s + u.approved, 0) },
    { name: 'Changes Req.', value: data.userStats.reduce((s, u) => s + u.changesRequested, 0) },
    { name: 'Commented', value: data.userStats.reduce((s, u) => s + u.commented, 0) },
  ].filter((d) => d.value > 0)

  const PIE_COLORS = [COLORS.approved, COLORS.changesRequested, COLORS.commented]

  // Horizontal bar data — reversed so highest is at top
  const reviewBarData = [...topUsers].reverse().map((u) => ({
    name: u.username,
    Approved: u.approved,
    'Changes Req.': u.changesRequested,
    Commented: u.commented,
  }))

  const totalBarData = [...topUsers].reverse().map((u) => ({
    name: u.username,
    'PRs Reviewed': u.total,
  }))

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Horizontal stacked bar: review types per user */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-0.5">Reviews per User (Top 10)</h3>
        <p className="text-xs text-gray-400 mb-4">Breakdown of review types left by each reviewer</p>
        <ResponsiveContainer width="100%" height={Math.max(220, topUsers.length * 32)}>
          <BarChart data={reviewBarData} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
            <XAxis type="number" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={96}
              tick={{ fontSize: 11, fill: '#374151', fontFamily: 'monospace', fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip {...tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
            <Bar dataKey="Approved" fill={COLORS.approved} radius={[0, 0, 0, 0]} stackId="a" />
            <Bar dataKey="Changes Req." fill={COLORS.changesRequested} stackId="a" />
            <Bar dataKey="Commented" fill={COLORS.commented} radius={[0, 3, 3, 0]} stackId="a" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Pie chart: review type distribution */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-0.5">Review Type Distribution</h3>
        <p className="text-xs text-gray-400 mb-4">Share of approvals, change requests and comments across all reviews</p>
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={reviewBreakdownData}
              cx="50%"
              cy="48%"
              innerRadius={64}
              outerRadius={104}
              paddingAngle={3}
              dataKey="value"
              label={({ name, percent }: { name?: string; percent?: number }) =>
                (percent ?? 0) > 0.05 ? `${name} ${((percent ?? 0) * 100).toFixed(0)}%` : ''
              }
              labelLine={false}
            >
              {reviewBreakdownData.map((_, index) => (
                <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle.contentStyle} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Horizontal bar: unique PRs reviewed per user */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 lg:col-span-2">
        <h3 className="text-sm font-semibold text-gray-900 mb-0.5">Top Contributors — Unique PRs Reviewed</h3>
        <p className="text-xs text-gray-400 mb-4">Number of distinct PRs each person left at least one review on</p>
        <ResponsiveContainer width="100%" height={Math.max(220, topUsers.length * 32)}>
          <BarChart data={totalBarData} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
            <XAxis type="number" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={96}
              tick={{ fontSize: 11, fill: '#374151', fontFamily: 'monospace', fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip {...tooltipStyle} />
            <Bar dataKey="PRs Reviewed" fill={COLORS.total} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
