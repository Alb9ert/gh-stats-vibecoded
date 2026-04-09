import { useState } from 'react'
import { Link2, FileCode, TrendingUp } from 'lucide-react'
import type { FileChurnStats, FileCoupling } from '../../lib/types'

interface Props {
  churn: FileChurnStats[]
  coupling: FileCoupling[]
}

type View = 'churn' | 'coupling'

function shortPath(path: string): string {
  const parts = path.split('/')
  if (parts.length <= 2) return path
  return `…/${parts.slice(-2).join('/')}`
}

export function FileStatsPanel({ churn, coupling }: Props) {
  const [view, setView] = useState<View>('churn')
  const [showAll, setShowAll] = useState(false)

  const topChurn = showAll ? churn : churn.slice(0, 20)
  const topCoupling = showAll ? coupling.slice(0, 100) : coupling.slice(0, 20)
  const maxChurn = churn[0]?.changeCount ?? 1

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">File Analysis</h2>
          <p className="text-xs text-gray-500 mt-0.5">{churn.length} files touched across all PRs</p>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => setView('churn')}
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${view === 'churn' ? 'bg-indigo-600 text-white' : 'border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Hot Files
          </button>
          <button
            onClick={() => setView('coupling')}
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${view === 'coupling' ? 'bg-indigo-600 text-white' : 'border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
          >
            <Link2 className="w-3.5 h-3.5" />
            File Coupling
          </button>
        </div>
      </div>

      {view === 'churn' && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">File</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">PRs Changed In</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">+Lines</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">-Lines</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Contributors</th>
              </tr>
            </thead>
            <tbody>
              {topChurn.map((file) => (
                <tr key={file.filename} className="border-b border-gray-50 hover:bg-slate-50 transition">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <FileCode className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="font-mono text-xs text-gray-800 truncate max-w-xs" title={file.filename}>
                        {shortPath(file.filename)}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${(file.changeCount / maxChurn) * 100}%` }} />
                      </div>
                      <span className="font-semibold text-gray-900 tabular-nums w-6 text-right">{file.changeCount}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-green-700 font-medium tabular-nums">+{file.additions.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-red-600 tabular-nums">-{file.deletions.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex -space-x-1.5">
                      {file.contributors.slice(0, 5).map((c) => (
                        <div
                          key={c}
                          className="w-5 h-5 rounded-full bg-indigo-100 border border-white flex items-center justify-center text-indigo-700 font-bold"
                          style={{ fontSize: 8 }}
                          title={c}
                        >
                          {c[0]?.toUpperCase()}
                        </div>
                      ))}
                      {file.contributors.length > 5 && (
                        <div className="w-5 h-5 rounded-full bg-gray-100 border border-white flex items-center justify-center text-gray-500 font-bold" style={{ fontSize: 8 }}>
                          +{file.contributors.length - 5}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === 'coupling' && (
        <div className="overflow-x-auto">
          {coupling.length === 0 ? (
            <div className="px-5 py-10 text-center text-gray-400 text-sm">
              No file coupling found — files aren't frequently changed together.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">File A</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">File B</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Co-changes</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Coupling</th>
                </tr>
              </thead>
              <tbody>
                {topCoupling.map((pair, i) => (
                  <tr key={i} className="border-b border-gray-50 hover:bg-slate-50 transition">
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs text-gray-700 truncate max-w-[200px] block" title={pair.fileA}>
                        {shortPath(pair.fileA)}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs text-gray-700 truncate max-w-[200px] block" title={pair.fileB}>
                        {shortPath(pair.fileB)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-gray-700 tabular-nums">{pair.coChanges}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${pair.couplingScore >= 0.8 ? 'bg-red-400' : pair.couplingScore >= 0.5 ? 'bg-amber-400' : 'bg-blue-400'}`}
                            style={{ width: `${pair.couplingScore * 100}%` }}
                          />
                        </div>
                        <span className={`tabular-nums font-semibold text-xs w-8 text-right ${pair.couplingScore >= 0.8 ? 'text-red-600' : pair.couplingScore >= 0.5 ? 'text-amber-600' : 'text-blue-600'}`}>
                          {(pair.couplingScore * 100).toFixed(0)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
        <span className="text-xs text-gray-400">
          {view === 'churn'
            ? `Showing ${topChurn.length} of ${churn.length} files`
            : `Showing ${topCoupling.length} of ${coupling.length} pairs`}
        </span>
        {((view === 'churn' && churn.length > 20) || (view === 'coupling' && coupling.length > 20)) && (
          <button
            onClick={() => setShowAll((v) => !v)}
            className="text-xs text-indigo-600 hover:text-indigo-800 font-medium transition cursor-pointer"
          >
            {showAll ? 'Show less' : 'Show all'}
          </button>
        )}
      </div>
    </div>
  )
}
