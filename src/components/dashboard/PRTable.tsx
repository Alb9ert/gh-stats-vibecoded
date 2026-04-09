import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  GitMerge,
  GitPullRequest,
  XCircle,
  ExternalLink,
} from 'lucide-react'
import type { PRStats, ReviewState } from '../../lib/types'

interface Props {
  prStats: PRStats[]
  filterStatus?: 'all' | 'open' | 'closed' | 'merged'
}

const STATUS_CONFIG = {
  open: {
    label: 'Open',
    icon: <GitPullRequest className="w-3.5 h-3.5" />,
    className: 'bg-green-100 text-green-700',
  },
  closed: {
    label: 'Closed',
    icon: <XCircle className="w-3.5 h-3.5" />,
    className: 'bg-red-100 text-red-700',
  },
  merged: {
    label: 'Merged',
    icon: <GitMerge className="w-3.5 h-3.5" />,
    className: 'bg-violet-100 text-violet-700',
  },
}

const REVIEW_STATE_LABELS: Partial<Record<ReviewState, string>> = {
  APPROVED: 'Approved',
  CHANGES_REQUESTED: 'Changes Req.',
  COMMENTED: 'Commented',
}

const REVIEW_STATE_COLORS: Partial<Record<ReviewState, string>> = {
  APPROVED: 'text-green-700 bg-green-50 border border-green-200',
  CHANGES_REQUESTED: 'text-amber-700 bg-amber-50 border border-amber-200',
  COMMENTED: 'text-gray-600 bg-gray-100 border border-gray-200',
}

export function PRTable({ prStats, filterStatus = 'all' }: Props) {
  const [expandedPR, setExpandedPR] = useState<number | null>(null)
  const [page, setPage] = useState(0)
  const PAGE_SIZE = 25

  const filtered =
    filterStatus === 'all' ? prStats : prStats.filter((p) => p.status === filterStatus)
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const paginated = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  function toggleExpand(num: number) {
    setExpandedPR((curr) => (curr === num ? null : num))
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Pull Requests</h2>
        <span className="text-xs text-gray-400">{filtered.length} total</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="w-8 px-3 py-3" />
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Title
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Author
              </th>
              <th className="text-center px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Reviewers
              </th>
              <th className="text-center px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Reviews
              </th>
              <th className="text-center px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {paginated.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center py-10 text-gray-400 text-sm">
                  No pull requests found
                </td>
              </tr>
            )}
            {paginated.map((prStat) => {
              const { pr, reviewerBreakdown, status, reviewerCount } = prStat
              const isExpanded = expandedPR === pr.number
              const totalReviewsForPR = prStat.reviews.filter((r) =>
                ['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED'].includes(r.state),
              ).length
              const statusConfig = STATUS_CONFIG[status]

              return [
                <tr
                  key={pr.number}
                  onClick={() => toggleExpand(pr.number)}
                  className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer transition"
                >
                  <td className="px-3 py-3 text-gray-400">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-gray-800 font-medium truncate">
                        {pr.title}
                      </span>
                      <a
                        href={pr.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-gray-300 hover:text-indigo-500 shrink-0 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                    <span className="text-xs text-gray-400">#{pr.number}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs text-gray-500">
                      {pr.user?.login ?? '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-gray-700">{reviewerCount}</td>
                  <td className="px-4 py-3 text-center text-gray-700">{totalReviewsForPR}</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${statusConfig.className}`}
                    >
                      {statusConfig.icon}
                      {statusConfig.label}
                    </span>
                  </td>
                </tr>,

                isExpanded && (
                  <tr
                    key={`${pr.number}-expanded`}
                    className="border-b border-gray-100 bg-gray-50/50"
                  >
                    <td />
                    <td colSpan={5} className="px-4 py-4">
                      <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">
                        Reviewer Breakdown
                      </p>
                      {reviewerBreakdown.size === 0 ? (
                        <p className="text-sm text-gray-400">No reviews yet</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {Array.from(reviewerBreakdown.entries()).map(
                            ([login, states]) => (
                              <div
                                key={login}
                                className="flex items-center gap-2 bg-white rounded-lg border border-gray-200 px-3 py-2 shadow-sm"
                              >
                                <span className="font-mono text-xs font-medium text-gray-700">
                                  {login}
                                </span>
                                <div className="flex gap-1">
                                  {(
                                    [
                                      'APPROVED',
                                      'CHANGES_REQUESTED',
                                      'COMMENTED',
                                    ] as ReviewState[]
                                  ).map((state) =>
                                    states.has(state) ? (
                                      <span
                                        key={state}
                                        className={`text-xs px-1.5 py-0.5 rounded font-medium ${REVIEW_STATE_COLORS[state]}`}
                                      >
                                        {REVIEW_STATE_LABELS[state]}
                                      </span>
                                    ) : null,
                                  )}
                                </div>
                              </div>
                            ),
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ),
              ]
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
          <span className="text-xs text-gray-400">
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page === totalPages - 1}
              className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
