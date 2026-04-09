import { useState, useMemo } from 'react'
import { Treemap, ResponsiveContainer, Tooltip } from 'recharts'
import { AlertTriangle, CheckCircle, AlertCircle, ChevronRight, ChevronDown } from 'lucide-react'
import type { GitHubPR, FileChurnStats, FileCoupling } from '../../lib/types'
import { FilePreview } from './FilePreview'

interface Props {
  owner: string
  repo: string
  prs: GitHubPR[]
  churn: FileChurnStats[]
  coupling: FileCoupling[]
}

type View = 'treemap' | 'knowledge' | 'busrisk' | 'velocity'

// ── helpers ──────────────────────────────────────────────────────────────────

function topDir(path: string): string {
  const parts = path.split('/')
  return parts.length > 1 ? parts[0] : '(root)'
}

function riskColor(score: number): string {
  if (score >= 0.8) return '#ef4444'
  if (score >= 0.6) return '#f97316'
  if (score >= 0.4) return '#f59e0b'
  return '#22c55e'
}

function riskLabel(score: number): { label: string; cls: string } {
  if (score >= 0.8) return { label: 'Critical', cls: 'bg-red-100 text-red-700' }
  if (score >= 0.6) return { label: 'High', cls: 'bg-orange-100 text-orange-700' }
  if (score >= 0.4) return { label: 'Medium', cls: 'bg-amber-100 text-amber-700' }
  return { label: 'Low', cls: 'bg-green-100 text-green-700' }
}

// Custom treemap cell — fills with a color based on churn intensity
function HotspotCell(props: any) {
  const { x, y, width, height, name, churnScore, changeCount } = props
  if (width < 4 || height < 4) return null
  const color = riskColor(churnScore ?? 0)
  const showLabel = width > 50 && height > 24
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={color} fillOpacity={0.15} stroke={color} strokeWidth={1.5} rx={4} />
      {showLabel && (
        <>
          <text x={x + 6} y={y + 14} fill={color} fontSize={10} fontWeight={700} fontFamily="monospace">
            {name.length > 16 ? name.slice(0, 14) + '…' : name}
          </text>
          {height > 38 && (
            <text x={x + 6} y={y + 26} fill="#6b7280" fontSize={9}>
              {changeCount} changes
            </text>
          )}
        </>
      )}
    </g>
  )
}

// ── main component ────────────────────────────────────────────────────────────

