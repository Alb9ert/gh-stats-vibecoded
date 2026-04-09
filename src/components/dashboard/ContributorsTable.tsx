import { useState } from 'react'
import { Search, ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import type { UserStats } from '../../lib/types'

interface Props {
  users: UserStats[]
  onSelectUser?: (username: string) => void
}

type SortKey = keyof Pick<UserStats, 'total' | 'approved' | 'changesRequested' | 'commented'>
type SortDir = 'asc' | 'desc'

export function ContributorsTable({ users, onSelectUser }: Props) {
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('total')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const filtered = users.filter((u) =>
    u.username.toLowerCase().includes(search.toLowerCase()),
  )

  const sorted = [...filtered].sort((a, b) => {
    const mul = sortDir === 'desc' ? -1 : 1
    return (a[sortKey] - b[sortKey]) * mul
  })

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronsUpDown className="w-3.5 h-3.5 text-gray-300" />
    return sortDir === 'desc' ? (
      <ChevronDown className="w-3.5 h-3.5 text-indigo-500" />
    ) : (
      <ChevronUp className="w-3.5 h-3.5 text-indigo-500" />
    )
  }

  const columns: { key: SortKey; label: string }[] = [
    { key: 'total', label: 'Total' },
    { key: 'approved', label: 'Approved' },
    { key: 'changesRequested', label: 'Changes Req.' },
    { key: 'commented', label: 'Commented' },
  ]

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
        <h2 className="text-sm font-semibold text-gray-900">Contributors</h2>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-sm rounded-lg border border-gray-200 bg-gray-50 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent w-40 transition"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-5 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Username
              </th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none hover:text-gray-700 transition"
                  onClick={() => handleSort(col.key)}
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
            {sorted.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center py-10 text-gray-400 text-sm">
                  No contributors found
                </td>
              </tr>
            )}
            {sorted.map((user, i) => (
              <tr
                key={user.username}
                onClick={() => onSelectUser?.(user.username)}
                className="border-b border-gray-50 hover:bg-indigo-50/50 transition cursor-pointer"
              >
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.username}
                        className="w-7 h-7 rounded-full ring-1 ring-gray-200"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-600">
                        {user.username[0]?.toUpperCase()}
                      </div>
                    )}
                    <span className="font-medium text-gray-800 font-mono text-xs">
                      {user.username}
                    </span>
                    {i === 0 && (
                      <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">
                        Top
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="font-semibold text-gray-900">{user.total}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="text-green-600 font-medium">{user.approved}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="text-amber-600 font-medium">{user.changesRequested}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="text-gray-500">{user.commented}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sorted.length > 0 && (
        <div className="px-5 py-3 text-xs text-gray-400 border-t border-gray-100">
          Showing {sorted.length} of {users.length} contributors
        </div>
      )}
    </div>
  )
}
