import { ISSUED_SCOPES, type Scope, type WriteKind } from "./config-types.ts"
import type { FileMap } from "./files.ts"
import { renderContext } from "./hosts/cursor.ts"
import { previewBanner } from "./hosts/package-readme.ts"
import { INSTALL_TITLES, installMarkdown, type InstallTarget } from "./install.ts"
import type { Model } from "./model.ts"

export { previewBanner }

// What each scope lets an agent do.
export const SCOPE_WORDS: Record<Scope, string> = {
  "crm.read":
    "Read accounts, contacts, leads, deals, activities, tasks, the Do today list, meetings and briefs, forecast, metrics and reports; list users and teams; read custom field definitions",
  "crm.write": "Create and update records, tasks, notes and activities; complete or snooze tasks",
  "email.read": "Read email threads and messages from your own connected mailbox",
  "email.draft": "Create Determyn email drafts and AI suggestions (needs `email.read`). Never send",
  "admin.read": "Read the audit log and change batches. Offered only to workspace admins",
}

const WRITES: Record<WriteKind, string> = { none: "no", confirmed: "yes, after your yes", draft: "drafts only" }

export function scopeTable(model: Model): string {
  return [
    "| Scope | Lets an agent | Tools |",
    "| --- | --- | --- |",
    ...ISSUED_SCOPES.map((scope) => {
      const tools = model.data.tools.filter((t) => t.requiredScope === scope).map((t) => `\`${t.name}\``)
      return `| \`${scope}\` | ${SCOPE_WORDS[scope]} | ${tools.join(", ") || "none yet"} |`
    }),
  ].join("\n")
}

export function generateRootDocs(model: Model): FileMap {
  const c = model.config
  const skillsTable = [
    "| Skill | What it does | Changes data? |",
    "| --- | --- | --- |",
    ...c.skills.map((s) => `| \`${s.name}\` | ${s.shortDescription} | ${WRITES[s.writes]} |`),
  ].join("\n")
  const install = (Object.keys(INSTALL_TITLES) as InstallTarget[]).map((t) => installMarkdown(model, t)).join("\n")
  const readme = renderContext(model, "README", {
    banner: c.preview ? `${previewBanner()}\n\n` : "",
    skillsTable,
    install,
    scopeTable: scopeTable(model),
    privacyUrl: c.links.privacyPolicy,
    termsUrl: c.links.termsOfService,
  })
  return new Map([
    ["README.md", readme],
    ["AGENTS.md", renderContext(model, "AGENTS")],
  ])
}
