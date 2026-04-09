import { useState } from 'react'
import type { DashboardData } from '../../lib/types'

interface Props {
  data: DashboardData
}

type View = 'interconnected' | 'matrix' | 'pairs'

function Avatar({ url, name, size = 6 }: { url: string; name: string; size?: number }) {
  const cls = `rounded-full ring-1 ring-gray-200 shrink-0`
  const dim = `w-${size} h-${size}`
  if (url) return <img src={url} alt={name} className={`${cls} ${dim}`} />
  return (
    <div className={`${cls} ${dim} bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold`} style={{ fontSize: size * 2 }}>
      {name[0]?.toUpperCase()}
    </div>
  )
}

export function CollaborationPanel({ data }: Props) {
  const [view, setView] = useState<View>('interconnected')

  // Matrix: get top-N users for display
  const matrixUsers = data.interconnectedness.slice(0, 12).map((u) => u.username)
  const maxPairs = data.collaborationPairs[0]?.prCount ?? 1

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Collaboration Network</h2>
          <p className="text-xs text-gray-500 mt-0.5">Who reviews whose code and how tightly connected contributors are</p>
        </div>
        <div className="flex gap-1">
          {([
            { key: 'interconnected', label: 'Interconnectedness' },
            { key: 'pairs', label: 'Top Pairs' },
            { key: 'matrix', label: 'Review Matrix' },
          ] as { key: View; label: string }[]).map((v) => (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                view === v.key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Interconnectedness table ── */}
      {view === 'interconnected' && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Contributor</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Reviews Given</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Reviews Received</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Connections</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Mutual</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Connection Strength</th>
              </tr>
            </thead>
            <tbody>
              {data.interconnectedness.map((u, i) => {
                const maxConn = data.interconnectedness[0]?.totalConnections ?? 1
                return (
                  <tr key={u.username} className="border-b border-gray-50 hover:bg-slate-50 transition">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar url={u.avatarUrl} name={u.username} />
                        <span className="font-mono text-xs font-medium text-gray-800">{u.username}</span>
                        {i === 0 && (
                          <span className="text-xs bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-full font-semibold">Hub</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-indigo-700 font-semibold">{u.uniqueAuthorsReviewed}</td>
                    <td className="px-4 py-3 text-right text-teal-700 font-semibold">{u.uniqueReviewersReceived}</td>
                    <td className="px-4 py-3 text-right font-bold text-gray-900">{u.totalConnections}</td>
                    <td className="px-4 py-3 text-right">
                      {u.reciprocalConnections > 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                          {u.reciprocalConnections} ↔
                        </span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 min-w-[120px]">
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-400 rounded-full"
                          style={{ width: `${(u.totalConnections / maxConn) * 100}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div className="px-5 py-3 border-t border-gray-100 text-xs text-gray-400">
            <span className="text-indigo-600 font-medium">Reviews Given</span> = unique authors whose PRs they reviewed &nbsp;·&nbsp;
            <span className="text-teal-600 font-medium">Reviews Received</span> = unique people who reviewed their PRs &nbsp;·&nbsp;
            <span className="font-medium text-green-700">Mutual ↔</span> = bidirectional review relationships
          </div>
        </div>
      )}

      {/* ── Top collaboration pairs ── */}
      {view === 'pairs' && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Reviewer</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider w-8" />
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Reviews Code By</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">PRs Reviewed</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Strength</th>
              </tr>
            </thead>
            <tbody>
              {data.collaborationPairs.slice(0, 30).map((pair, i) => {
                // Check if reciprocal
                const isReciprocal = data.collaborationMatrix.get(pair.author)?.has(pair.reviewer)
                return (
                  <tr key={i} className="border-b border-gray-50 hover:bg-slate-50 transition">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar url={pair.reviewerAvatar} name={pair.reviewer} />
                        <span className="font-mono text-xs font-medium text-gray-800">{pair.reviewer}</span>
                      </div>
                    </td>
                    <td className="px-2 py-3 text-center text-gray-400 text-xs">
                      {isReciprocal ? '↔' : '→'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar url={pair.authorAvatar} name={pair.author} />
                        <span className="font-mono text-xs font-medium text-gray-800">{pair.author}</span>
                        {isReciprocal && (
                          <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-semibold">Mutual</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-gray-900">{pair.prCount}</td>
                    <td className="px-4 py-3 min-w-[100px]">
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-400 rounded-full"
                          style={{ width: `${(pair.prCount / maxPairs) * 100}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Review matrix heatmap ── */}
      {view === 'matrix' && (
        <div className="p-5 overflow-x-auto">
          <p className="text-xs text-gray-500 mb-4">
            Rows = reviewers · Columns = PR authors · Cell = number of PRs reviewed. Top {matrixUsers.length} most connected users.
          </p>
          <table className="text-xs border-collapse">
            <thead>
              <tr>
                <th className="w-28 text-right pr-3 pb-2 text-gray-400 font-normal" />
                {matrixUsers.map((author) => (
                  <th key={author} className="pb-2 px-1">
                    <div className="flex justify-center">
                      <span
                        className="font-mono text-gray-600 font-medium block"
                        style={{
                          writingMode: 'vertical-rl',
                          transform: 'rotate(180deg)',
                          maxHeight: 80,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={author}
                      >
                        {author}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrixUsers.map((reviewer) => {
                const row = data.collaborationMatrix.get(reviewer)
                const rowMax = Math.max(...(matrixUsers.map((a) => row?.get(a) ?? 0)), 1)
                return (
                  <tr key={reviewer}>
                    <td className="text-right pr-3 py-0.5">
                      <span className="font-mono text-gray-700 font-medium truncate block max-w-[100px]" title={reviewer}>
                        {reviewer}
                      </span>
                    </td>
                    {matrixUsers.map((author) => {
                      const count = row?.get(author) ?? 0
                      const isSelf = reviewer === author
                      const intensity = isSelf ? 0 : count / rowMax
                      return (
                        <td key={author} className="px-1 py-0.5" title={count > 0 ? `${reviewer} reviewed ${count} of ${author}'s PRs` : undefined}>
                          <div
                            className="w-8 h-8 rounded flex items-center justify-center font-semibold transition-colors"
                            style={{
                              backgroundColor: isSelf
                                ? '#f3f4f6'
                                : count === 0
                                ? '#f9fafb'
                                : `rgba(99,102,241,${0.12 + intensity * 0.88})`,
                              color: intensity > 0.5 ? '#fff' : count > 0 ? '#4f46e5' : '#d1d5db',
                            }}
                          >
                            {isSelf ? '·' : count > 0 ? count : ''}
                          </div>
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="text-xs text-gray-400 mt-3">
            Darker cell = more PRs reviewed. Only showing users with the most connections.
          </p>
        </div>
      )}
    </div>
  )
}
