// Maintainers: re-download every vendored host schema and rewrite SOURCES.json.
// A changed hash means a host changed its schema: diff it, then decide.
import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const DIR = join(import.meta.dirname, "..", "generator", "schemas", "vendor")
const sources = JSON.parse(readFileSync(join(DIR, "SOURCES.json"), "utf8"))
let changed = 0
for (const [file, entry] of Object.entries<{ url: string; sha256: string }>(sources.files)) {
  const response = await fetch(entry.url)
  if (!response.ok) throw new Error(`${entry.url}: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  const sha256 = createHash("sha256").update(bytes).digest("hex")
  if (sha256 !== entry.sha256) {
    console.log(`changed  ${file}  ${entry.sha256} → ${sha256}`)
    changed++
  }
  writeFileSync(join(DIR, file), bytes)
  entry.sha256 = sha256
}
sources.fetched = new Date().toISOString().slice(0, 10)
writeFileSync(join(DIR, "SOURCES.json"), JSON.stringify(sources, null, 2) + "\n")
console.log(changed ? `${changed} schema(s) changed` : "no schema changed")
