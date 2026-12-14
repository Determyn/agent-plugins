import type { FileMap } from "../files.ts"
import type { Model } from "../model.ts"
import { renderSkills } from "../skills/render-skill.ts"

// skills/determyn-*/: what npx skills and Gemini CLI read.
export function generateRootSkills(model: Model): FileMap {
  return renderSkills(model, { nameStyle: "prefixed" }, "skills")
}
