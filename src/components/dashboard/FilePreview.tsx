import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, ChevronDown, ChevronUp, Loader2, AlertTriangle } from 'lucide-react'
import { fetchFileContent } from '../../lib/github'
import { useToken } from '../../context/TokenContext'

interface Props {
  owner: string
  repo: string
  filename: string
  changeCount: number
  riskLabel: string
  riskCls: string
}

// Very simple heuristic complexity metrics from raw source
function analyseCode(content: string) {
  const lines = content.split('\n')
  const nonEmpty = lines.filter((l) => l.trim().length > 0)
  const commentLines = lines.filter((l) => {
    const t = l.trim()
    return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('#')
  })

  // Count decision points (rough cyclomatic complexity proxy)
  const decisionKeywords = /\b(if|else|elif|for|while|switch|case|catch|&&|\|\||\?)\b/g
  const decisions = (content.match(decisionKeywords) ?? []).length

  // Long lines
  const longLines = lines.filter((l) => l.length > 120).length

  // Deeply nested (indent depth proxy)
  const maxIndent = lines.reduce((max, l) => {
    const indent = l.match(/^(\s+)/)?.[1]?.length ?? 0
    return Math.max(max, Math.floor(indent / 2))
  }, 0)

  // TODO / FIXME / HACK comments
  const todos = (content.match(/\b(TODO|FIXME|HACK|XXX|BUG)\b/gi) ?? []).length

  return {
    totalLines: lines.length,
    codeLines: nonEmpty.length - commentLines.length,
    commentLines: commentLines.length,
    decisions,
    longLines,
    maxIndent,
    todos,
    complexityScore: Math.min(
      100,
      Math.round((decisions / Math.max(nonEmpty.length, 1)) * 500 + maxIndent * 3 + longLines * 0.5),
    ),
  }
}

function complexityColor(score: number) {
  if (score >= 60) return { cls: 'bg-red-100 text-red-700', label: 'High complexity' }
  if (score >= 35) return { cls: 'bg-amber-100 text-amber-700', label: 'Medium complexity' }
  return { cls: 'bg-green-100 text-green-700', label: 'Low complexity' }
}

export function FilePreview({ owner, repo, filename, changeCount, riskLabel, riskCls }: Props) {
  const { token } = useToken()
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['fileContent', owner, repo, filename],
    queryFn: () => fetchFileContent(owner, repo, filename, token || undefined),
    enabled: open,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  })

  const lines = data?.content.split('\n') ?? []
  const preview = showAll ? lines : lines.slice(0, 80)
  const metrics = data ? analyseCode(data.content) : null
  const complexity = metrics ? complexityColor(metrics.complexityScore) : null

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
      {/* Header row */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition cursor-pointer text-left"
      >
        {open ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
        <span className="font-mono text-xs font-semibold text-gray-800 flex-1 truncate" title={filename}>
          {filename}
        </span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold shrink-0 ${riskCls}`}>{riskLabel}</span>
        <span className="text-xs text-gray-400 shrink-0">{changeCount} PRs</span>
        {data && (
          <a
            href={data.html_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-gray-400 hover:text-indigo-500 shrink-0 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </button>

      {/* Expanded content */}
      {open && (
        <div className="border-t border-gray-100">
          {isLoading && (
            <div className="flex items-center gap-2 px-4 py-4 text-sm text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
              Loading file from GitHub…
            </div>
          )}

          {isError && (
            <div className="flex items-center gap-2 px-4 py-3 text-sm text-red-600 bg-red-50">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Could not load file — it may be binary, too large, or rate-limited.
            </div>
          )}

          {data && metrics && complexity && (
            <>
              {/* Metrics bar */}
              <div className="flex flex-wrap items-center gap-3 px-4 py-3 bg-gray-50 border-b border-gray-100 text-xs">
                <span className={`px-2 py-0.5 rounded-full font-semibold ${complexity.cls}`}>
                  {complexity.label} ({metrics.complexityScore}/100)
                </span>
                <span className="text-gray-500">{metrics.totalLines} lines</span>
                <span className="text-gray-500">{metrics.codeLines} code</span>
                <span className="text-gray-500">{metrics.commentLines} comments</span>
                <span className="text-gray-500">~{metrics.decisions} decision points</span>
                {metrics.longLines > 0 && (
                  <span className="text-amber-600">{metrics.longLines} long lines (&gt;120)</span>
                )}
                {metrics.maxIndent > 6 && (
                  <span className="text-orange-600">max indent depth {metrics.maxIndent}</span>
                )}
                {metrics.todos > 0 && (
                  <span className="text-red-500 font-semibold">{metrics.todos} TODO/FIXME</span>
                )}
              </div>

              {/* Code view */}
              <div className="overflow-auto max-h-[520px] bg-gray-950">
                <table className="text-xs font-mono w-full">
                  <tbody>
                    {preview.map((line, i) => {
                      const lineNo = i + 1
                      const isLong = line.length > 120
                      const hasTodo = /\b(TODO|FIXME|HACK|XXX|BUG)\b/i.test(line)
                      // Rough decision-point highlight
                      const isDecision = /\b(if|else|for|while|switch|catch)\b/.test(line)
                      return (
                        <tr
                          key={lineNo}
                          className={
                            hasTodo ? 'bg-red-950/60' :
                            isLong ? 'bg-amber-950/40' :
                            isDecision ? 'bg-indigo-950/20' :
                            ''
                          }
                        >
                          <td className="select-none w-10 text-right pr-4 pl-3 py-px text-gray-600 border-r border-gray-800 sticky left-0 bg-inherit">
                            {lineNo}
                          </td>
                          <td className="pl-4 pr-4 py-px text-gray-100 whitespace-pre">
                            {line || ' '}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Show more / legend */}
              <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-t border-gray-100 text-xs text-gray-400">
                <div className="flex items-center gap-4">
                  <span><span className="inline-block w-3 h-2 bg-red-950/60 rounded border border-red-800 mr-1" />TODO/FIXME</span>
                  <span><span className="inline-block w-3 h-2 bg-amber-950/40 rounded border border-amber-800 mr-1" />&gt;120 chars</span>
                  <span><span className="inline-block w-3 h-2 bg-indigo-950/20 rounded border border-indigo-800 mr-1" />decision point</span>
                </div>
                {lines.length > 80 && (
                  <button
                    onClick={() => setShowAll((v) => !v)}
                    className="text-indigo-500 hover:text-indigo-700 font-medium cursor-pointer transition"
                  >
                    {showAll ? 'Show less' : `Show all ${lines.length} lines`}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
