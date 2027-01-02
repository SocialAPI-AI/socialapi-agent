import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { check } from '../scripts/check.mjs';
import { makeRepo, SKILL, EVALS, ROOT } from './helpers.mjs';

const errorsMatching = (dir, re) => check(dir).filter((e) => re.test(e));

function assertFails(dir, re) {
  const errors = check(dir);
  assert.ok(errors.some((e) => re.test(e)), `expected an error matching ${re}, got:\n${errors.join('\n')}`);
}

test('the good fixture passes', () => {
  assert.deepEqual(check(makeRepo()), []);
});

test('the repo itself passes', () => {
  assert.deepEqual(check(ROOT), []);
});

test('bad skill name fails', () => {
  assertFails(makeRepo({ 'skills/sample-skill/SKILL.md': SKILL.replace('name: sample-skill', 'name: Sample_Skill') }), /name/);
  assertFails(makeRepo({ 'skills/sample-skill/SKILL.md': SKILL.replace('name: sample-skill', 'name: other-skill') }), /folder/);
});

test('over-long description fails', () => {
  const long = `description: ${'Lists accounts. '.repeat(70)}Use when the user asks.`;
  assertFails(makeRepo({ 'skills/sample-skill/SKILL.md': SKILL.replace(/description: .*/, long) }), /description.*1024/);
});

test('missing license and too many lines fail', () => {
  assertFails(makeRepo({ 'skills/sample-skill/SKILL.md': SKILL.replace('license: MIT\n', '') }), /license/);
  assertFails(makeRepo({ 'skills/sample-skill/SKILL.md': SKILL + 'line\n'.repeat(500) }), /500 lines/);
});

test('missing eval file fails', () => {
  assertFails(makeRepo({ 'evals/sample-skill.json': null }), /evals\/sample-skill\.json/);
});

test('eval file that breaks C5 fails', () => {
  const tooFew = { ...EVALS, cases: EVALS.cases.slice(2) }; // 3 true cases left

  assertFails(makeRepo({ 'evals/sample-skill.json': JSON.stringify(tooFew) }), /should_trigger true/);
  const badId = { ...EVALS, cases: EVALS.cases.map((c, i) => (i ? c : { ...c, id: 'Bad Id' })) };
  assertFails(makeRepo({ 'evals/sample-skill.json': JSON.stringify(badId) }), /id/);
  const wrongSkill = { ...EVALS, skill: 'other' };
  assertFails(makeRepo({ 'evals/sample-skill.json': JSON.stringify(wrongSkill) }), /skill/);
});

test('broken internal link fails', () => {
  assertFails(makeRepo({ 'README.md': '# Fixture\n\n[gone](docs/missing.md)\n' }), /missing\.md/);
  assertFails(makeRepo({ 'skills/sample-skill/references/checklist.md': null }), /checklist\.md/);
});

test('JSON that does not parse fails', () => {
  assertFails(makeRepo({ 'evals/extra.json': '{ nope' }), /extra\.json/);
});

