export type NameStyle = "bare" | "prefixed"

// Prefixed copies (root skills/, Gemini Agent) never double the prefix.
export function skillName(bare: string, style: NameStyle): string {
  if (style === "bare" || bare.startsWith("determyn")) return bare
  return `determyn-${bare}`
}
