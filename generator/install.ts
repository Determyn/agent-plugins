import type { Model } from "./model.ts"

export type InstallTarget =
  | "claude-code"
  | "claude-apps"
  | "codex"
  | "chatgpt"
  | "cursor"
  | "copilot-cli"
  | "vscode"
  | "copilot-app"
  | "kiro"
  | "antigravity"
  | "gemini-cli"
  | "gemini-agent"
  | "mcp"

export const INSTALL_TITLES: Record<InstallTarget, string> = {
  "claude-code": "Claude Code",
  "claude-apps": "Claude apps (claude.ai, Cowork, Desktop)",
  codex: "Codex",
  chatgpt: "ChatGPT",
  cursor: "Cursor",
  "copilot-cli": "Copilot CLI",
  vscode: "VS Code",
  "copilot-app": "Copilot app",
  kiro: "Kiro",
  antigravity: "Antigravity",
  "gemini-cli": "Gemini CLI",
  "gemini-agent": "Gemini Agent",
  mcp: "Any MCP host",
}

export function cursorMcpLink(url: string): string {
  const config = Buffer.from(JSON.stringify({ url }), "utf8").toString("base64")
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=determyn&config=${config}`
}

export function vscodeInstallLink(repoSlug: string, plugin: string): string {
  const inner = `vscode://chat-plugin/install?source=${encodeURIComponent(repoSlug)}&plugin=${plugin}`
  return `https://vscode.dev/redirect?url=${encodeURIComponent(inner)}`
}

export function claudeConnectorLink(url: string): string {
  return `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Determyn&connectorUrl=${encodeURIComponent(url)}`
}

const code = (...lines: string[]) => ["```", ...lines, "```"].join("\n")

export function installMarkdown(model: Model, target: InstallTarget): string {
  const { owner, name, branch } = model.config.repository
  const slug = `${owner}/${name}`
  const tree = `https://github.com/${slug}/tree/${branch}`
  const plugin = model.config.name
  const id = `${plugin}@${model.marketplaceName}`
  const bodies: Record<InstallTarget, string> = {
    "claude-code": [
      "In a Claude Code session:",
      "",
      code(`/plugin marketplace add ${slug}`, `/plugin install ${id}`),
      "",
      "Or in one step from your shell:",
      "",
      code(`claude plugin install ${plugin} --marketplace ${slug}`),
    ].join("\n"),
    "claude-apps": [
      `Customize → Plugins → Add marketplace → \`${slug}\`, then install ${model.config.displayName} and connect it under Customize → Connectors.`,
      "",
      `To add only the connector: [add Determyn as a custom connector](${claudeConnectorLink(model.mcpUrl)}).`,
    ].join("\n"),
    codex: code(`codex plugin marketplace add ${slug}`, `codex plugin add ${id}`),
    chatgpt: "Coming with the ChatGPT directory listing.",
    cursor: [
      `Once listed: \`/add-plugin ${plugin}\`. Until then, [add the MCP server to Cursor](${cursorMcpLink(model.mcpUrl)}), or import \`${slug}\` as a team marketplace.`,
      "",
      "If the link doesn't open Cursor, add this to Cursor's `mcp.json` yourself:",
      "",
      code(`{ "mcpServers": { "${model.config.mcp.serverName}": { "url": "${model.mcpUrl}" } } }`),
    ].join("\n"),
    "copilot-cli": code(`copilot plugin marketplace add ${slug}`, `copilot plugin install ${id}`),
    vscode: `[Install in VS Code](${vscodeInstallLink(slug, plugin)}).`,
    "copilot-app": `Customize → Browse → add the marketplace \`${slug}\` → install ${model.config.displayName}.`,
    kiro: `Powers → Add Custom Power → Import power from a repository URL → \`${tree}/plugins/copilot/${plugin}\`.`,
    antigravity: code(`agy plugin install ${tree}/plugins/antigravity/${plugin}`),
    "gemini-cli": [
      code(`gemini extensions install https://github.com/${slug}`),
      "",
      `Then run \`/mcp auth ${model.config.mcp.serverName}\` in a Gemini CLI session to sign in.`,
    ].join("\n"),
    "gemini-agent": "Gemini Enterprise admins add it from Google's Gemini plugin marketplace once it's listed.",
    mcp: `Any MCP host: \`${model.mcpUrl}\` (Streamable HTTP, OAuth sign-in).`,
  }
  return `### ${INSTALL_TITLES[target]}\n\n${bodies[target]}\n`
}
