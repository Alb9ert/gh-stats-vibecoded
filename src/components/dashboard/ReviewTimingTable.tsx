import { useState } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import type { ReviewerTimingStats } from '../../lib/types'
import { formatHours } from '../../lib/aggregation'

interface Props {
  reviewers: ReviewerTimingStats[]
}

type SortKey = 'avgResponseTimeHours' | 'fastestResponseTimeHours' | 'slowestResponseTimeHours' | 'totalReviews'

export function ReviewTimingTable({ reviewers }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('avgResponseTimeHours')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setSortDir(key === 'totalReviews' ? 'desc' : 'asc')
    }
  }

  const sorted = [...reviewers].filter((r) => r.avgResponseTimeHours !== null).sort((a, b) => {
    const aVal = a[sortKey] ?? Infinity
    const bVal = b[sortKey] ?? Infinity
    return sortDir === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number)
  })

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronsUpDown className="w-3 h-3 text-gray-300" />
    return sortDir === 'asc'
      ? <ChevronUp className="w-3 h-3 text-indigo-500" />
      : <ChevronDown className="w-3 h-3 text-indigo-500" />
  }

  function responseColor(hours: number | null) {
    if (hours === null) return 'text-gray-400'
    if (hours < 4) return 'text-green-700 font-semibold'
    if (hours < 24) return 'text-amber-700 font-semibold'
    return 'text-red-700 font-semibold'
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-900">Review Response Times</h2>
        <p className="text-xs text-gray-500 mt-0.5">Time from PR creation to reviewer's first comment</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Reviewer</th>
              {([
                { key: 'totalReviews', label: 'PRs Reviewed' },
                { key: 'avgResponseTimeHours', label: 'Avg Response' },
                { key: 'fastestResponseTimeHours', label: 'Fastest' },
                { key: 'slowestResponseTimeHours', label: 'Slowest' },
              ] as { key: SortKey; label: string }[]).map((col) => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key)}
                  className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider cursor-pointer hover:text-gray-800 transition select-none"
                >
                  <span className="inline-flex items-center justify-end gap-1">
                    {col.label}
                    <SortIcon col={col.key} />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r, i) => (
              <tr key={r.username} className="border-b border-gray-50 hover:bg-slate-50 transition">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    {r.avatarUrl ? (
                      <img src={r.avatarUrl} alt={r.username} className="w-7 h-7 rounded-full ring-1 ring-gray-200" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-teal-100 flex items-center justify-center text-xs font-bold text-teal-700">
                        {r.username[0]?.toUpperCase()}
                      </div>
                    )}
                    <span className="font-mono text-xs font-medium text-gray-800">{r.username}</span>
                    {i === 0 && (
                      <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-medium">Fastest</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-right text-gray-700">{r.totalReviews}</td>
                <td className={`px-4 py-3 text-right tabular-nums ${responseColor(r.avgResponseTimeHours)}`}>
                  {formatHours(r.avgResponseTimeHours)}
                </td>
                <td className="px-4 py-3 text-right text-green-700 tabular-nums font-medium">
                  {formatHours(r.fastestResponseTimeHours)}
                </td>
                <td className="px-4 py-3 text-right text-red-600 tabular-nums">
                  {formatHours(r.slowestResponseTimeHours)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