export function CodeHealthPanel({ owner, repo, prs, churn, coupling }: Props) {
  const [view, setView] = useState<View>('treemap')
  const [expandedModule, setExpandedModule] = useState<string | null>(null)

  // ── Module-level aggregation ──────────────────────────────────────────────
  const modules = useMemo(() => {
    const map = new Map<string, {
      name: string
      files: FileChurnStats[]
      totalChanges: number
      totalAdditions: number
      totalDeletions: number
      contributors: Map<string, number> // contributor → PR count
    }>()

    for (const file of churn) {
      const mod = topDir(file.filename)
      if (!map.has(mod)) {
        map.set(mod, { name: mod, files: [], totalChanges: 0, totalAdditions: 0, totalDeletions: 0, contributors: new Map() })
      }
      const m = map.get(mod)!
      m.files.push(file)
      m.totalChanges += file.changeCount
      m.totalAdditions += file.additions
      m.totalDeletions += file.deletions
      for (const c of file.contributors) {
        m.contributors.set(c, (m.contributors.get(c) ?? 0) + file.changeCount)
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalChanges - a.totalChanges)
  }, [churn])

  const maxModuleChanges = modules[0]?.totalChanges ?? 1

  // ── Treemap data ──────────────────────────────────────────────────────────
  const treemapData = useMemo(() => {
    return modules.slice(0, 40).map((m) => ({
      name: m.name,
      size: m.totalChanges,
      changeCount: m.totalChanges,
      churnScore: m.totalChanges / maxModuleChanges,
    }))
  }, [modules, maxModuleChanges])

  // ── Bus factor / knowledge risk per module ────────────────────────────────
  const knowledgeRisk = useMemo(() => {
    return modules.map((m) => {
      const sorted = Array.from(m.contributors.entries()).sort((a, b) => b[1] - a[1])
      const total = sorted.reduce((s, [, n]) => s + n, 0)
      const top = sorted[0]
      const topShare = total > 0 ? (top?.[1] ?? 0) / total : 0
      // Bus factor: how many people account for >50% of changes
      let cumulative = 0
      let busFactor = 0
      for (const [, count] of sorted) {
        cumulative += count
        busFactor++
        if (cumulative / total >= 0.5) break
      }
      return {
        module: m.name,
        fileCount: m.files.length,
        totalChanges: m.totalChanges,
        topContributor: top?.[0] ?? null,
        topShare,
        busFactor,
        contributorCount: sorted.length,
        riskScore: topShare, // higher = more concentrated ownership = higher risk
        allContributors: sorted,
      }
    }).sort((a, b) => b.riskScore - a.riskScore)
  }, [modules])

  // ── PR velocity by week ───────────────────────────────────────────────────
  const velocityData = useMemo(() => {
    const byWeek = new Map<string, { opened: number; merged: number; label: string }>()
    for (const pr of prs) {
      const d = new Date(pr.created_at)
      // ISO week: round down to Monday
      const day = d.getDay()
      const diff = d.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(d.setDate(diff))
      const key = monday.toISOString().slice(0, 10)
      if (!byWeek.has(key)) byWeek.set(key, { opened: 0, merged: 0, label: key })
      byWeek.get(key)!.opened++
      if (pr.merged_at) {
        const md = new Date(pr.merged_at)
        const mday = md.getDay()
        const mdiff = md.getDate() - mday + (mday === 0 ? -6 : 1)
        const mmonday = new Date(md.setDate(mdiff))
        const mkey = mmonday.toISOString().slice(0, 10)
        if (!byWeek.has(mkey)) byWeek.set(mkey, { opened: 0, merged: 0, label: mkey })
        byWeek.get(mkey)!.merged++
      }
    }
    return Array.from(byWeek.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v)
      .slice(-52) // last year
  }, [prs])

  // ── Module coupling ───────────────────────────────────────────────────────
  const moduleCoupling = useMemo(() => {
    const pairs = new Map<string, number>()
    for (const fc of coupling) {
      const modA = topDir(fc.fileA)
      const modB = topDir(fc.fileB)
      if (modA === modB) continue // same module, skip
      const key = [modA, modB].sort().join(' ↔ ')
      pairs.set(key, (pairs.get(key) ?? 0) + fc.coChanges)
    }
    return Array.from(pairs.entries())
      .map(([key, coChanges]) => {
        const [modA, modB] = key.split(' ↔ ')
        return { modA, modB, coChanges }
      })
      .sort((a, b) => b.coChanges - a.coChanges)
      .slice(0, 20)
  }, [coupling])

  const views = [
    { key: 'treemap' as View, label: 'Module Hotspots' },
    { key: 'knowledge' as View, label: 'Knowledge Risk' },
    { key: 'busrisk' as View, label: 'Module Coupling' },
    { key: 'velocity' as View, label: 'PR Velocity' },
  ]

  // ── overall health score ──────────────────────────────────────────────────
  const criticalModules = knowledgeRisk.filter((m) => m.riskScore >= 0.8).length
  const highRiskModules = knowledgeRisk.filter((m) => m.riskScore >= 0.6).length

  return (
    <div className="space-y-6">
      {/* Health score cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          {
            label: 'Modules Analysed',
            value: modules.length,
            icon: <CheckCircle className="w-4 h-4" />,
            cls: 'text-indigo-600 bg-indigo-50',
          },
          {
            label: 'Critical Risk Modules',
            value: criticalModules,
            icon: <AlertTriangle className="w-4 h-4" />,
            cls: criticalModules > 0 ? 'text-red-600 bg-red-50' : 'text-green-600 bg-green-50',
            sub: 'single-owner',
          },
          {
            label: 'High Risk Modules',
            value: highRiskModules,
            icon: <AlertCircle className="w-4 h-4" />,
            cls: highRiskModules > 0 ? 'text-orange-600 bg-orange-50' : 'text-green-600 bg-green-50',
            sub: 'concentrated ownership',
          },
          {
            label: 'Module Couplings',
            value: moduleCoupling.length,
            icon: <AlertCircle className="w-4 h-4" />,
            cls: 'text-amber-600 bg-amber-50',
            sub: 'cross-module pairs',
          },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
            <div className={`inline-flex p-2 rounded-xl mb-3 ${card.cls}`}>
              {card.icon}
            </div>
            <p className="text-xs font-medium text-gray-500 mb-0.5">{card.label}</p>
            <p className="text-2xl font-bold text-gray-900">{card.value}</p>
            {card.sub && <p className="text-xs text-gray-400 mt-0.5">{card.sub}</p>}
          </div>
        ))}
      </div>

      {/* Main panel */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Code Health Analysis</h2>
            <p className="text-xs text-gray-500 mt-0.5">Based on {churn.length} files across {prs.length} PRs</p>
          </div>
          <div className="flex gap-1 flex-wrap">
            {views.map((v) => (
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

        {/* ── Treemap view ── */}
        {view === 'treemap' && (
          <div className="p-5">
            <div className="flex items-center gap-6 mb-4 text-xs text-gray-500">
              <span><span className="inline-block w-3 h-3 rounded bg-green-400 opacity-60 mr-1" />Low churn</span>
              <span><span className="inline-block w-3 h-3 rounded bg-amber-400 opacity-60 mr-1" />Medium</span>
              <span><span className="inline-block w-3 h-3 rounded bg-orange-500 opacity-60 mr-1" />High</span>
              <span><span className="inline-block w-3 h-3 rounded bg-red-500 opacity-60 mr-1" />Critical</span>
              <span className="ml-auto text-gray-400">Size = number of PR changes · Color = churn intensity</span>
            </div>
            <ResponsiveContainer width="100%" height={380}>
              <Treemap
                data={treemapData}
                dataKey="size"
                content={<HotspotCell />}
              >
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const d = payload[0]?.payload
                    return (
                      <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-xs">
                        <p className="font-mono font-semibold text-gray-900 mb-1">{d?.name}</p>
                        <p className="text-gray-600">{d?.changeCount} PRs touched this module</p>
                        <p className={`font-semibold mt-1 ${riskLabel(d?.churnScore ?? 0).cls.replace('bg-', 'text-').split(' ')[0]}`}>
                          {riskLabel(d?.churnScore ?? 0).label} churn
                        </p>
                      </div>
                    )
                  }}
                />
              </Treemap>
            </ResponsiveContainer>
            <p className="text-xs text-gray-400 mt-3">Hover a module for details. Showing top {treemapData.length} of {modules.length} modules.</p>
          </div>
        )}

        {/* ── Knowledge risk view ── */}
        {view === 'knowledge' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Module</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Files</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">PR Changes</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Top Owner</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Ownership</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Bus Factor</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Risk</th>
                </tr>
              </thead>
              <tbody>
                {knowledgeRisk.map((m) => {
                  const { label, cls } = riskLabel(m.riskScore)
                  const isExpanded = expandedModule === m.module
                  return [
                    <tr
                      key={m.module}
                      onClick={() => setExpandedModule(isExpanded ? null : m.module)}
                      className="border-b border-gray-50 hover:bg-slate-50 transition cursor-pointer"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          {isExpanded
                            ? <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            : <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                          <span className="font-mono text-xs font-semibold text-gray-800">{m.module}/</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-gray-600">{m.fileCount}</td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-800">{m.totalChanges}</td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs text-gray-700">{m.topContributor ?? '—'}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${m.topShare * 100}%`, backgroundColor: riskColor(m.riskScore) }}
                            />
                          </div>
                          <span className="tabular-nums text-xs font-semibold w-8 text-right" style={{ color: riskColor(m.riskScore) }}>
                            {(m.topShare * 100).toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                          m.busFactor === 1 ? 'bg-red-100 text-red-700' :
                          m.busFactor === 2 ? 'bg-amber-100 text-amber-700' :
                          'bg-green-100 text-green-700'
                        }`}>
                          {m.busFactor === 1 ? '1 person' : `${m.busFactor} people`}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${cls}`}>{label}</span>
                      </td>
                    </tr>,
                    isExpanded && (
                      <tr key={`${m.module}-expanded`} className="border-b border-gray-100 bg-gray-50/40">
                        <td colSpan={7} className="px-8 py-3">
                          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">All contributors to {m.module}/</p>
                          <div className="flex flex-wrap gap-2">
                            {m.allContributors.map(([login, count]) => {
                              const share = m.totalChanges > 0 ? count / m.totalChanges : 0
                              return (
                                <div key={login} className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs">
                                  <span className="font-mono font-medium text-gray-800">{login}</span>
                                  <span className="text-gray-400">{count} PRs</span>
                                  <span
                                    className="font-semibold"
                                    style={{ color: riskColor(share) }}
                                  >
                                    {(share * 100).toFixed(0)}%
                                  </span>
                                </div>
                              )
                            })}
                          </div>
                        </td>
                      </tr>
                    ),
                  ]
                })}
              </tbody>
            </table>
            <div className="px-5 py-3 border-t border-gray-100 text-xs text-gray-400">
              <strong>Bus Factor</strong> = minimum people who need to leave to lose 50%+ of change knowledge in a module.{' '}
              <strong>Ownership %</strong> = share of changes by the top contributor.
            </div>
          </div>
        )}

        {/* ── Module coupling view ── */}
        {view === 'busrisk' && (
          <div className="p-5">
            <p className="text-xs text-gray-500 mb-4">
              Modules that are frequently changed together in the same PR. High coupling between modules may indicate architectural entanglement.
            </p>
            {moduleCoupling.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No cross-module coupling detected.</p>
            ) : (
              <div className="space-y-2">
                {moduleCoupling.map((pair, i) => {
                  const maxCo = moduleCoupling[0]?.coChanges ?? 1
                  const strength = pair.coChanges / maxCo
                  return (
                    <div key={i} className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
                      <span className="font-mono text-xs font-semibold text-gray-700 min-w-[120px] truncate" title={pair.modA}>{pair.modA}/</span>
                      <div className="flex-1 relative h-6 flex items-center">
                        <div className="absolute inset-0 flex items-center">
                          <div
                            className="h-2 rounded-full"
                            style={{
                              width: `${strength * 100}%`,
                              background: `linear-gradient(90deg, #6366f1, #8b5cf6)`,
                              opacity: 0.25 + strength * 0.75,
                            }}
                          />
                        </div>
                        <div className="relative w-full flex items-center justify-center">
                          <span className="text-xs text-gray-500 bg-white border border-gray-200 rounded-full px-2 py-0.5 font-semibold">
                            {pair.coChanges} co-changes
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-gray-700 min-w-[120px] truncate text-right" title={pair.modB}>{pair.modB}/</span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ── PR Velocity view ── */}
        {view === 'velocity' && (
          <div className="p-5">
            <p className="text-xs text-gray-500 mb-4">
              PRs opened and merged per week over the past year. Gaps indicate periods of low activity. A consistently growing merge gap may indicate a review bottleneck.
            </p>
            <div className="overflow-x-auto">
              <div className="flex items-end gap-0.5 h-40 min-w-[600px]">
                {velocityData.map((week, i) => {
                  const maxVal = Math.max(...velocityData.map((w) => Math.max(w.opened, w.merged)), 1)
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-0.5 group relative" title={`${week.label}\nOpened: ${week.opened}\nMerged: ${week.merged}`}>
                      <div className="w-full flex flex-col justify-end gap-px" style={{ height: 140 }}>
                        <div
                          className="w-full bg-indigo-200 rounded-sm transition-opacity group-hover:opacity-80"
                          style={{ height: `${(week.opened / maxVal) * 100}%`, minHeight: week.opened > 0 ? 2 : 0 }}
                        />
                      </div>
                      <div className="absolute bottom-0 w-full flex flex-col justify-end gap-px" style={{ height: 140 }}>
                        <div
                          className="w-full bg-green-400 rounded-sm opacity-70"
                          style={{ height: `${(week.merged / maxVal) * 100}%`, minHeight: week.merged > 0 ? 2 : 0 }}
                        />
                      </div>
                      {/* tooltip */}
                      <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs rounded px-2 py-1 opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-10 transition-opacity">
                        {week.label}<br />↑{week.opened} opened · ✓{week.merged} merged
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="flex items-center gap-4 mt-3 text-xs text-gray-500">
                <span><span className="inline-block w-3 h-2 bg-indigo-200 rounded mr-1" />Opened</span>
                <span><span className="inline-block w-3 h-2 bg-green-400 opacity-70 rounded mr-1" />Merged</span>
                <span className="ml-auto text-gray-400">Each bar = 1 week · Last 52 weeks shown</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Top hotspot files — expandable with code preview */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-1">Top Hotspot Files</h3>
        <p className="text-xs text-gray-400 mb-4">
          Files with the highest churn — click any file to preview its source with inline complexity metrics
        </p>
        <div className="space-y-2">
          {churn.slice(0, 15).map((file) => {
            const maxC = churn[0]?.changeCount ?? 1
            const intensity = file.changeCount / maxC
            const { label, cls } = riskLabel(intensity)
            return (
              <FilePreview
                key={file.filename}
                owner={owner}
                repo={repo}
                filename={file.filename}
                changeCount={file.changeCount}
                riskLabel={label}
                riskCls={cls}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
