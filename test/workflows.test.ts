import { readdirSync, readFileSync } from "node:fs"
import { expect, test } from "vitest"

const workflows = readdirSync(".github/workflows").map((f) => [f, readFileSync(`.github/workflows/${f}`, "utf8")] as const)

test("every job runs on GitHub-hosted runners, never a variable or self-hosted label", () => {
  for (const [file, text] of workflows) {
    expect(text, file).not.toContain("RUNNER_LABEL")
    for (const line of text.split("\n").filter((l) => l.trim().startsWith("runs-on:")))
      expect(line.trim(), file).toBe("runs-on: ubuntu-latest")
  }
})

test("fork pull requests run the checks: no job is skipped for them", () => {
  const ci = readFileSync(".github/workflows/ci.yml", "utf8")
  expect(ci).not.toContain("head.repo.full_name")
})

test("pull requests scan their commit messages", () => {
  const ci = readFileSync(".github/workflows/ci.yml", "utf8")
  expect(ci).toContain('npm run check:public -- --history "origin/$BASE_REF..HEAD"')
})

test("a release refuses a tag off main and installs gh by checksum", () => {
  const release = readFileSync(".github/workflows/release.yml", "utf8")
  expect(release).toContain('git merge-base --is-ancestor "$GITHUB_SHA" origin/main')
  expect(release).toMatch(/GH_SHA256: "[0-9a-f]{64}"/)
  expect(release).toContain("sha256sum --check")
  expect(release).not.toContain("apt-get install")
})

test("every container job marks the workspace safe for git right after checkout", () => {
  for (const [file, text] of workflows) {
    const checkouts = text.split("uses: actions/checkout@").length - 1
    const safe = text.split('git config --global --add safe.directory "$GITHUB_WORKSPACE"').length - 1
    expect(safe, file).toBe(checkouts)
  }
})

test("a release made in GitHub's UI gets the packages and the CHANGELOG notes", () => {
  const release = readFileSync(".github/workflows/release.yml", "utf8")
  expect(release).toContain('if gh release view "$GITHUB_REF_NAME"')
  expect(release).toContain('gh release upload "$GITHUB_REF_NAME" dist/*.zip --clobber')
  expect(release).toContain('gh release edit "$GITHUB_REF_NAME" --title "$GITHUB_REF_NAME" --notes-file release-notes.md')
  expect(release).toContain('gh release create "$GITHUB_REF_NAME" dist/*.zip --title "$GITHUB_REF_NAME" --notes-file release-notes.md')
})
