type Plain = Record<string, unknown>

const isPlain = (v: unknown): v is Plain =>
  typeof v === "object" && v !== null && !Array.isArray(v)

// Deep merge for test patches: objects merge, everything else (arrays too) replaces.
export function merge<T>(base: T, patch: unknown): T {
  if (!isPlain(base) || !isPlain(patch)) return structuredClone(patch) as T
  const out: Plain = structuredClone(base)
  for (const [key, value] of Object.entries(patch))
    out[key] = key in out ? merge(out[key], value) : structuredClone(value)
  return out as T
}
