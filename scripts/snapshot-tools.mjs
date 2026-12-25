#!/usr/bin/env node
// Writes tools.json: every MCP tool the API registers with addTool or platformTool in api/mcp/tools_*.go on origin/main,
// plus the API's field names that start with a tool verb, which the tool-name check must not mistake
// for tools: json struct tags (publish_now) and whole double-quoted literals such as the platform_data
// map keys (reply_control, publish_at).
// Usage: node scripts/snapshot-tools.mjs <api repo folder>   (run `git -C <folder> fetch origin` first)
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// The verbs C7 treats as the start of a tool name.
export const VERB = '(list|get|create|update|delete|reply|send|publish|unpublish|retry|validate|verify|connect|disconnect|moderate|hide|like|private_reply|revoke|search)_';

// Each registration is addTool(server, &mcp.Tool{ Name: "social_api_...", ... }) or platformTool(server, "social_api_...", ...).
export function toolNames(goSource) {
  const names = [...goSource.matchAll(/\b(?:addTool\(\s*\w+,\s*&mcp\.Tool\{\s*Name:|platformTool\(\s*\w+,)\s*"([^"]+)"\s*,/g)].map((m) => m[1]);
  const calls = (goSource.match(/\b(?:addTool|platformTool)\(\s*\w+,/g) || []).length;
  if (names.length !== calls) throw new Error(`found ${names.length} tool names for ${calls} addTool and platformTool calls; update the pattern in this script`);
  return names;
}

// VERB holds a group of its own, so the tag name is group 1 and the literal is group 3.
const FIELD = new RegExp(`json:"(${VERB}[a-z0-9_]*)|"(${VERB}[a-z0-9_]*)"`, 'g');

// Field names in Go source: json:"name..." struct tags, and literals that are exactly "name".
export function fieldNames(goSource) {
  return [...new Set([...goSource.matchAll(FIELD)].map((m) => m[1] || m[3]))].sort();
}

function main(api) {
  const git = (...args) => execFileSync('git', ['-C', api, ...args], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const commit = git('rev-parse', '--short', 'origin/main').trim();
  const files = git('ls-tree', '--name-only', 'origin/main', 'api/mcp/').split('\n')
    .filter((f) => /\/tools_[^/]+\.go$/.test(f) && !f.endsWith('_test.go'));
  const tools = files.flatMap((f) => toolNames(git('show', `origin/main:${f}`))).sort();
  if (!tools.length) throw new Error('no tools found under api/mcp on origin/main');
  const fields = fieldNames(git('grep', '-hE', `"${VERB}`, 'origin/main', '--', 'api/', ':!*_test.go'));
  writeFileSync('tools.json', JSON.stringify({ source: `api origin/main ${commit}`, tools, fields }, null, 2) + '\n');
  console.log(`tools.json: ${tools.length} tools from api origin/main ${commit}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) {
    console.error('usage: node scripts/snapshot-tools.mjs <api repo folder>');
    process.exit(2);
  }
  main(process.argv[2]);
}
