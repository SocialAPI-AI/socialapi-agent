/**
 * SocialAPI as a DeepSeek Harness (dsh) plugin.
 *
 * Registers one `ctx.skills` provider that serves every skill in the repository's
 * `skills/` folder (socialapi, inbox-triage, post-scheduling, ...), so dsh gets the
 * same skills as every other agent host. The MCP connector is not here: it is a
 * separate row in `cordis.patch.yml`, disabled until SOCIALAPI_API_KEY is set, so
 * the skills install and read with no key at all.
 *
 * Two constraints on this file:
 *
 * - Plain ESM, no build step. `dsh plugin add github:...` installs sources, and
 *   pnpm refuses to run a git dependency's `prepare` script until the user
 *   allowlists it, so build output would fail every first install.
 * - No `@deepseek-ai/*` dependency. An out-of-tree bundle depending on an in-box
 *   package installs a second copy that drifts from the host's. The provider's
 *   `list`/`get` contract is the stable seam, implemented here the way
 *   `@deepseek-ai/dsh-skill-badge` does for its own bundled skill.
 */

import { readdir, readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The repository's skills folder: this file is plugins/dsh-socialapi/index.js. */
export const SKILLS_DIR = fileURLToPath(new URL('../../skills/', import.meta.url)).replace(/[\\/]$/, '')

const PROVIDER_NAME = 'socialapi'
/** Rank of the `bundled` source in dsh's skill registry: a project or user skill of the same name wins. */
const BUNDLED_SKILL_RANK = 600
const INVOCATION = { modelInvocable: true, userInvocable: true }
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/

/**
 * Read the one-line `description` from a SKILL.md frontmatter. The skill rules keep
 * frontmatter to flat one-line scalars, so a YAML dependency would be more surface
 * than the job needs.
 * @param {string} frontmatter - the text between the `---` lines.
 * @returns {string | undefined}
 */
function readDescription(frontmatter) {
  const line = /^description:[ \t]*(.+)$/m.exec(frontmatter)
  if (!line) return undefined
  const raw = line[1].trim()
  if (raw.length > 1 && raw.startsWith('"') && raw.endsWith('"')) return raw.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\')
  if (raw.length > 1 && raw.startsWith("'") && raw.endsWith("'")) return raw.slice(1, -1).replace(/''/g, "'")
  return raw
}

/**
 * Load one skill folder, or `undefined` when it holds no SKILL.md with a description.
 * @param {string} dir - the skill folder; its name is the skill name.
 * @param {string} name
 * @param {AbortSignal | undefined} signal
 */
async function loadSkill(dir, name, signal) {
  const path = join(dir, 'SKILL.md')
  let text
  try {
    text = await readFile(path, { encoding: 'utf8', signal })
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined
    throw error
  }
  const match = FRONTMATTER.exec(text)
  const description = match && readDescription(match[1])
  if (!description) return undefined
  return {
    summary: {
      name,
      description,
      invocation: INVOCATION,
      provider: PROVIDER_NAME,
      source: 'bundled',
      resourceBase: { kind: 'directory', path: dir },
      path,
    },
    content: text.slice(match[0].length),
  }
}

/**
 * A skill provider serving every `<name>/SKILL.md` in `skillsDir`.
 * @param {string} skillsDir
 */
export function createSkillProvider(skillsDir) {
  return {
    name: PROVIDER_NAME,
    async list(options = {}) {
      options.signal?.throwIfAborted()
      let entries
      try {
        entries = await readdir(skillsDir, { withFileTypes: true })
      } catch (error) {
        if (error.code === 'ENOENT') return []
        throw error
      }
      const names = entries.filter((e) => e.isDirectory()).map((e) => e.name).sort()
      const skills = await Promise.all(names.map((name) => loadSkill(join(skillsDir, name), name, options.signal)))
      return skills
        .filter((skill) => skill !== undefined)
        .map(({ summary }) => ({ ...summary, rank: BUNDLED_SKILL_RANK, locator: summary.path }))
    },
    async get(candidate, options = {}) {
      const skill = await loadSkill(join(skillsDir, candidate.name), candidate.name, options.signal)
      return skill && { ...skill.summary, content: skill.content }
    },
  }
}

const provider = createSkillProvider(SKILLS_DIR)

/** Cordis plugin name. */
export const name = 'socialapi-skills'
/** The registry this plugin contributes to. */
export const inject = ['skills']

/**
 * Register the repository's skills on `ctx.skills`.
 * @param {import('@deepseek-ai/cordis').Context} ctx - the plugin context.
 */
export function apply(ctx) {
  ctx.skills.registerProvider(() => provider)
}

// `node --test plugins/dsh-socialapi` runs this folder as a module, so Node loads this file
// in a test child process: hand over to the tests. Never true when dsh imports the plugin.
// Not awaited: an awaited import of a module that imports this one would wait on itself.
if (process.env.NODE_TEST_CONTEXT && process.argv[1] && resolve(process.argv[1]) === dirname(fileURLToPath(import.meta.url))) {
  import('./plugin.test.mjs')
}
