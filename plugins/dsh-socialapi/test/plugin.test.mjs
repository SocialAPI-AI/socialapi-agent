// Run with: node --test "plugins/dsh-socialapi/**/*.test.mjs"
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as plugin from '../index.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const pluginDir = join(here, '..')
const fixtures = join(here, 'fixtures', 'skills')

// The one harness service the plugin uses, recorded instead of run.
function harness() {
  const providers = []
  return { ctx: { skills: { registerProvider: (factory) => providers.push(factory()) } }, providers }
}

test('is a Cordis plugin that needs only the skills service', () => {
  assert.equal(plugin.name, 'socialapi-skills')
  assert.deepEqual(plugin.inject, ['skills'])
  const { ctx, providers } = harness()
  plugin.apply(ctx)
  assert.equal(providers.length, 1)
  assert.equal(providers[0].name, 'socialapi')
})

test('serves the skills folder of the repository, two levels above the module', () => {
  assert.equal(plugin.SKILLS_DIR, join(pluginDir, '..', '..', 'skills'))
})

test('lists every skill folder that holds a SKILL.md with a description, and nothing else', async () => {
  const provider = plugin.createSkillProvider(fixtures)
  const skills = await provider.list()
  assert.deepEqual(skills, [
    {
      name: 'post-scheduling',
      description: 'Schedules posts. Use when the user says schedule this.',
      invocation: { modelInvocable: true, userInvocable: true },
      provider: 'socialapi',
      source: 'bundled',
      resourceBase: { kind: 'directory', path: join(fixtures, 'post-scheduling') },
      path: join(fixtures, 'post-scheduling', 'SKILL.md'),
      rank: 600,
      locator: join(fixtures, 'post-scheduling', 'SKILL.md'),
    },
    {
      name: 'socialapi',
      description: 'Operates the SocialAPI tools. Use when the user says "post this".',
      invocation: { modelInvocable: true, userInvocable: true },
      provider: 'socialapi',
      source: 'bundled',
      resourceBase: { kind: 'directory', path: join(fixtures, 'socialapi') },
      path: join(fixtures, 'socialapi', 'SKILL.md'),
      rank: 600,
      locator: join(fixtures, 'socialapi', 'SKILL.md'),
    },
  ])
})

test('loads a skill body without its frontmatter, with its folder as the base for references', async () => {
  const provider = plugin.createSkillProvider(fixtures)
  const candidate = (await provider.list()).find((s) => s.name === 'socialapi')
  const skill = await provider.get(candidate)
  assert.equal(skill.name, 'socialapi')
  assert.equal(skill.description, 'Operates the SocialAPI tools. Use when the user says "post this".')
  assert.equal(skill.content, '\n# SocialAPI\n\nCore skill body.\n')
  assert.deepEqual(skill.resourceBase, { kind: 'directory', path: join(fixtures, 'socialapi') })
  assert.ok(existsSync(join(skill.resourceBase.path, 'references', 'tools.md')))
})

test('a skill that disappeared after listing loads as undefined', async () => {
  const provider = plugin.createSkillProvider(fixtures)
  assert.equal(await provider.get({ name: 'gone', locator: join(fixtures, 'gone', 'SKILL.md') }), undefined)
})

test('a missing skills folder lists no skills', async () => {
  assert.deepEqual(await plugin.createSkillProvider(join(fixtures, 'nope')).list(), [])
})

test('a cancelled lookup rejects', async () => {
  await assert.rejects(plugin.createSkillProvider(fixtures).list({ signal: AbortSignal.abort() }), { name: 'AbortError' })
})

test('installs from source: no package.json, no build step, no @deepseek-ai package imported', () => {
  assert.equal(existsSync(join(pluginDir, 'package.json')), false)
  assert.doesNotMatch(readFileSync(join(pluginDir, 'index.js'), 'utf8'), /from\s+['"]@deepseek-ai\//)
})

const patch = readFileSync(join(pluginDir, 'cordis.patch.yml'), 'utf8')

test('the layer adds an always-on skill row and the SocialAPI MCP row', () => {
  assert.match(patch, /^\s+- id: socialapi-skills\n\s+name: socialapi-agent\n/m)
  const mcp = /^\s+- id: socialapi-mcp\n([\s\S]*)/m.exec(patch)?.[1]
  assert.ok(mcp, 'no socialapi-mcp row')
  assert.match(mcp, /^\s+name: '@deepseek-ai\/dsh-mcp-client'$/m)
  assert.match(mcp, /^\s+serverName: socialapi$/m)
  assert.match(mcp, /^\s+transport: streamable-http$/m)
  assert.match(mcp, /^\s+url: https:\/\/api\.social-api\.ai\/mcp$/m)
  assert.match(mcp, /^\s+expandTemplates: true$/m)
  assert.match(mcp, /^\s+Authorization: 'Bearer \$\{credential:SOCIALAPI_API_KEY\}'$/m)
})

test('the MCP row is disabled until SOCIALAPI_API_KEY is set', () => {
  const [, expr] = /^\s+disabled: !!js (.+)$/m.exec(patch) ?? []
  assert.ok(expr, 'no disabled: !!js expression')
  // YAML reads a leading ! as a second tag and the whole layer fails to parse.
  assert.doesNotMatch(expr, /^!/)
  const disabled = (env) => new Function('process', `return (${expr})`)({ env })
  assert.equal(disabled({}), true)
  assert.equal(disabled({ SOCIALAPI_API_KEY: '' }), true)
  assert.equal(disabled({ SOCIALAPI_API_KEY: 'k' }), false)
})

test('no API key is written in the plugin files', () => {
  for (const file of ['index.js', 'cordis.patch.yml', 'README.md']) {
    const text = readFileSync(join(pluginDir, file), 'utf8')
    assert.doesNotMatch(text, /sapi_key_\w/, `${file} holds what looks like a SocialAPI key`)
    for (const [, value] of text.matchAll(/Authorization:?\s*[`'"]?Bearer\s+(\S+)/g)) {
      assert.match(value, /^\$\{credential:/, `${file}: Bearer ${value}`)
    }
  }
})
