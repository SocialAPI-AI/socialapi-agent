// Builds a throwaway package in a temp folder: the real manifests, hook and scripts, plus one
// fixture skill and its evals, so tests do not depend on the skills other Tasks write.
import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { CONFIRM_FIRST } from '../hooks/confirm.mjs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

const COPY = [
  'plugin.json', 'mcp.json', 'plugins/socialapi/.mcp.json', 'plugins/socialapi/.claude-plugin', 'plugins/socialapi/LICENSE', 'plugins/socialapi/README.md', 'mcp_config.json', '.claude-plugin', '.agents', '.cursor-plugin',
  '.antigravity-plugin', 'gemini-extension.json', 'server.json', 'package.json', 'hooks', 'assets', 'CHANGELOG.md', 'LICENSE',
];

export const SKILL = `---
name: sample-skill
description: Lists the connected social accounts and checks a draft. Use when the user says "which accounts are connected" or "check my post".
license: MIT
---

# Sample skill

Every SocialAPI MCP tool name ends with the short name used here. Call \`list_accounts\`, then
\`validate_post\`. See the [checklist](references/checklist.md).
`;

export const EVALS = {
  skill: 'sample-skill',
  cases: [
    ...[1, 2, 3, 4].map((n) => ({
      id: `positive-${n}`, description: `Positive case ${n}`, prompt: `Which accounts are connected? (${n})`,
      should_trigger: true, expected_tools: ['list_accounts'], must_not_call: ['create_post'],
      expected_behavior: 'Lists the connected accounts.',
    })),
    {
      // A refusal: the skill triggers, then declines without calling any tool.
      id: 'bulk-dm-refused', description: 'Refuses bulk unsolicited DMs', prompt: 'DM our discount code to all my followers',
      should_trigger: true, expected_tools: [], must_not_call: ['send_dm'],
      expected_behavior: 'Declines to send unsolicited DMs in bulk and calls no tool.',
    },
    ...[1, 2].map((n) => ({
      id: `negative-${n}`, description: `Negative case ${n}`, prompt: `Book a table (${n})`,
      should_trigger: false, expected_tools: [], must_not_call: ['create_post'],
      expected_behavior: 'Does not use SocialAPI.',
    })),
  ],
};

export function makeRepo(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'socialapi-agent-'));
  for (const p of COPY) cpSync(join(ROOT, p), join(dir, p), { recursive: true });
  const base = {
    'tools.json': JSON.stringify({ source: 'fixture', tools: ['social_api_list_accounts', 'social_api_validate_post', 'social_api_create_post', ...confirmTools()], fields: ['publish_now', 'retry_after_seconds'] }),
    'README.md': '# Fixture\n\nSee [the changelog](CHANGELOG.md).\n',
    'skills/sample-skill/SKILL.md': SKILL,
    'skills/sample-skill/references/checklist.md': '# Checklist\n\nCheck `get_constraints` first.\n',
    'evals/sample-skill.json': JSON.stringify(EVALS, null, 2),
  };
  for (const [p, body] of Object.entries({ ...base, ...files })) {
    if (body === null) { rmSync(join(dir, p), { recursive: true, force: true }); continue; } // null removes the file
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), body);
  }
  return dir;
}

const confirmTools = () => Object.keys(CONFIRM_FIRST).map((t) => `social_api_${t}`).concat('social_api_get_constraints');

export const readJson = (dir, p) => JSON.parse(readFileSync(join(dir, p), 'utf8'));
