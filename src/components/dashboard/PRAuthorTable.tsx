import { useState } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import type { PRAuthorStats } from '../../lib/types'
import { formatHours } from '../../lib/aggregation'

interface Props {
  authors: PRAuthorStats[]
}

type SortKey = 'prsOpened' | 'prsMerged' | 'mergeRate' | 'avgTimeToMergeHours' | 'avgTimeToFirstReviewHours'

export function PRAuthorTable({ authors }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('prsOpened')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    else { setSortKey(key); setSortDir('desc') }
  }

  const sorted = [...authors].sort((a, b) => {
    const aVal = a[sortKey] ?? Infinity
    const bVal = b[sortKey] ?? Infinity
    return sortDir === 'desc' ? (bVal as number) - (aVal as number) : (aVal as number) - (bVal as number)
  })

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronsUpDown className="w-3 h-3 text-gray-300" />
    return sortDir === 'desc'
      ? <ChevronDown className="w-3 h-3 text-indigo-500" />
      : <ChevronUp className="w-3 h-3 text-indigo-500" />
  }

  const cols: { key: SortKey; label: string }[] = [
    { key: 'prsOpened', label: 'PRs Opened' },
    { key: 'prsMerged', label: 'Merged' },
    { key: 'mergeRate', label: 'Merge Rate' },
    { key: 'avgTimeToMergeHours', label: 'Avg Time to Merge' },
    { key: 'avgTimeToFirstReviewHours', label: 'Avg Wait for Review' },
  ]

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-900">PR Authors</h2>
        <p className="text-xs text-gray-500 mt-0.5">Pull request activity per contributor</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Author</th>
              {cols.map((col) => (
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
            {sorted.map((author) => (
              <tr key={author.username} className="border-b border-gray-50 hover:bg-slate-50 transition">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    {author.avatarUrl ? (
                      <img src={author.avatarUrl} alt={author.username} className="w-7 h-7 rounded-full ring-1 ring-gray-200" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-700">
                        {author.username[0]?.toUpperCase()}
                      </div>
                    )}
                    <span className="font-mono text-xs font-medium text-gray-800">{author.username}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900">{author.prsOpened}</td>
                <td className="px-4 py-3 text-right text-indigo-700 font-medium">{author.prsMerged}</td>
                <td className="px-4 py-3 text-right">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                    author.mergeRate >= 75 ? 'bg-green-100 text-green-700' :
                    author.mergeRate >= 40 ? 'bg-amber-100 text-amber-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {author.mergeRate.toFixed(0)}%
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-gray-600 tabular-nums">{formatHours(author.avgTimeToMergeHours)}</td>
                <td className="px-4 py-3 text-right text-gray-600 tabular-nums">{formatHours(author.avgTimeToFirstReviewHours)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
