import { useState } from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import type { CodeContributionStats } from '../../lib/types'

interface Props {
  stats: CodeContributionStats[]
}

type SortKey = 'commits' | 'additions' | 'deletions' | 'netLines'

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return n.toString()
}

export function CodeStatsTable({ stats }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('commits')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    else { setSortKey(key); setSortDir('desc') }
  }

  const sorted = [...stats].sort((a, b) => {
    const mul = sortDir === 'desc' ? -1 : 1
    return (a[sortKey] - b[sortKey]) * mul
  })

  // Compute max values for bar widths
  const maxCommits = Math.max(...stats.map((s) => s.commits), 1)
  const maxAdditions = Math.max(...stats.map((s) => s.additions), 1)
  const maxDeletions = Math.max(...stats.map((s) => s.deletions), 1)

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronsUpDown className="w-3 h-3 text-gray-300" />
    return sortDir === 'desc'
      ? <ChevronDown className="w-3 h-3 text-indigo-500" />
      : <ChevronUp className="w-3 h-3 text-indigo-500" />
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-900">Code Contributions</h2>
        <p className="text-xs text-gray-500 mt-0.5">Commits, additions and deletions per contributor</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Contributor</th>
              {([
                { key: 'commits', label: 'Commits' },
                { key: 'additions', label: 'Lines Added' },
                { key: 'deletions', label: 'Lines Deleted' },
                { key: 'netLines', label: 'Net Lines' },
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
            {sorted.map((s) => (
              <tr key={s.username} className="border-b border-gray-50 hover:bg-slate-50 transition">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    {s.avatarUrl ? (
                      <img src={s.avatarUrl} alt={s.username} className="w-7 h-7 rounded-full ring-1 ring-gray-200" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center text-xs font-bold text-violet-700">
                        {s.username[0]?.toUpperCase()}
                      </div>
                    )}
                    <span className="font-mono text-xs font-medium text-gray-800">{s.username}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${(s.commits / maxCommits) * 100}%` }} />
                    </div>
                    <span className="text-gray-900 font-semibold tabular-nums w-10 text-right">{fmt(s.commits)}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-green-400 rounded-full" style={{ width: `${(s.additions / maxAdditions) * 100}%` }} />
                    </div>
                    <span className="text-green-700 font-medium tabular-nums w-12 text-right">+{fmt(s.additions)}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-red-400 rounded-full" style={{ width: `${(s.deletions / maxDeletions) * 100}%` }} />
                    </div>
                    <span className="text-red-600 tabular-nums w-12 text-right">-{fmt(s.deletions)}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className={`tabular-nums font-semibold ${s.netLines >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                    {s.netLines >= 0 ? '+' : ''}{fmt(s.netLines)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
