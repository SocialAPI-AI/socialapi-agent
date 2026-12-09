/**
 * The socialapi DeepSeek Harness plugin: connects the SocialAPI MCP server through
 * the official MCP client plugin and registers the socialapi skill.
 * Kept free of harness imports so tests can pass a fake MCP client and context.
 */
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const DEFAULT_URL = 'https://api.social-api.ai/mcp'
export const DEFAULT_API_KEY_ENV = 'SOCIALAPI_API_KEY'
// Same shape as the MCP client's ${credential:REF} references, which double as env var names.
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
// BUNDLED_SKILL_RANK in @deepseek-ai/dsh-skill: project and user skills of the same name win.
const BUNDLED_SKILL_RANK = 600

/** The packaged copy made at prepack, or the repository's skill when run from a checkout. */
function defaultSkillDir() {
  const packaged = fileURLToPath(new URL('./skills/socialapi', import.meta.url))
  return existsSync(packaged) ? packaged : fileURLToPath(new URL('../../skills/socialapi', import.meta.url))
}

/** Config for @deepseek-ai/dsh-mcp-client. The key never enters it: the client resolves the reference per connection. */
export function mcpClientConfig({ url = DEFAULT_URL, apiKeyEnv = DEFAULT_API_KEY_ENV } = {}) {
  if (!ENV_NAME.test(apiKeyEnv)) {
    throw new Error(`socialapi: apiKeyEnv must be an environment variable name, such as ${DEFAULT_API_KEY_ENV}`)
  }
  const { protocol, hostname } = new URL(url)
  if (protocol !== 'https:' && !(protocol === 'http:' && LOCAL_HOSTS.has(hostname))) {
    throw new Error(`socialapi: url must use https (or http on localhost), got ${url}`)
  }
  return {
    serverName: 'socialapi',
    transport: 'streamable-http',
    url,
    headers: { Authorization: `Bearer \${credential:${apiKeyEnv}}` },
    expandTemplates: true,
  }
}

// shortcut: reads single-line `key: value` frontmatter only (what the skill rules allow); use a YAML parser if a skill ever folds lines.
function parseSkill(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)
  if (!match) throw new Error('socialapi: SKILL.md has no frontmatter')
  const meta = {}
  for (const line of match[1].split(/\r?\n/)) {
    const field = /^([A-Za-z-]+):\s*(.*)$/.exec(line)
    if (field) meta[field[1]] = field[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  if (!meta.name || !meta.description) throw new Error('socialapi: SKILL.md frontmatter needs name and description')
  return { meta, content: text.slice(match[0].length) }
}

/** A skill provider for @deepseek-ai/dsh-skill serving the skill folder at `dir`. */
export function skillProvider(dir) {
  const path = join(dir, 'SKILL.md')
  const shared = {
    provider: 'socialapi',
    source: 'bundled',
    invocation: { modelInvocable: true, userInvocable: true },
    resourceBase: { kind: 'directory', path: dir },
    path,
  }
  const read = async () => parseSkill(await readFile(path, 'utf8'))
  return {
    name: 'socialapi',
    async list() {
      const { meta } = await read()
      return [{ ...shared, name: meta.name, description: meta.description, rank: BUNDLED_SKILL_RANK, locator: path }]
    },
    async get() {
      const { meta, content } = await read()
      return { ...shared, name: meta.name, description: meta.description, content }
    },
  }
}

/** Builds the Cordis plugin around the MCP client plugin module. */
export function createPlugin(McpClient, skillDir = defaultSkillDir()) {
  return {
    name: 'socialapi',
    inject: ['skills'],
    apply(ctx, config = {}) {
      const client = McpClient.Config(mcpClientConfig(config))
      ctx.skills.registerProvider(() => skillProvider(skillDir))
      ctx.plugin(McpClient, client)
    },
  }
}
