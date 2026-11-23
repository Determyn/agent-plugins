export interface Issue {
  path: string
  rule: string
  message: string
}

export function formatIssue(issue: Issue): string {
  return `${issue.path}: [${issue.rule}] ${issue.message}`
}
