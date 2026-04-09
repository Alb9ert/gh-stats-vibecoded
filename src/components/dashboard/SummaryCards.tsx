import { GitPullRequest, Star, Users, BarChart2, Award, Zap, GitMerge, Clock } from 'lucide-react'
import type { DashboardData } from '../../lib/types'
import { formatHours } from '../../lib/aggregation'

interface Props {
  data: DashboardData
}

export function SummaryCards({ data }: Props) {
  const mergedCount = data.prs.filter((p) => p.merged_at).length
  const mergeRate = data.totalPRs > 0 ? (mergedCount / data.totalPRs) * 100 : 0

  const cards = [
    {
      label: 'Total PRs',
      value: data.totalPRs.toLocaleString(),
      icon: <GitPullRequest className="w-5 h-5" />,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50',
    },
    {
      label: 'Total Reviews',
      value: data.totalReviews.toLocaleString(),
      icon: <Star className="w-5 h-5" />,
      color: 'text-violet-600',
      bg: 'bg-violet-50',
    },
    {
      label: 'Total Reviewers',
      value: data.totalContributors.toLocaleString(),
      icon: <Users className="w-5 h-5" />,
      color: 'text-sky-600',
      bg: 'bg-sky-50',
    },
    {
      label: 'Avg Reviews / PR',
      value: data.avgReviewsPerPR.toFixed(1),
      icon: <BarChart2 className="w-5 h-5" />,
      color: 'text-teal-600',
      bg: 'bg-teal-50',
    },
    {
      label: 'Merge Rate',
      value: `${mergeRate.toFixed(0)}%`,
      icon: <GitMerge className="w-5 h-5" />,
      color: 'text-green-600',
      bg: 'bg-green-50',
    },
    {
      label: 'Avg Time to Merge',
      value: formatHours(data.avgTimeToMergeHours),
      icon: <Clock className="w-5 h-5" />,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
    },
    {
      label: 'Top Reviewer',
      value: data.mostActiveReviewer ?? '—',
      icon: <Award className="w-5 h-5" />,
      color: 'text-rose-600',
      bg: 'bg-rose-50',
      mono: true,
    },
    {
      label: 'Fastest Reviewer',
      value: data.fastestReviewer ?? '—',
      icon: <Zap className="w-5 h-5" />,
      color: 'text-orange-600',
      bg: 'bg-orange-50',
      mono: true,
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm"
        >
          <div className={`inline-flex p-2 rounded-xl mb-3 ${card.bg}`}>
            <span className={card.color}>{card.icon}</span>
          </div>
          <p className="text-xs font-medium text-gray-500 mb-1 leading-tight">{card.label}</p>
          <p
            className={`font-bold text-gray-900 truncate ${card.mono ? 'font-mono text-sm' : 'text-lg'}`}
            title={card.value}
          >
            {card.value}
          </p>
        </div>
      ))}
    </div>
  )
}
