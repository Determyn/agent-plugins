import { ISSUED_SCOPES, type Scope, type WriteKind } from "./config-types.ts"
import type { FileMap } from "./files.ts"
import { renderContext } from "./hosts/cursor.ts"
import { previewBanner } from "./hosts/package-readme.ts"
import { INSTALL_TITLES, installMarkdown, type InstallTarget } from "./install.ts"
import type { Model } from "./model.ts"

export { previewBanner }

// What each scope lets an agent do with the tools in the profile.
export const SCOPE_WORDS: Record<Scope, string> = {
  "crm.read":
    "Read accounts, contacts, leads, deals, activities, tasks, the Do today list, meetings and briefs, the forecast and metrics; list users and teams; read custom field definitions",
  "crm.write": "", // built from the profile's write tools, below
  "email.read": "Read email threads and messages from your own connected mailbox",
  "email.draft": "Save email drafts in Determyn for you to send, and write AI email suggestions (needs `email.read`). Never sends",
  "admin.read": "Read the audit log and change batches. Offered only to workspace admins",
}

const CRM_WRITES: [RegExp, string][] = [
  [/^create_activity$/, "log activities"],
  [/^create_task$/, "create tasks"],
  [/^complete_or_snooze_task$/, "complete or snooze tasks"],
  [/^update_/, "update accounts, contacts, leads and deals"],
]

function scopeWords(model: Model, scope: Scope): string {
  if (scope !== "crm.write") return SCOPE_WORDS[scope]
  const names = model.data.tools.map((t) => t.name)
  const parts = CRM_WRITES.filter(([re]) => names.some((n) => re.test(n))).map(([, words]) => words)
  if (!parts.length) return "Nothing yet"
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}` : parts[0]
  return text[0].toUpperCase() + text.slice(1)
}

const WRITES: Record<WriteKind, string> = { none: "no", confirmed: "yes, after your yes", draft: "drafts only" }

export function scopeTable(model: Model): string {
  return [
    "| Scope | Lets an agent | Tools |",
    "| --- | --- | --- |",
    ...ISSUED_SCOPES.map((scope) => {
      const tools = model.data.tools.filter((t) => t.requiredScope === scope).map((t) => `\`${t.name}\``)
      return `| \`${scope}\` | ${scopeWords(model, scope)} | ${tools.join(", ") || "none yet"} |`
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
