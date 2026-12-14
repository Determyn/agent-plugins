import { json, type FileMap } from "../files.ts"
import type { Model } from "../model.ts"
import { skillName } from "../skills/names.ts"
import { renderContext } from "./cursor.ts"

// Gemini CLI installs the repository root: the manifest, GEMINI.md, commands/ and the root skills/.
export function generateGeminiCli(model: Model): FileMap {
  const c = model.config
  const files: FileMap = new Map()
  files.set(
    "gemini-extension.json",
    json({
      name: c.name,
      version: model.version,
      description: c.description,
      contextFileName: "GEMINI.md",
      mcpServers: { [c.mcp.serverName]: { url: model.mcpUrl, type: "http" } },
    }),
  )
  const skillList = c.skills.map((s) => `- \`${skillName(s.name, "prefixed")}\`: ${s.shortDescription}`).join("\n")
  files.set("GEMINI.md", renderContext(model, "GEMINI", { skillList }))
  // {{args}} is Gemini CLI's own placeholder, written here, never through our templates.
  for (const s of c.skills.filter((s) => s.geminiCommand))
    files.set(
      `commands/${c.name}/${s.name}.toml`,
      `description = ${JSON.stringify(s.shortDescription)}\nprompt = ${JSON.stringify(`Use the ${skillName(s.name, "prefixed")} skill for this request. {{args}}`)}\n`,
    )
  return files
}
