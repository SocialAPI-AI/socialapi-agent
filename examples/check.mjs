#!/usr/bin/env node
// Checks every create_post example body against the createPost request schema
// of the current SocialAPI OpenAPI spec, so the examples cannot drift from the API.
//
//   node examples/check.mjs [spec-path-or-url] [examples-dir]
//
// Node built-ins only. Exit 0: every body matches. Exit 1: at least one does not.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SPEC_URL = 'https://raw.githubusercontent.com/SocialAPI-AI/socialapi-cli/main/openapi.json'
const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

/** Returns the errors of one request body against the spec's createPost schema; [] when it matches. */
export function checkBody(spec, body) {
  const op = Object.values(spec.paths).flatMap((p) => Object.values(p)).find((o) => o.operationId === 'createPost')
  if (!op) throw new Error('the spec has no createPost operation')
  const errors = []
  walk(spec, op.requestBody.content['application/json'].schema, body, '', errors)
  return errors
}

function resolve(spec, schema) {
  while (schema.$ref) schema = schema.$ref.slice(2).split('/').reduce((node, key) => node[key], spec)
  // swag wraps a referenced field as allOf: [{$ref}] next to its description.
  if (schema.allOf) schema = Object.assign({}, ...schema.allOf.map((s) => resolve(spec, s)), { ...schema, allOf: undefined })
  return schema
}

function typeOf(value) {
  if (Array.isArray(value)) return 'array'
  if (value === null) return 'null'
  if (Number.isInteger(value)) return 'integer'
  return typeof value
}

function walk(spec, schema, value, path, errors) {
  schema = resolve(spec, schema)
  const at = path || '(body)'
  const type = typeOf(value)
  if (schema.type && schema.type !== type && !(schema.type === 'number' && type === 'integer')) {
    errors.push(`${at}: expected ${schema.type}`)
    return
  }
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${at}: ${JSON.stringify(value)} is not one of ${schema.enum.join(', ')}`)
  if (schema.format === 'date-time' && !(RFC3339.test(value) && !Number.isNaN(Date.parse(value)))) {
    errors.push(`${at}: ${JSON.stringify(value)} is not an RFC 3339 date-time`)
  }
  if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${at}: below the minimum ${schema.minimum}`)
  if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${at}: above the maximum ${schema.maximum}`)
  if (type === 'array' && schema.items) value.forEach((item, i) => walk(spec, schema.items, item, `${path}[${i}]`, errors))
  if (type !== 'object') return
  const prefix = path ? `${path}.` : ''
  for (const key of schema.required ?? []) if (!(key in value)) errors.push(`${prefix}${key}: required field is missing`)
  for (const [key, child] of Object.entries(value)) {
    const known = schema.properties?.[key]
    if (known) walk(spec, known, child, prefix + key, errors)
    else if (typeof schema.additionalProperties === 'object') walk(spec, schema.additionalProperties, child, prefix + key, errors)
    // An unknown field is silently dropped by the API, so an example using one has drifted.
    else if (schema.properties) errors.push(`${prefix}${key}: not a field of the API`)
  }
}

async function loadSpec(source) {
  if (!/^https?:\/\//.test(source)) return JSON.parse(readFileSync(source, 'utf8'))
  const res = await fetch(source)
  if (!res.ok) throw new Error(`GET ${source}: HTTP ${res.status}`)
  return res.json()
}

async function main() {
  const [source = SPEC_URL, dir = fileURLToPath(new URL('posts/', import.meta.url))] = process.argv.slice(2)
  const spec = await loadSpec(source)
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
  if (files.length === 0) throw new Error(`no example bodies in ${dir}`)
  let failed = 0
  for (const file of files) {
    let errors
    try {
      errors = checkBody(spec, JSON.parse(readFileSync(join(dir, file), 'utf8')))
    } catch (e) {
      errors = [e.message]
    }
    for (const error of errors) console.error(`${file}: ${error}`)
    if (errors.length) failed++
  }
  console.log(`${files.length - failed}/${files.length} example bodies match createPost in ${source}`)
  process.exitCode = failed ? 1 : 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
}
