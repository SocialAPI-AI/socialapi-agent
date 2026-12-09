// prepack: copies the repository's skills/socialapi into the package, so the packed
// plugin ships the same skill as every other host, with no second copy in git.
import { cpSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../../../skills/socialapi', import.meta.url))
const target = fileURLToPath(new URL('../skills/socialapi', import.meta.url))
if (!existsSync(join(source, 'SKILL.md'))) {
  console.error(`copy-skill: ${join(source, 'SKILL.md')} not found`)
  process.exit(1)
}
rmSync(target, { recursive: true, force: true })
cpSync(source, target, { recursive: true })
console.error(`copy-skill: copied ${source} to ${target}`)