test('mismatched manifest versions fail', () => {
  const dir = makeRepo();
  const p = join(dir, 'gemini-extension.json');
  writeFileSync(p, readFileSync(p, 'utf8').replace(/"version": "[^"]+"/, '"version": "1.0.9"'));
  assertFails(dir, /gemini-extension\.json.*version/);
});

test('a credential in a manifest fails', () => {
  const dir = makeRepo();
  const p = join(dir, 'plugins/socialapi/.mcp.json');
  const j = JSON.parse(readFileSync(p, 'utf8'));
  j.mcpServers.socialapi.headers = { Authorization: 'Bearer sk_live_x' };
  writeFileSync(p, JSON.stringify(j));
  assertFails(dir, /\.mcp\.json.*(credential|headers)/);
});

test('unknown tool name fails, field names do not', () => {
  const body = SKILL.replace('`validate_post`', '`validate_posts`');
  assertFails(makeRepo({ 'skills/sample-skill/SKILL.md': body }), /validate_posts/);
  const fields = SKILL.replace('`validate_post`', '`account_id`, `publish_now` and `retry_after_seconds`');
  assert.deepEqual(errorsMatching(makeRepo({ 'skills/sample-skill/SKILL.md': fields }), /tool/), []);
});

test('a true case with no expected tools (a refusal) is valid C5', () => {
  const refusal = EVALS.cases.find((c) => c.id === 'bulk-dm-refused');
  assert.deepEqual(refusal.expected_tools, []);
  assert.equal(refusal.should_trigger, true);
  assert.deepEqual(check(makeRepo()), []);
});

test('the socialapi skill must list every tool the hook confirms', () => {
  const core = SKILL.replace(/sample-skill/g, 'socialapi') + '\n## Confirm first\n\n`send_dm`, `delete_post`.\n\n## Next\n';
  const evals = JSON.stringify({ ...EVALS, skill: 'socialapi' });
  assertFails(makeRepo({ 'skills/socialapi/SKILL.md': core, 'evals/socialapi.json': evals }), /Confirm first.*reply_to_comment/);
});

test('Antigravity mcp_config.json must point at the SocialAPI server', () => {
  assertFails(makeRepo({ 'mcp_config.json': null }), /mcp_config\.json/);
  assertFails(makeRepo({ 'mcp_config.json': '{"mcpServers":{"socialapi":{"url":"https://example.com/mcp"}}}' }), /mcp_config\.json.*url/);
});

test('server.json, the MCP Registry entry, is checked', () => {
  const server = JSON.parse(readFileSync(join(ROOT, 'server.json'), 'utf8'));
  const withServer = (change) => makeRepo({ 'server.json': JSON.stringify({ ...server, ...change }) });
  const remote = { type: 'streamable-http', url: 'https://api.social-api.ai/mcp' };
  assertFails(makeRepo({ 'server.json': null }), /server\.json: missing/);
  assertFails(withServer({ name: 'io.github.someone/socialapi' }), /server\.json: name must be ai\.social-api\/socialapi/);
  assertFails(withServer({ remotes: undefined }), /server\.json: remotes/);
  assertFails(withServer({ remotes: [{ ...remote, url: 'https://example.com/mcp' }] }), /server\.json: remotes/);
  assertFails(withServer({ remotes: [{ ...remote, type: 'sse' }] }), /server\.json: remotes/);
  assertFails(withServer({ remotes: [remote, { ...remote, url: 'https://example.com/mcp' }] }), /server\.json: remotes/);
  assertFails(withServer({ packages: [] }), /server\.json: packages/);
  assertFails(withServer({ description: 'x'.repeat(101) }), /server\.json: description/);
  assertFails(withServer({ description: undefined }), /server\.json: description/);
  assert.deepEqual(check(withServer({ description: 'x'.repeat(100) })), []);
  for (const version of ['2.0', 'v2.0.0', '^2.0.0', '2.0.x', undefined]) assertFails(withServer({ version }), /server\.json: version/);
  assert.deepEqual(check(withServer({ version: '2.10.3' })), []);
});

test('package.json is the DeepSeek Harness package (C8)', () => {
  const p = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.equal(p.name, 'socialapi-agent');
  assert.equal(p.private, true);
  assert.equal(p.type, 'module');
  assert.equal(p.main, 'plugins/dsh-socialapi/index.js');
  assert.deepEqual(p.dsh, { bundle: { patch: './plugins/dsh-socialapi/cordis.patch.yml' } });
  assert.ok(p.keywords.includes('dsh-plugin'));
  assert.equal(p.dependencies, undefined);
});

test('an em dash in a skill or an eval fails (public text)', () => {
  assertFails(makeRepo({ 'skills/sample-skill/SKILL.md': SKILL + '\nFollowers \u2014 recorded once a day.\n' }), /SKILL\.md.*em dash/);
  assertFails(makeRepo({ 'skills/sample-skill/references/checklist.md': '# Checklist\n\nA \u2014 B\n' }), /checklist\.md.*em dash/);
  const dashed = { ...EVALS, cases: EVALS.cases.map((c, i) => (i ? c : { ...c, expected_behavior: 'Lists \u2014 accounts.' })) };
  assertFails(makeRepo({ 'evals/sample-skill.json': JSON.stringify(dashed) }), /sample-skill\.json.*em dash/);
});
