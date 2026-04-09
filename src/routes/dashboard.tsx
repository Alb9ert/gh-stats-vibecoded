import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useState, useCallback } from 'react'
import { z } from 'zod'
import { ArrowLeft, RefreshCw, Github, AlertTriangle, Download, FolderOpen } from 'lucide-react'
import { fetchAllPRs, fetchAllReviews, fetchAllPRFiles } from '../lib/github'
import { aggregateDashboardData, aggregateFileStats } from '../lib/aggregation'
import { useToken } from '../context/TokenContext'
import { SummaryCards } from '../components/dashboard/SummaryCards'
import { ContributorsTable } from '../components/dashboard/ContributorsTable'
import { PRTable } from '../components/dashboard/PRTable'
import { Charts } from '../components/dashboard/Charts'
import { LoadingSkeleton } from '../components/dashboard/LoadingSkeleton'
import { PRAuthorTable } from '../components/dashboard/PRAuthorTable'
import { ReviewTimingTable } from '../components/dashboard/ReviewTimingTable'
import { FileStatsPanel } from '../components/dashboard/FileStatsPanel'
import { CollaborationPanel } from '../components/dashboard/CollaborationPanel'
import { CodeHealthPanel } from '../components/dashboard/CodeHealthPanel'
import type { DashboardData, FileChurnStats, FileCoupling } from '../lib/types'

const searchSchema = z.object({ repo: z.string().min(1) })

export const Route = createFileRoute('/dashboard')({
  validateSearch: searchSchema,
  component: DashboardPage,
})

type PRFilter = 'all' | 'open' | 'closed' | 'merged'
type Tab = 'overview' | 'authors' | 'timing' | 'collaboration' | 'health' | 'files'

function LoadPrompt({
  prCount,
  onLoad,
  title,
  description,
}: {
  prCount: number
  onLoad: () => void
  title: string
  description: string
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-10 text-center">
      <FolderOpen className="w-10 h-10 text-gray-300 mx-auto mb-4" />
      <p className="text-sm font-semibold text-gray-800 mb-1">{title}</p>
      <p className="text-sm text-gray-500 mb-5 max-w-sm mx-auto">{description}</p>
      <p className="text-xs text-gray-400 mb-5">
        {prCount} PRs × 1 request each ≈{' '}
        {Math.ceil(prCount / 5 * 0.5)}–{Math.ceil(prCount / 5 * 2)}s
      </p>
      <button
        onClick={onLoad}
        className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition shadow-sm cursor-pointer"
      >
        Load File Data
      </button>
    </div>
  )
}

