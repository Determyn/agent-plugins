import { generateRootDocs } from "./docs.ts"
import type { FileMap } from "./files.ts"
import { generateAntigravity } from "./hosts/antigravity.ts"
import { generateClaude } from "./hosts/claude.ts"
import { generateCodex } from "./hosts/codex.ts"
import { generateCopilot } from "./hosts/copilot.ts"
import { generateCursor } from "./hosts/cursor.ts"
import { generateGeminiAgent } from "./hosts/gemini-agent.ts"
import { generateGeminiCli } from "./hosts/gemini-cli.ts"
import { generateServerJson } from "./hosts/server-json.ts"
import { generateRootSkills } from "./hosts/skills-root.ts"
import type { Model } from "./model.ts"

export type HostGenerator = (model: Model) => FileMap

export const HOSTS: HostGenerator[] = [generateRootSkills, generateClaude, generateCodex, generateCursor, generateCopilot, generateAntigravity, generateGeminiAgent, generateGeminiCli, generateServerJson, generateRootDocs]

export function generateAll(model: Model, hosts: HostGenerator[] = HOSTS): FileMap {
  const out: FileMap = new Map()
  for (const host of hosts)
    for (const [path, content] of host(model)) {
      if (out.has(path)) throw new Error(`${path} is produced by two hosts`)
      out.set(path, content)
    }
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}
