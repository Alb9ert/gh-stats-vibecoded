export type ReviewState =
  | 'APPROVED'
  | 'CHANGES_REQUESTED'
  | 'COMMENTED'
  | 'DISMISSED'
  | 'PENDING'

export interface GitHubUser {
  login: string
  avatar_url: string
  html_url: string
}

export interface GitHubPR {
  number: number
  title: string
  state: 'open' | 'closed'
  merged_at: string | null
  closed_at: string | null
  user: GitHubUser
  html_url: string
  created_at: string
  updated_at: string
  draft: boolean
}

export interface GitHubReview {
  id: number
  user: GitHubUser
  state: ReviewState
  submitted_at: string
  body: string
}

export interface GitHubPRFile {
  filename: string
  status: 'added' | 'modified' | 'removed' | 'renamed' | 'copied'
  additions: number
  deletions: number
  changes: number
}

export interface GitHubContributorWeek {
  w: number // unix timestamp
  a: number // additions
  d: number // deletions
  c: number // commits
}

export interface GitHubContributorStats {
  author: GitHubUser
  total: number // total commits
  weeks: GitHubContributorWeek[]
}

// --- Aggregated stat types ---

export interface UserStats {
  username: string
  avatarUrl: string
  approved: number
  changesRequested: number
  commented: number
  total: number // unique PR participations
}

export interface PRAuthorStats {
  username: string
  avatarUrl: string
  prsOpened: number
  prsMerged: number
  mergeRate: number // 0–100
  avgTimeToMergeHours: number | null
  avgTimeToFirstReviewHours: number | null
}

export interface ReviewerTimingStats {
  username: string
  avatarUrl: string
  totalReviews: number
  avgResponseTimeHours: number | null
  fastestResponseTimeHours: number | null
  slowestResponseTimeHours: number | null
}

export interface CodeContributionStats {
  username: string
  avatarUrl: string
  commits: number
  additions: number
  deletions: number
  netLines: number
}

export interface FileChurnStats {
  filename: string
  changeCount: number // number of PRs that touched this file
  additions: number
  deletions: number
  contributors: string[]
}

export interface FileCoupling {
  fileA: string
  fileB: string
  coChanges: number
  couplingScore: number // coChanges / max(fileA.changeCount, fileB.changeCount)
}

export interface CollaborationPair {
  reviewer: string
  reviewerAvatar: string
  author: string
  authorAvatar: string
  prCount: number // how many of author's PRs reviewer reviewed
}

export interface InterconnectednessStats {
  username: string
  avatarUrl: string
  uniqueAuthorsReviewed: number   // how many distinct people's PRs they reviewed
  uniqueReviewersReceived: number // how many distinct people reviewed their PRs
  totalConnections: number        // union of the two
  reciprocalConnections: number   // mutual review relationships
}

export interface PRStats {
  pr: GitHubPR
  reviews: GitHubReview[]
  reviewerCount: number
  status: 'open' | 'closed' | 'merged'
  reviewerBreakdown: Map<string, Set<ReviewState>>
}

export interface DashboardData {
  prs: GitHubPR[]
  prStats: PRStats[]
  userStats: UserStats[]
  prAuthorStats: PRAuthorStats[]
  reviewerTimingStats: ReviewerTimingStats[]
  collaborationPairs: CollaborationPair[]         // top reviewer→author pairs
  interconnectedness: InterconnectednessStats[]   // sorted by totalConnections desc
  collaborationMatrix: Map<string, Map<string, number>> // reviewer → author → count
  totalPRs: number
  totalReviews: number
  totalContributors: number
  avgReviewsPerPR: number
  avgTimeToMergeHours: number | null
  mostActiveReviewer: string | null
  mostActivePRAuthor: string | null
  fastestReviewer: string | null
}

export interface RepoConfig {
  owner: string
  repo: string
  token?: string
}
