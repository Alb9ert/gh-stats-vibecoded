import type {
  GitHubPR,
  GitHubReview,
  GitHubPRFile,
  GitHubContributorStats,
  UserStats,
  PRAuthorStats,
  ReviewerTimingStats,
  CodeContributionStats,
  FileChurnStats,
  FileCoupling,
  CollaborationPair,
  InterconnectednessStats,
  PRStats,
  DashboardData,
  ReviewState,
} from './types'

export function getPRStatus(pr: GitHubPR): 'open' | 'closed' | 'merged' {
  if (pr.merged_at) return 'merged'
  if (pr.state === 'closed') return 'closed'
  return 'open'
}

function hoursBetween(a: string, b: string): number {
  return (new Date(b).getTime() - new Date(a).getTime()) / 3_600_000
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null
  return nums.reduce((s, n) => s + n, 0) / nums.length
}

// ─── Core dashboard aggregation ───────────────────────────────────────────────

export function aggregateDashboardData(
  prs: GitHubPR[],
  reviewsMap: Map<number, GitHubReview[]>,
): DashboardData {
  // --- Review stats per user (unique per PR) ---
  const userStatsMap = new Map<
    string,
    {
      username: string
      avatarUrl: string
      approvedPRs: Set<number>
      changesRequestedPRs: Set<number>
      commentedPRs: Set<number>
      totalPRs: Set<number>
    }
  >()

  // --- Reviewer timing ---
  // For each reviewer, collect response times (hours from PR creation → their first review)
  const reviewerFirstResponseHours = new Map<string, number[]>()
  const reviewerAvatars = new Map<string, string>()

  // --- PR author stats ---
  const authorPRs = new Map<string, GitHubPR[]>()
  const authorAvatars = new Map<string, string>()

  const prStatsArr: PRStats[] = []
  let totalReviewCount = 0

  for (const pr of prs) {
    // Track author
    if (pr.user) {
      const login = pr.user.login
      if (!authorPRs.has(login)) authorPRs.set(login, [])
      authorPRs.get(login)!.push(pr)
      authorAvatars.set(login, pr.user.avatar_url)
    }

    const reviews = reviewsMap.get(pr.number) ?? []
    const reviewerBreakdown = new Map<string, Set<ReviewState>>()

    // Track first review time per reviewer per PR
    const firstReviewTime = new Map<string, string>() // login → earliest submitted_at

    for (const review of reviews) {
      if (!review.user) continue
      const login = review.user.login
      const state = review.state as ReviewState

      if (!['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED'].includes(state)) continue

      if (!reviewerBreakdown.has(login)) reviewerBreakdown.set(login, new Set())
      reviewerBreakdown.get(login)!.add(state)

      reviewerAvatars.set(login, review.user.avatar_url)

      // Track earliest review time per reviewer
      const prev = firstReviewTime.get(login)
      if (!prev || review.submitted_at < prev) {
        firstReviewTime.set(login, review.submitted_at)
      }
    }

    // Compute response times — ignore reviews within 10 min (likely self-reviews or auto-approvals)
    for (const [login, submittedAt] of firstReviewTime) {
      const hours = hoursBetween(pr.created_at, submittedAt)
      if (hours >= 10 / 60) { // at least 10 minutes
        if (!reviewerFirstResponseHours.has(login))
          reviewerFirstResponseHours.set(login, [])
        reviewerFirstResponseHours.get(login)!.push(hours)
      }
    }

    totalReviewCount += reviews.filter((r) =>
      ['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED'].includes(r.state),
    ).length

    prStatsArr.push({
      pr,
      reviews,
      reviewerCount: reviewerBreakdown.size,
      status: getPRStatus(pr),
      reviewerBreakdown,
    })

    for (const [login, states] of reviewerBreakdown) {
      const userReview = reviews.find((r) => r.user?.login === login)
      const avatarUrl = userReview?.user?.avatar_url ?? ''

      if (!userStatsMap.has(login)) {
        userStatsMap.set(login, {
          username: login,
          avatarUrl,
          approvedPRs: new Set(),
          changesRequestedPRs: new Set(),
          commentedPRs: new Set(),
          totalPRs: new Set(),
        })
      }

      const stats = userStatsMap.get(login)!
      stats.totalPRs.add(pr.number)
      if (states.has('APPROVED')) stats.approvedPRs.add(pr.number)
      if (states.has('CHANGES_REQUESTED')) stats.changesRequestedPRs.add(pr.number)
      if (states.has('COMMENTED')) stats.commentedPRs.add(pr.number)
    }
  }

  // --- Build UserStats ---
  const userStats: UserStats[] = Array.from(userStatsMap.values())
    .map((u) => ({
      username: u.username,
      avatarUrl: u.avatarUrl,
      approved: u.approvedPRs.size,
      changesRequested: u.changesRequestedPRs.size,
      commented: u.commentedPRs.size,
      total: u.totalPRs.size,
    }))
    .sort((a, b) => b.total - a.total)

  // --- Build PRAuthorStats ---
  const prAuthorStats: PRAuthorStats[] = Array.from(authorPRs.entries()).map(
    ([login, authoredPRs]) => {
      const mergedPRs = authoredPRs.filter((p) => p.merged_at)
      const mergeTimes = mergedPRs
        .map((p) => hoursBetween(p.created_at, p.merged_at!))
        .filter((h) => h >= 0)

      // Avg time until first review on their PRs
      const firstReviewTimes: number[] = []
      for (const pr of authoredPRs) {
        const reviews = reviewsMap.get(pr.number) ?? []
        const validReviews = reviews.filter((r) =>
          ['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED'].includes(r.state),
        )
        if (validReviews.length > 0) {
          const earliest = validReviews.reduce((a, b) =>
            a.submitted_at < b.submitted_at ? a : b,
          )
          const h = hoursBetween(pr.created_at, earliest.submitted_at)
          if (h >= 0) firstReviewTimes.push(h)
        }
      }

      return {
        username: login,
        avatarUrl: authorAvatars.get(login) ?? '',
        prsOpened: authoredPRs.length,
        prsMerged: mergedPRs.length,
        mergeRate: authoredPRs.length > 0 ? (mergedPRs.length / authoredPRs.length) * 100 : 0,
        avgTimeToMergeHours: avg(mergeTimes),
        avgTimeToFirstReviewHours: avg(firstReviewTimes),
      }
    },
  )
  prAuthorStats.sort((a, b) => b.prsOpened - a.prsOpened)

  // --- Build ReviewerTimingStats ---
  const reviewerTimingStats: ReviewerTimingStats[] = Array.from(
    reviewerFirstResponseHours.entries(),
  ).map(([login, times]) => ({
    username: login,
    avatarUrl: reviewerAvatars.get(login) ?? '',
    totalReviews: userStatsMap.get(login)?.totalPRs.size ?? 0,
    avgResponseTimeHours: avg(times),
    fastestResponseTimeHours: times.length > 0 ? Math.min(...times) : null,
    slowestResponseTimeHours: times.length > 0 ? Math.max(...times) : null,
  }))
  reviewerTimingStats.sort((a, b) => {
    const aAvg = a.avgResponseTimeHours ?? Infinity
    const bAvg = b.avgResponseTimeHours ?? Infinity
    return aAvg - bAvg
  })

  // --- Collaboration matrix: reviewer → author → PR count ---
  // Also collect avatars for authors
  const collaborationMatrix = new Map<string, Map<string, number>>()
  const allUserAvatars = new Map<string, string>([...reviewerAvatars, ...authorAvatars])

  for (const pr of prs) {
    if (!pr.user) continue
    const author = pr.user.login
    const reviews = reviewsMap.get(pr.number) ?? []
    const reviewers = new Set(
      reviews
        .filter((r) => ['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED'].includes(r.state) && r.user)
        .map((r) => r.user.login)
    )
    // Don't count self-reviews
    reviewers.delete(author)

    for (const reviewer of reviewers) {
      if (!collaborationMatrix.has(reviewer)) collaborationMatrix.set(reviewer, new Map())
      const inner = collaborationMatrix.get(reviewer)!
      inner.set(author, (inner.get(author) ?? 0) + 1)
    }
  }

  // Top collaboration pairs (reviewer → author, sorted by count)
  const collaborationPairs: CollaborationPair[] = []
  for (const [reviewer, authorMap] of collaborationMatrix) {
    for (const [author, count] of authorMap) {
      collaborationPairs.push({
        reviewer,
        reviewerAvatar: allUserAvatars.get(reviewer) ?? '',
        author,
        authorAvatar: allUserAvatars.get(author) ?? '',
        prCount: count,
      })
    }
  }
  collaborationPairs.sort((a, b) => b.prCount - a.prCount)

  // --- Interconnectedness: unique connections per user ---
  const allUsers = new Set<string>([
    ...Array.from(authorPRs.keys()),
    ...Array.from(collaborationMatrix.keys()),
  ])

  // reviewer → set of authors they reviewed
  const reviewedAuthors = new Map<string, Set<string>>()
  for (const [reviewer, authorMap] of collaborationMatrix) {
    reviewedAuthors.set(reviewer, new Set(authorMap.keys()))
  }

  // author → set of reviewers who reviewed them
  const receivedFromReviewers = new Map<string, Set<string>>()
  for (const [reviewer, authorMap] of collaborationMatrix) {
    for (const author of authorMap.keys()) {
      if (!receivedFromReviewers.has(author)) receivedFromReviewers.set(author, new Set())
      receivedFromReviewers.get(author)!.add(reviewer)
    }
  }

  const interconnectedness: InterconnectednessStats[] = Array.from(allUsers).map((username) => {
    const authored = reviewedAuthors.get(username) ?? new Set<string>()
    const received = receivedFromReviewers.get(username) ?? new Set<string>()
    const union = new Set<string>([...authored, ...received])
    // Reciprocal: A reviewed B AND B reviewed A
    let reciprocal = 0
    for (const other of authored) {
      if (received.has(other)) reciprocal++
    }
    return {
      username,
      avatarUrl: allUserAvatars.get(username) ?? '',
      uniqueAuthorsReviewed: authored.size,
      uniqueReviewersReceived: received.size,
      totalConnections: union.size,
      reciprocalConnections: reciprocal,
    }
  })
  interconnectedness.sort((a, b) => b.totalConnections - a.totalConnections)

  // --- Summary metrics ---
  const mostActiveReviewer = userStats[0]?.username ?? null

  const fastestReviewer =
    reviewerTimingStats.find((r) => r.avgResponseTimeHours !== null)?.username ?? null

  const allMergeTimes = prs
    .filter((p) => p.merged_at)
    .map((p) => hoursBetween(p.created_at, p.merged_at!))
    .filter((h) => h >= 0)
  const avgTimeToMergeHours = avg(allMergeTimes)

  let mostActivePRAuthor: string | null = null
  let maxPRCount = 0
  for (const s of prAuthorStats) {
    if (s.prsOpened > maxPRCount) {
      maxPRCount = s.prsOpened
      mostActivePRAuthor = s.username
    }
  }

  return {
    prs,
    prStats: prStatsArr,
    userStats,
    prAuthorStats,
    reviewerTimingStats,
    collaborationPairs,
    interconnectedness,
    collaborationMatrix,
    totalPRs: prs.length,
    totalReviews: totalReviewCount,
    totalContributors: userStatsMap.size,
    avgReviewsPerPR: prs.length > 0 ? totalReviewCount / prs.length : 0,
    avgTimeToMergeHours,
    mostActiveReviewer,
    mostActivePRAuthor,
    fastestReviewer,
  }
}

