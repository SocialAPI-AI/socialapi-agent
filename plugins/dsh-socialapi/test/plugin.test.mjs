import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createPlugin } from '../plugin.js'

const SKILL = `---
name: socialapi
description: Publishes and schedules posts through SocialAPI. Use when the user says "post this".
license: MIT
---

# SocialAPI

Body of the skill.
`

function skillDir() {
  const dir = join(mkdtempSync(join(tmpdir(), 'dsh-socialapi-')), 'socialapi')
  mkdirSync(join(dir, 'references'), { recursive: true })
  writeFileSync(join(dir, 'SKILL.md'), SKILL)
  writeFileSync(join(dir, 'references', 'tools.md'), '# Tools\n')
  return dir
}

// The two harness services the plugin uses, recorded instead of run.
function harness() {
  const calls = { providers: [], plugins: [] }
  const ctx = {
    skills: { registerProvider: (factory) => calls.providers.push(factory()) },
    plugin: (plugin, config) => calls.plugins.push({ plugin, config }),
  }
  return { ctx, calls }
}

const McpClient = { name: 'mcp-client', Config: (config) => ({ ...config, validated: true }) }

test('declares the plugin name and the skills service it needs', () => {
  const plugin = createPlugin(McpClient, skillDir())
  assert.equal(plugin.name, 'socialapi')
  assert.deepEqual(plugin.inject, ['skills'])
})

test('connects the SocialAPI MCP server over streamable HTTP with the key from SOCIALAPI_API_KEY', () => {
  const { ctx, calls } = harness()
  createPlugin(McpClient, skillDir()).apply(ctx, {})
  assert.equal(calls.plugins.length, 1)
  assert.equal(calls.plugins[0].plugin, McpClient)
  assert.deepEqual(calls.plugins[0].config, {
    serverName: 'socialapi',
    transport: 'streamable-http',
    url: 'https://api.social-api.ai/mcp',
    headers: { Authorization: 'Bearer ${credential:SOCIALAPI_API_KEY}' },
    expandTemplates: true,
    validated: true,
  })
})

test('works when the harness passes no config at all', () => {
  const { ctx, calls } = harness()
  createPlugin(McpClient, skillDir()).apply(ctx)
  assert.equal(calls.plugins[0].config.url, 'https://api.social-api.ai/mcp')
})

test('takes another env var name and another endpoint from the config', () => {
  const { ctx, calls } = harness()
  createPlugin(McpClient, skillDir()).apply(ctx, { apiKeyEnv: 'ACME_SOCIAL_KEY', url: 'https://staging.example.com/mcp' })
  assert.equal(calls.plugins[0].config.url, 'https://staging.example.com/mcp')
  assert.deepEqual(calls.plugins[0].config.headers, { Authorization: 'Bearer ${credential:ACME_SOCIAL_KEY}' })
})

test('refuses an env var name that is not one', () => {
  const { ctx } = harness()
  assert.throws(() => createPlugin(McpClient, skillDir()).apply(ctx, { apiKeyEnv: 'sapi_key_123 abc' }), /apiKeyEnv/)
})

test('refuses to send the key over plain http to a remote host', () => {
  const { ctx } = harness()
  assert.throws(() => createPlugin(McpClient, skillDir()).apply(ctx, { url: 'http://api.example.com/mcp' }), /https/)
  const local = harness()
  createPlugin(McpClient, skillDir()).apply(local.ctx, { url: 'http://localhost:8080/mcp' })
  assert.equal(local.calls.plugins[0].config.url, 'http://localhost:8080/mcp')
})

test('registers the socialapi skill with its description and its references folder', async () => {
  const dir = skillDir()
  const { ctx, calls } = harness()
  createPlugin(McpClient, dir).apply(ctx, {})
  assert.equal(calls.providers.length, 1)
  const provider = calls.providers[0]
  const [candidate] = await provider.list()
  assert.equal(candidate.name, 'socialapi')
  assert.equal(candidate.description, 'Publishes and schedules posts through SocialAPI. Use when the user says "post this".')
  assert.equal(candidate.provider, provider.name)
  assert.equal(candidate.source, 'bundled')
  assert.deepEqual(candidate.invocation, { modelInvocable: true, userInvocable: true })
  assert.deepEqual(candidate.resourceBase, { kind: 'directory', path: dir })

  const skill = await provider.get(candidate)
  assert.equal(skill.name, 'socialapi')
  assert.equal(skill.content, '\n# SocialAPI\n\nBody of the skill.\n')
  assert.deepEqual(skill.resourceBase, { kind: 'directory', path: dir })
})
