#!/usr/bin/env node
// Writes tools.json: every MCP tool the API registers with addTool in api/mcp/tools_*.go on origin/main,
// plus the API's JSON field names that start with a tool verb (publish_now, like_count), which the
// tool-name check must not mistake for tools.
// Usage: node scripts/snapshot-tools.mjs <api repo folder>   (run `git -C <folder> fetch origin` first)
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// The verbs C7 treats as the start of a tool name.
export const VERB = '(list|get|create|update|delete|reply|send|publish|unpublish|retry|validate|verify|connect|disconnect|moderate|hide|like|private_reply|revoke|search)_';

// Each registration is addTool(server, &mcp.Tool{ Name: "social_api_..." ... }).
export function toolNames(goSource) {
  const names = [...goSource.matchAll(/\baddTool\(\s*\w+,\s*&mcp\.Tool\{\s*Name:\s*"([^"]+)"/g)].map((m) => m[1]);
  const calls = (goSource.match(/\baddTool\(\s*\w+,/g) || []).length;
  if (names.length !== calls) throw new Error(`found ${names.length} tool names for ${calls} addTool calls; update the pattern in this script`);
  return names;
}

function main(api) {
  const git = (...args) => execFileSync('git', ['-C', api, ...args], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const commit = git('rev-parse', '--short', 'origin/main').trim();
  const files = git('ls-tree', '--name-only', 'origin/main', 'api/mcp/').split('\n')
    .filter((f) => /\/tools_[^/]+\.go$/.test(f) && !f.endsWith('_test.go'));
  const tools = files.flatMap((f) => toolNames(git('show', `origin/main:${f}`))).sort();
  if (!tools.length) throw new Error('no tools found under api/mcp on origin/main');
  const tags = git('grep', '-hoE', `json:"${VERB}[a-z0-9_]*`, 'origin/main', '--', 'api/', ':!*_test.go');
  const fields = [...new Set(tags.split('\n').filter(Boolean).map((t) => t.slice(6)))].sort();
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
