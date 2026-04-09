import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Github, Lock, ChevronDown, ChevronUp, Search, ArrowRight } from 'lucide-react'
import { useToken } from '../context/TokenContext'

export const Route = createFileRoute('/')({ component: HomePage })

function HomePage() {
  const navigate = useNavigate()
  const { token, setToken, rememberToken, setRememberToken } = useToken()
  const [repo, setRepo] = useState('')
  const [showToken, setShowToken] = useState(false)
  const [error, setError] = useState('')

  const repoPattern = /^[\w.-]+\/[\w.-]+$/

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = repo.trim()
    if (!repoPattern.test(trimmed)) {
      setError('Enter a valid repository in the format owner/repo')
      return
    }
    setError('')
    navigate({ to: '/dashboard', search: { repo: trimmed } })
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-16 bg-slate-50">
      {/* Hero */}
      <div className="mb-10 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600 mb-5 shadow-md shadow-indigo-200">
          <Github className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-2">
          GH Stats
        </h1>
        <p className="text-base text-gray-500 max-w-sm mx-auto leading-relaxed">
          Analyze pull request reviews and contributor activity for any public GitHub repository.
        </p>
        <p className="mt-2 text-xs text-gray-400">
          All API calls run directly in your browser — your token never leaves your device.
        </p>
      </div>

      {/* Form card */}
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-200 p-7 space-y-4"
      >
        {/* Repo input */}
        <div>
          <label
            htmlFor="repo"
            className="block text-sm font-medium text-gray-700 mb-1.5"
          >
            Repository
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              id="repo"
              type="text"
              placeholder="owner/repo"
              value={repo}
              onChange={(e) => {
                setRepo(e.target.value)
                setError('')
              }}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition text-sm"
              autoFocus
            />
          </div>
          {error && <p className="mt-1.5 text-xs text-red-500">{error}</p>}
        </div>

        {/* Token collapsible */}
        <div>
          <button
            type="button"
            onClick={() => setShowToken((v) => !v)}
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-600 transition"
          >
            <Lock className="w-3.5 h-3.5" />
            Personal Access Token (optional)
            {showToken ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showToken && (
            <div className="mt-3 space-y-3">
              <input
                type="password"
                placeholder="ghp_..."
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition text-sm font-mono"
              />
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberToken}
                  onChange={(e) => setRememberToken(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span className="text-sm text-gray-500">
                  Remember token in localStorage
                </span>
              </label>
              <p className="text-xs text-gray-400 leading-relaxed">
                Increases rate limit from 60 to 5,000 req/hour. Only needs{' '}
                <code className="font-mono bg-gray-100 px-1 py-0.5 rounded text-gray-600">
                  public_repo
                </code>{' '}
                scope.
              </p>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full flex items-center justify-center gap-2 py-2.5 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 shadow-sm shadow-indigo-200 active:scale-[0.98]"
        >
          Analyze Repository
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      {/* Example repos */}
      <div className="mt-5 text-center">
        <p className="text-xs text-gray-400 mb-2">Try an example:</p>
        <div className="flex flex-wrap gap-2 justify-center">
          {['facebook/react', 'vercel/next.js', 'microsoft/vscode'].map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setRepo(example)}
              className="text-xs px-3 py-1.5 rounded-full border border-gray-200 bg-white text-gray-500 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50 transition"
            >
              {example}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