function DashboardPage() {
  const { repo } = Route.useSearch()
  const { token } = useToken()
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [fileProgress, setFileProgress] = useState<{ done: number; total: number } | null>(null)
  const [prFilter, setPrFilter] = useState<PRFilter>('all')
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [fileStatsEnabled, setFileStatsEnabled] = useState(false)
  const [owner, repoName] = repo.split('/')

  const handleProgress = useCallback((done: number, total: number) => {
    setProgress({ done, total })
  }, [])
  const handleFileProgress = useCallback((done: number, total: number) => {
    setFileProgress({ done, total })
  }, [])

  // ── Main query ──────────────────────────────────────────────────────────────
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery<DashboardData>({
    queryKey: ['dashboard', repo, token],
    queryFn: async () => {
      setProgress({ done: 0, total: 0 })
      const prs = await fetchAllPRs(owner, repoName, token || undefined)
      setProgress({ done: 0, total: prs.length })
      const reviewsMap = await fetchAllReviews(owner, repoName, prs, token || undefined, handleProgress)
      setProgress(null)
      return aggregateDashboardData(prs, reviewsMap)
    },
    enabled: !!owner && !!repoName,
  })

  // ── File stats — shared between Health + Files tabs ──────────────────────────
  const {
    data: fileStats,
    isLoading: fileStatsLoading,
    isError: fileStatsError,
  } = useQuery<{ churn: FileChurnStats[]; coupling: FileCoupling[] }>({
    queryKey: ['fileStats', repo, token],
    queryFn: async () => {
      if (!data) throw new Error('No PR data')
      setFileProgress({ done: 0, total: data.prs.length })
      const filesMap = await fetchAllPRFiles(owner, repoName, data.prs, token || undefined, handleFileProgress)
      setFileProgress(null)
      return aggregateFileStats(data.prs, filesMap)
    },
    enabled: fileStatsEnabled && !!data,
    retry: 1,
  })

  function exportCSV() {
    if (!data) return
    const rows = [
      ['Username', 'Total PRs Reviewed', 'Approved', 'Changes Requested', 'Commented'],
      ...data.userStats.map((u) => [u.username, u.total, u.approved, u.changesRequested, u.commented]),
    ]
    const csv = rows.map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${repo.replace('/', '-')}-stats.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const filterCounts = data
    ? {
        all: data.prStats.length,
        open: data.prStats.filter((p) => p.status === 'open').length,
        closed: data.prStats.filter((p) => p.status === 'closed').length,
        merged: data.prStats.filter((p) => p.status === 'merged').length,
      }
    : null

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'authors', label: 'PR Authors' },
    { key: 'timing', label: 'Review Timing' },
    { key: 'collaboration', label: 'Collaboration' },
    { key: 'health', label: 'Code Health' },
    { key: 'files', label: 'Files' },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Navbar */}
      <header className="sticky top-0 z-10 bg-white border-b border-gray-200 px-4 sm:px-6 py-3 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Github className="w-4 h-4 text-gray-400 shrink-0" />
            <a
              href={`https://github.com/${repo}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-sm font-semibold text-gray-800 hover:text-indigo-600 truncate transition"
            >
              {repo}
            </a>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {data && (
              <button
                onClick={exportCSV}
                className="hidden sm:flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300 font-medium transition"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            )}
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300 font-medium disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">
        {isError && !isLoading && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-4">
            <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-800 mb-1">Failed to load data</p>
              <p className="text-sm text-red-600">
                {error instanceof Error ? error.message : 'An unexpected error occurred.'}
              </p>
              <button onClick={() => refetch()} className="mt-3 text-sm font-semibold text-red-700 underline hover:no-underline cursor-pointer">
                Try again
              </button>
            </div>
          </div>
        )}

        {(isLoading || isFetching) && !data && <LoadingSkeleton progress={progress} />}

        {data && (
          <>
            <SummaryCards data={data} />

            {/* Tab bar */}
            <div className="flex items-center gap-1 border-b border-gray-200 overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition cursor-pointer whitespace-nowrap ${
                    activeTab === tab.key
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'overview' && (
              <div className="space-y-6">
                <Charts data={data} />
                <ContributorsTable users={data.userStats} />
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    {(['all', 'open', 'merged', 'closed'] as PRFilter[]).map((f) => (
                      <button
                        key={f}
                        onClick={() => setPrFilter(f)}
                        className={`text-xs px-3 py-1.5 rounded-full font-semibold transition capitalize cursor-pointer ${
                          prFilter === f
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300'
                        }`}
                      >
                        {f}
                        {filterCounts && (
                          <span className={`ml-1.5 ${prFilter === f ? 'text-indigo-200' : 'text-gray-400'}`}>
                            {filterCounts[f]}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <PRTable prStats={data.prStats} filterStatus={prFilter} />
                </div>
              </div>
            )}

            {activeTab === 'authors' && <PRAuthorTable authors={data.prAuthorStats} />}
            {activeTab === 'timing' && <ReviewTimingTable reviewers={data.reviewerTimingStats} />}
            {activeTab === 'collaboration' && <CollaborationPanel data={data} />}

            {/* Code Health tab */}
            {activeTab === 'health' && (
              <div className="space-y-6">
                {!fileStatsEnabled && !fileStats && (
                  <LoadPrompt
                    prCount={data.prs.length}
                    onLoad={() => setFileStatsEnabled(true)}
                    title="Code health analysis requires file data"
                    description="Fetches which files were changed in each PR, then computes hotspots, module coupling, knowledge distribution and bus factor risk."
                  />
                )}
                {fileStatsLoading && <LoadingSkeleton progress={fileProgress} />}
                {fileStatsError && (
                  <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-sm text-red-700">Failed to load file data. You may have hit rate limits.</p>
                  </div>
                )}
                {fileStats && <CodeHealthPanel owner={owner} repo={repoName} prs={data.prs} churn={fileStats.churn} coupling={fileStats.coupling} />}
              </div>
            )}

            {/* Files tab */}
            {activeTab === 'files' && (
              <div className="space-y-6">
                {!fileStatsEnabled && !fileStats && (
                  <LoadPrompt
                    prCount={data.prs.length}
                    onLoad={() => setFileStatsEnabled(true)}
                    title="File analysis requires extra API calls"
                    description="Fetches the changed files for each PR to show hot files, temporal coupling and contributor file ownership."
                  />
                )}
                {fileStatsLoading && <LoadingSkeleton progress={fileProgress} />}
                {fileStatsError && (
                  <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                    <p className="text-sm text-red-700">Failed to load file data. You may have hit rate limits.</p>
                  </div>
                )}
                {fileStats && <FileStatsPanel churn={fileStats.churn} coupling={fileStats.coupling} />}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
