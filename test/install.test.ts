import { expect, test } from "vitest"
import { buildModel } from "../generator/model.ts"
import { claudeConnectorLink, cursorMcpLink, installMarkdown, vscodeInstallLink } from "../generator/install.ts"
import { fixtureInput } from "./helpers/fixture.ts"

const model = buildModel(fixtureInput())

test("cursorMcpLink", () => {
  expect(cursorMcpLink("https://mcp.determyn.com/mcp")).toBe(
    "cursor://anysphere.cursor-deeplink/mcp/install?name=determyn&config=eyJ1cmwiOiJodHRwczovL21jcC5kZXRlcm15bi5jb20vbWNwIn0=",
  )
})

test("vscodeInstallLink", () => {
  expect(vscodeInstallLink("Determyn/agent-plugins", "determyn")).toBe(
    "https://vscode.dev/redirect?url=vscode%3A%2F%2Fchat-plugin%2Finstall%3Fsource%3DDetermyn%252Fagent-plugins%26plugin%3Ddetermyn",
  )
})

test("claudeConnectorLink", () => {
  expect(claudeConnectorLink("https://mcp.determyn.com/mcp")).toBe(
    "https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Determyn&connectorUrl=https%3A%2F%2Fmcp.determyn.com%2Fmcp",
  )
})

test("install text per host", () => {
  const claude = installMarkdown(model, "claude-code")
  expect(claude).toContain("/plugin marketplace add Determyn/agent-plugins")
  expect(claude).toContain("/plugin install determyn@determyn")
  expect(claude).toContain("claude plugin install determyn --marketplace Determyn/agent-plugins")
  expect(installMarkdown(model, "codex")).toContain("codex plugin add determyn@determyn")
  expect(installMarkdown(model, "copilot-cli")).toContain("copilot plugin install determyn@determyn")
  expect(installMarkdown(model, "gemini-cli")).toContain("gemini extensions install https://github.com/Determyn/agent-plugins")
  expect(installMarkdown(model, "gemini-cli")).toContain("/mcp auth determyn")
  expect(installMarkdown(model, "antigravity")).toContain(
    "agy plugin install https://github.com/Determyn/agent-plugins/tree/main/plugins/antigravity/determyn",
  )
  expect(installMarkdown(model, "kiro")).toContain(
    "https://github.com/Determyn/agent-plugins/tree/main/plugins/copilot/determyn",
  )
  expect(installMarkdown(model, "cursor")).toContain(cursorMcpLink(model.mcpUrl))
  expect(installMarkdown(model, "mcp")).toContain("`https://mcp.determyn.com/mcp` (Streamable HTTP, OAuth sign-in)")
})

test("a dev build installs from its own marketplace name and URL", () => {
  const dev = buildModel(fixtureInput(), { devMcpUrl: "https://mcp.example.test/mcp" })
  expect(installMarkdown(dev, "claude-code")).toContain("/plugin install determyn@determyn-dev")
  expect(installMarkdown(dev, "mcp")).toContain("https://mcp.example.test/mcp")
})

test("Cursor keeps the deeplink and adds a plain fallback", () => {
  const cursor = installMarkdown(model, "cursor")
  expect(cursor).toContain(cursorMcpLink(model.mcpUrl))
  expect(cursor).toContain('"mcpServers": { "determyn": { "url": "https://mcp.determyn.com/mcp" } }')
})
