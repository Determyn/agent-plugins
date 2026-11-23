import { json, type FileMap } from "../files.ts"
import type { Model } from "../model.ts"
import { repoUrl } from "./claude.ts"

export const SERVER_SCHEMA = "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json"

// The MCP Registry entry (remote only); publishing it needs the registry's DNS proof first.
export function generateServerJson(model: Model): FileMap {
  const c = model.config
  const { owner, name, branch } = c.repository
  return new Map([
    [
      "server.json",
      json({
        $schema: SERVER_SCHEMA,
        name: c.mcp.registryName,
        title: c.displayName,
        description: c.registryDescription,
        version: model.version,
        websiteUrl: c.links.website,
        repository: { url: repoUrl(model), source: "github" },
        icons: [
          {
            src: `https://raw.githubusercontent.com/${owner}/${name}/${branch}/${c.brand.icon}`,
            mimeType: "image/png",
            sizes: ["512x512"],
          },
        ],
        remotes: [{ type: "streamable-http", url: model.mcpUrl }],
      }),
    ],
  ])
}
