import type {
  GitHubPR,
  GitHubReview,
  GitHubPRFile,
  GitHubContributorStats,
} from './types'

const BASE_URL = 'https://api.github.com'

function buildHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  return headers
}

async function githubFetch<T>(url: string, token?: string): Promise<T> {
  const res = await fetch(url, { headers: buildHeaders(token) })

  if (!res.ok) {
    if (res.status === 403) {
      const remaining = res.headers.get('X-RateLimit-Remaining')
      if (remaining === '0') {
        const reset = res.headers.get('X-RateLimit-Reset')
        const resetDate = reset
          ? new Date(parseInt(reset) * 1000).toLocaleTimeString()
          : 'soon'
        throw new Error(
          `GitHub API rate limit exceeded. Resets at ${resetDate}. Add a token to increase limits.`,
        )
      }
    }
    if (res.status === 404) {
      throw new Error('Repository not found. Check owner/repo and ensure it is public.')
    }
    if (res.status === 401) {
      throw new Error('Invalid GitHub token. Please check your Personal Access Token.')
    }
    throw new Error(`GitHub API error: ${res.status} ${res.statusText}`)
  }

  return res.json() as Promise<T>
}

export async function fetchAllPRs(
  owner: string,
  repo: string,
  token?: string,
): Promise<GitHubPR[]> {
  const allPRs: GitHubPR[] = []
  let page = 1
  const perPage = 100

  while (true) {
    const url = `${BASE_URL}/repos/${owner}/${repo}/pulls?state=all&per_page=${perPage}&page=${page}`
    const prs = await githubFetch<GitHubPR[]>(url, token)
    allPRs.push(...prs)
    if (prs.length < perPage) break
    page++
    if (page > 10) break // Safety: max 1000 PRs
  }

  return allPRs
}

export async function fetchPRReviews(
  owner: string,
  repo: string,
  prNumber: number,
  token?: string,
): Promise<GitHubReview[]> {
  const url = `${BASE_URL}/repos/${owner}/${repo}/pulls/${prNumber}/reviews?per_page=100`
  return githubFetch<GitHubReview[]>(url, token)
}

export async function fetchAllReviews(
  owner: string,
  repo: string,
  prs: GitHubPR[],
  token?: string,
  onProgress?: (done: number, total: number) => void,
): Promise<Map<number, GitHubReview[]>> {
  const reviewsMap = new Map<number, GitHubReview[]>()
  const CONCURRENCY = 5

  for (let i = 0; i < prs.length; i += CONCURRENCY) {
    const chunk = prs.slice(i, i + CONCURRENCY)
    const results = await Promise.all(
      chunk.map((pr) =>
        fetchPRReviews(owner, repo, pr.number, token).then((reviews) => ({
          prNumber: pr.number,
          reviews,
        })),
      ),
    )
    for (const { prNumber, reviews } of results) {
      reviewsMap.set(prNumber, reviews)
    }
    onProgress?.(Math.min(i + CONCURRENCY, prs.length), prs.length)
  }

  return reviewsMap
}

export async function fetchContributorStats(
  owner: string,
  repo: string,
  token?: string,
): Promise<GitHubContributorStats[]> {
  const url = `${BASE_URL}/repos/${owner}/${repo}/stats/contributors`

  // GitHub returns 202 while it computes stats — retry up to 6 times
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: buildHeaders(token) })

    if (res.status === 200) {
      return res.json() as Promise<GitHubContributorStats[]>
    }

    if (res.status === 202) {
      // Computing — wait then retry
      await new Promise((r) => setTimeout(r, 2000))
      continue
    }

    if (res.status === 403) {
      const remaining = res.headers.get('X-RateLimit-Remaining')
      if (remaining === '0') {
        throw new Error('GitHub API rate limit exceeded.')
      }
    }

    throw new Error(`GitHub API error: ${res.status} ${res.statusText}`)
  }

  throw new Error('Contributor stats not available — GitHub is still computing them. Try refreshing.')
}

export async function fetchPRFiles(
  owner: string,
  repo: string,
  prNumber: number,
  token?: string,
): Promise<GitHubPRFile[]> {
  const url = `${BASE_URL}/repos/${owner}/${repo}/pulls/${prNumber}/files?per_page=100`
  return githubFetch<GitHubPRFile[]>(url, token)
}

export async function fetchFileContent(
  owner: string,
  repo: string,
  path: string,
  token?: string,
): Promise<{ content: string; size: number; html_url: string }> {
  const url = `${BASE_URL}/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`
  const data = await githubFetch<{ content: string; encoding: string; size: number; html_url: string }>(url, token)
  if (data.encoding !== 'base64') throw new Error('Unexpected encoding')
  // atob handles base64 → binary; TextDecoder handles the bytes properly
  const binary = atob(data.content.replace(/\n/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const content = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  return { content, size: data.size, html_url: data.html_url }
}

export async function fetchAllPRFiles(
  owner: string,
  repo: string,
  prs: GitHubPR[],
  token?: string,
  onProgress?: (done: number, total: number) => void,
): Promise<Map<number, GitHubPRFile[]>> {
  const filesMap = new Map<number, GitHubPRFile[]>()
  const CONCURRENCY = 5

  for (let i = 0; i < prs.length; i += CONCURRENCY) {
    const chunk = prs.slice(i, i + CONCURRENCY)
    const results = await Promise.all(
      chunk.map((pr) =>
        fetchPRFiles(owner, repo, pr.number, token).then((files) => ({
          prNumber: pr.number,
          files,
        })),
      ),
    )
    for (const { prNumber, files } of results) {
      filesMap.set(prNumber, files)
    }
    onProgress?.(Math.min(i + CONCURRENCY, prs.length), prs.length)
  }

  return filesMap
}
