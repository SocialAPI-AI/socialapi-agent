import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from '../scripts/build.mjs';
import { readZip } from '../scripts/zip.mjs';
import { makeRepo } from './helpers.mjs';

const { version: VERSION } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const CHANGELOG = '# Changelog\n\n## [1.1.0] - 2026-12-09\n\n- Ten new skills.\n- Safer confirmations.\n\n## [1.0.7]\n\n- Old notes.\n';
const dir = makeRepo({ 'CHANGELOG.md': CHANGELOG });
const out = build(dir);
const chatgpt = readZip(readFileSync(out.chatgpt));
const claude = readZip(readFileSync(out.claude));
const top = (zip) => [...new Set([...zip.keys()].map((n) => n.split('/')[0]))].sort();

test('writes both zips named with the version', () => {
  assert.equal(out.claude, join(dir, 'dist', `socialapi-claude-${VERSION}.zip`));
  assert.equal(out.chatgpt, join(dir, 'dist', `socialapi-chatgpt-app-${VERSION}.zip`));
});

test('ChatGPT zip has the 1.0.7 layout', () => {
  assert.deepEqual(top(chatgpt), ['.codex-plugin', '.mcp.json', 'assets', 'skills']);
  for (const f of ['.codex-plugin/plugin.json', 'assets/icon.png', 'assets/logo.png', 'skills/sample-skill/SKILL.md', 'skills/sample-skill/references/checklist.md']) {
    assert.ok(chatgpt.has(f), f);
  }
  assert.deepEqual(JSON.parse(chatgpt.get('.mcp.json')), { mcpServers: { socialapi: { url: 'https://api.social-api.ai/mcp' } } });
});

test('ChatGPT plugin.json keeps the 1.0.7 keys and identity', () => {
  const p = JSON.parse(chatgpt.get('.codex-plugin/plugin.json'));
  // Keys of .codex-plugin/plugin.json in app-69bdb48834e88191bd584cf922fee98f-1.0.7.zip, in order.
  assert.deepEqual(Object.keys(p), ['author', 'description', 'keywords', 'interface', 'mcpServers', 'name', 'skills', 'version', 'extensions']);
  assert.equal(p.name, 'app-69bdb48834e88191bd584cf922fee98f');
  assert.equal(p.version, VERSION);
  assert.equal(p.interface.displayName, 'Post Schedule DMs by SocialAPI');
  assert.equal(p.interface.brandColor, '#199E4F');
  assert.equal(p.mcpServers, './.mcp.json');
  assert.equal(p.skills, './skills');
  assert.ok(p.keywords.includes('reply to app store reviews'));
});

test('review test cases come from evals and release notes from the changelog', () => {
  const ext = JSON.parse(chatgpt.get('.codex-plugin/plugin.json')).extensions['com.openai'];
  const { positive, negative } = ext.review.test_cases;
  assert.equal(positive.length, 4); // the refusal case, with no expected tools, is left out
  assert.ok(positive.every((c) => c.tools_triggered));
  assert.equal(negative.length, 2); // nor is it counted as a negative case
  assert.deepEqual(positive[0], {
    description: 'Positive case 1',
    prompt: 'Which accounts are connected? (1)',
    tools_triggered: 'social_api_list_accounts',
    expected_behavior: 'Lists the connected accounts.',
  });
  assert.deepEqual(negative[0], { description: 'Negative case 1', prompt: 'Book a table (1)' });
  assert.match(ext.review.demo_recording_url, /^https:\/\//);
  assert.equal(ext.publication.release_notes, 'Ten new skills. Safer confirmations.');
});

test('Claude zip is the Claude Code plugin', () => {
  for (const f of ['.claude-plugin/plugin.json', '.claude-plugin/icon.png', '.mcp.json', 'skills/sample-skill/SKILL.md', 'README.md', 'LICENSE']) {
    assert.ok(claude.has(f), f);
  }
  // The plugin directory refuses hooks, scripts and package files from unverified publishers.
  for (const f of claude.keys()) assert.ok(!/^(hooks|scripts|assets)\/|package|marketplace/.test(f), f);
  assert.equal(JSON.parse(claude.get('.claude-plugin/plugin.json')).version, VERSION);
});
