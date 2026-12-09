// Run with: node --test examples/check.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkBody } from './check.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))

// A trimmed copy of the createPost part of the spec, in the shape the API publishes.
const spec = {
  paths: { '/posts': { post: { operationId: 'createPost', requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/CreatePostRequest' } } } } } } },
  components: {
    schemas: {
      CreatePostRequest: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          scheduled_at: { type: 'string', format: 'date-time' },
          publish_now: { type: 'boolean' },
          targets: { type: 'array', items: { $ref: '#/components/schemas/TargetRequest' } },
          visibility: { allOf: [{ $ref: '#/components/schemas/PostVisibility' }] },
          platform_data: { type: 'object', additionalProperties: {} },
        },
      },
      TargetRequest: { type: 'object', required: ['account_id'], properties: { account_id: { type: 'string' } } },
      PostVisibility: { type: 'string', enum: ['public', 'private'] },
    },
  },
}

const good = { text: 'Hi', targets: [{ account_id: 'acc_1' }], platform_data: { instagram: { content_type: 'reel' } } }

test('a body that matches the schema has no errors', () => {
  assert.deepEqual(checkBody(spec, good), [])
})

test('a missing required field is reported with its path', () => {
  assert.deepEqual(checkBody(spec, { ...good, targets: [{}] }), ['targets[0].account_id: required field is missing'])
})

test('a field the API does not know is reported', () => {
  assert.deepEqual(checkBody(spec, { ...good, publish_at: '2027-01-01T00:00:00Z' }), ['publish_at: not a field of the API'])
})

test('wrong types, enum values and dates are reported', () => {
  assert.deepEqual(checkBody(spec, { ...good, publish_now: 'yes', visibility: 'friends', scheduled_at: 'tomorrow' }), [
    'publish_now: expected boolean',
    'visibility: "friends" is not one of public, private',
    'scheduled_at: "tomorrow" is not an RFC 3339 date-time',
  ])
})

test('check.mjs exits 1 when one example loses a required field', () => {
  const dir = mkdtempSync(join(tmpdir(), 'examples-'))
  cpSync(join(here, 'posts'), join(dir, 'posts'), { recursive: true })
  const file = join(dir, 'posts', 'pinterest-pin.json')
  const body = JSON.parse(readFileSync(file, 'utf8'))
  delete body.targets[0].account_id
  writeFileSync(file, JSON.stringify(body))
  writeFileSync(join(dir, 'openapi.json'), JSON.stringify(spec))
  let status = 0
  let stderr = ''
  try {
    execFileSync(process.execPath, [join(here, 'check.mjs'), join(dir, 'openapi.json'), join(dir, 'posts')], { stdio: 'pipe' })
  } catch (e) {
    status = e.status
    stderr = e.stderr.toString()
  }
  assert.equal(status, 1)
  assert.match(stderr, /pinterest-pin\.json: targets\[0\]\.account_id: required field is missing/)
})
