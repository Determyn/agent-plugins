import { expect, test } from "vitest"
import { fixtureConfig as c, generatedFiles, readJson } from "../helpers/fixture.ts"

test("server.json", () => {
  expect(readJson(generatedFiles(), "server.json")).toEqual({
    $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
    name: "com.determyn/crm",
    title: "Determyn",
    description: c.registryDescription,
    version: c.version,
    websiteUrl: "https://determyn.com",
    repository: { url: "https://github.com/Determyn/agent-plugins", source: "github" },
    icons: [
      {
        src: "https://raw.githubusercontent.com/Determyn/agent-plugins/main/src/assets/icon.png",
        mimeType: "image/png",
        sizes: ["512x512"],
      },
    ],
    remotes: [{ type: "streamable-http", url: "https://mcp.determyn.com/mcp" }],
  })
})
