// Run with: node --test plugins/dsh-socialapi   (or node --test "plugins/dsh-socialapi/*.test.mjs")
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as plugin from './index.js'

const pluginDir = fileURLToPath(new URL('.', import.meta.url))
const fixtures = join(pluginDir, 'fixtures', 'skills')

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

// --- cordis.patch.yml -------------------------------------------------------
//
// No YAML dependency is allowed, so this is a strict parser for the YAML subset
// a dsh layer uses: block sequences and mappings, plain, quoted and `!!js` scalars,
// and comments. It throws on anything else (flow collections, anchors, block
// scalars, a second tag, tabs, bad indentation, duplicate keys), so a layer that
// parses here is plain YAML that any parser reads the same way.

function stripComment(line) {
  let quote = null
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quote) {
      if (c === quote) quote = null
    } else if (c === "'" || c === '"') {
      quote = c
    } else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i)
    }
  }
  return line
}

function scalar(text, where) {
  if (text.startsWith('!!js ')) {
    const rest = text.slice(5).trim()
    if (rest.startsWith('!')) throw new Error(`${where}: duplication of a tag property`)
    return { js: String(scalar(rest, where)) }
  }
  if (text.startsWith("'")) {
    const m = /^'((?:[^']|'')*)'$/.exec(text)
    if (!m) throw new Error(`${where}: bad single-quoted scalar`)
    return m[1].replace(/''/g, "'")
  }
  if (text.startsWith('"')) return JSON.parse(text)
  if (/^[!&*[\]{}|>@`%,?]/.test(text) || /:(\s|$)/.test(text)) throw new Error(`${where}: unsupported scalar ${text}`)
  if (text === 'true' || text === 'false') return text === 'true'
  return text
}

const KEY = /^([A-Za-z0-9_.@/-]+|'[^']*'):(?:[ ](.*))?$/

function parseMapping(lines, i, indent) {
  const out = {}
  while (i < lines.length && lines[i].indent === indent && !/^-( |$)/.test(lines[i].text)) {
    const { n, text } = lines[i]
    const m = KEY.exec(text)
    if (!m) throw new Error(`line ${n}: expected "key: value", got ${text}`)
    const key = scalar(m[1], `line ${n}`)
    if (Object.hasOwn(out, key)) throw new Error(`line ${n}: duplicate key ${key}`)
    if (m[2] !== undefined && m[2].trim() !== '') {
      out[key] = scalar(m[2].trim(), `line ${n}`)
      i++
      continue
    }
    const next = lines[i + 1]
    if (next && (next.indent > indent || (next.indent === indent && /^-( |$)/.test(next.text)))) {
      ;[out[key], i] = parseBlock(lines, i + 1, next.indent)
    } else {
      out[key] = null
      i++
    }
  }
  return [out, i]
}

function parseSequence(lines, i, indent) {
  const out = []
  while (i < lines.length && lines[i].indent === indent && /^-( |$)/.test(lines[i].text)) {
    const { n, text } = lines[i]
    const rest = text.slice(2).trim()
    if (rest === '') {
      const next = lines[i + 1]
      if (!next || next.indent <= indent) throw new Error(`line ${n}: empty sequence item`)
      let value
      ;[value, i] = parseBlock(lines, i + 1, next.indent)
      out.push(value)
    } else if (KEY.test(rest)) {
      // "- key: value" opens a mapping whose keys line up after the dash.
      lines[i] = { n, indent: indent + 2, text: rest }
      let value
      ;[value, i] = parseMapping(lines, i, indent + 2)
      out.push(value)
    } else {
      out.push(scalar(rest, `line ${n}`))
      i++
    }
  }
  return [out, i]
}

function parseBlock(lines, i, indent) {
  const [value, next] = /^-( |$)/.test(lines[i].text) ? parseSequence(lines, i, indent) : parseMapping(lines, i, indent)
  if (next < lines.length && lines[next].indent > indent) throw new Error(`line ${lines[next].n}: bad indentation`)
  return [value, next]
}

function parseLayer(source) {
  const lines = []
  source.split(/\r?\n/).forEach((raw, index) => {
    if (/^ *\t/.test(raw)) throw new Error(`line ${index + 1}: tab in indentation`)
    const text = stripComment(raw).trimEnd()
    if (text.trim()) lines.push({ n: index + 1, indent: text.length - text.trimStart().length, text: text.trimStart() })
  })
  if (lines.length === 0) throw new Error('empty layer')
  const [value, end] = parseBlock(lines, 0, lines[0].indent)
  if (end !== lines.length) throw new Error(`line ${lines[end].n}: bad indentation`)
  return value
}

const evalJs = (scalarValue, env) => new Function('process', `return (${scalarValue.js})`)({ env })

test('the YAML subset parser rejects what would break a layer', () => {
  assert.deepEqual(parseLayer("- insert:\n    - id: a\n      x: !!js 1 + 1 # note\n      y: 'it''s'\n"), [{ insert: [{ id: 'a', x: { js: '1 + 1' }, y: "it's" }] }])
  assert.throws(() => parseLayer("- insert:\n    - id: a\n      disabled: !!js !process.env.X\n"), /duplication of a tag/)
  assert.throws(() => parseLayer('- insert:\n    - id: a\n       name: b\n'), /bad indentation|expected/)
  assert.throws(() => parseLayer('- insert:\n\t- id: a\n'), /tab/)
  assert.throws(() => parseLayer('- insert:\n    - id: a\n      id: b\n'), /duplicate key/)
  assert.throws(() => parseLayer('- insert: [a, b]\n'), /unsupported scalar/)
})

const layer = parseLayer(readFileSync(join(pluginDir, 'cordis.patch.yml'), 'utf8'))

test('cordis.patch.yml parses as one insert of the skill row and the SocialAPI MCP row', () => {
  assert.ok(Array.isArray(layer))
  assert.equal(layer.length, 1)
  assert.deepEqual(Object.keys(layer[0]), ['insert'])
  const [skills, mcp] = layer[0].insert
  assert.equal(layer[0].insert.length, 2)
  assert.deepEqual(skills, { id: 'socialapi-skills', name: 'socialapi-agent' })
  assert.deepEqual(mcp, {
    id: 'socialapi-mcp',
    name: '@deepseek-ai/dsh-mcp-client',
    disabled: { js: "(process.env.SOCIALAPI_API_KEY ?? '') === ''" },
    config: {
      serverName: 'socialapi',
      transport: 'streamable-http',
      url: 'https://api.social-api.ai/mcp',
      headers: { Authorization: { js: '`Bearer ${process.env.SOCIALAPI_API_KEY}`' } },
    },
  })
})

test('the skill row names the package the repository root declares', () => {
  const root = JSON.parse(readFileSync(join(pluginDir, '..', '..', 'package.json'), 'utf8'))
  assert.equal(layer[0].insert[0].name, root.name)
  assert.equal(root.dsh.bundle.patch, './plugins/dsh-socialapi/cordis.patch.yml')
})

test('the MCP row is disabled until SOCIALAPI_API_KEY is set, and then sends it as a Bearer token', () => {
  const { disabled, config } = layer[0].insert[1]
  // YAML reads a leading ! as a second tag and the whole layer fails to parse.
  assert.doesNotMatch(disabled.js, /^!/)
  assert.equal(evalJs(disabled, {}), true)
  assert.equal(evalJs(disabled, { SOCIALAPI_API_KEY: '' }), true)
  assert.equal(evalJs(disabled, { SOCIALAPI_API_KEY: 'k' }), false)
  assert.equal(evalJs(config.headers.Authorization, { SOCIALAPI_API_KEY: 'k' }), 'Bearer k')
})

test('the override sample in the README parses and keeps the same shape', () => {
  const sample = /```yaml\n([\s\S]*?)```/.exec(readFileSync(join(pluginDir, 'README.md'), 'utf8'))?.[1]
  assert.ok(sample, 'no yaml sample in README.md')
  const [row] = parseLayer(sample)
  assert.equal(row.id, 'socialapi-mcp')
  assert.equal(evalJs(row.disabled, {}), true)
  assert.equal(evalJs(row.disabled, { ACME_SOCIALAPI_KEY: 'k' }), false)
  assert.equal(evalJs(row.config.headers.Authorization, { ACME_SOCIALAPI_KEY: 'k' }), 'Bearer k')
})

test('no API key is written in the plugin files', () => {
  for (const file of ['index.js', 'cordis.patch.yml', 'README.md']) {
    const text = readFileSync(join(pluginDir, file), 'utf8')
    assert.doesNotMatch(text, /sapi_key_\w/, `${file} holds what looks like a SocialAPI key`)
    for (const [, value] of text.matchAll(/Authorization:?\s*(?:!!js\s*)?['"`]*Bearer\s+(\S+)/g)) {
      assert.match(value, /^\$\{process\.env\.[A-Za-z_]\w*\}/, `${file}: Bearer ${value}`)
    }
  }
})