// ─── Code contribution stats (from /stats/contributors) ───────────────────────

export function aggregateCodeStats(
  contributors: GitHubContributorStats[],
): CodeContributionStats[] {
  return contributors
    .map((c) => {
      const additions = c.weeks.reduce((s, w) => s + w.a, 0)
      const deletions = c.weeks.reduce((s, w) => s + w.d, 0)
      return {
        username: c.author?.login ?? 'unknown',
        avatarUrl: c.author?.avatar_url ?? '',
        commits: c.total,
        additions,
        deletions,
        netLines: additions - deletions,
      }
    })
    .sort((a, b) => b.commits - a.commits)
}

// ─── File churn + coupling stats ──────────────────────────────────────────────

export function aggregateFileStats(
  prs: GitHubPR[],
  filesMap: Map<number, GitHubPRFile[]>,
): { churn: FileChurnStats[]; coupling: FileCoupling[] } {
  // Per file: PRs that touched it
  const filePRs = new Map<string, Set<number>>()
  const fileAdditions = new Map<string, number>()
  const fileDeletions = new Map<string, number>()
  const fileContributors = new Map<string, Set<string>>()

  for (const pr of prs) {
    const files = filesMap.get(pr.number) ?? []
    for (const file of files) {
      const name = file.filename
      if (!filePRs.has(name)) {
        filePRs.set(name, new Set())
        fileAdditions.set(name, 0)
        fileDeletions.set(name, 0)
        fileContributors.set(name, new Set())
      }
      filePRs.get(name)!.add(pr.number)
      fileAdditions.set(name, (fileAdditions.get(name) ?? 0) + file.additions)
      fileDeletions.set(name, (fileDeletions.get(name) ?? 0) + file.deletions)
      if (pr.user) fileContributors.get(name)!.add(pr.user.login)
    }
  }

  const churn: FileChurnStats[] = Array.from(filePRs.entries())
    .map(([filename, prSet]) => ({
      filename,
      changeCount: prSet.size,
      additions: fileAdditions.get(filename) ?? 0,
      deletions: fileDeletions.get(filename) ?? 0,
      contributors: Array.from(fileContributors.get(filename) ?? []),
    }))
    .sort((a, b) => b.changeCount - a.changeCount)

  // File coupling: find pairs of files frequently changed in the same PR
  // Only consider top 50 files to keep it fast
  const topFiles = churn.slice(0, 50).map((f) => f.filename)
  const topFileSet = new Set(topFiles)

  // Co-change matrix
  const coChanges = new Map<string, number>()

  for (const pr of prs) {
    const files = (filesMap.get(pr.number) ?? [])
      .map((f) => f.filename)
      .filter((f) => topFileSet.has(f))

    for (let i = 0; i < files.length; i++) {
      for (let j = i + 1; j < files.length; j++) {
        const key = [files[i], files[j]].sort().join('|||')
        coChanges.set(key, (coChanges.get(key) ?? 0) + 1)
      }
    }
  }

  const coupling: FileCoupling[] = Array.from(coChanges.entries())
    .filter(([, count]) => count >= 2)
    .map(([key, coChangeCount]) => {
      const [fileA, fileB] = key.split('|||')
      const countA = filePRs.get(fileA)?.size ?? 1
      const countB = filePRs.get(fileB)?.size ?? 1
      return {
        fileA,
        fileB,
        coChanges: coChangeCount,
        couplingScore: coChangeCount / Math.max(countA, countB),
      }
    })
    .sort((a, b) => b.couplingScore - a.couplingScore)
    .slice(0, 100)

  return { churn, coupling }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function formatHours(hours: number | null): string {
  if (hours === null) return '—'
  if (hours < 1) return `${Math.round(hours * 60)}m`
  if (hours < 24) return `${hours.toFixed(1)}h`
  const days = hours / 24
  if (days < 30) return `${days.toFixed(1)}d`
  return `${(days / 30).toFixed(1)}mo`
}
