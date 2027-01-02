import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('../hooks/confirm.mjs', import.meta.url));

function run(tool_name, tool_input = {}) {
  const r = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name, tool_input }),
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput : null;
}

function assertAsk(out, ...mustMention) {
  assert.ok(out, 'expected an ask decision');
  assert.equal(out.hookEventName, 'PreToolUse');
  assert.equal(out.permissionDecision, 'ask');
  for (const s of mustMention) assert.match(out.permissionDecisionReason, new RegExp(s));
}

test('create_post with publish_now asks', () => {
  assertAsk(run('mcp__plugin_socialapi_socialapi__social_api_create_post', { text: 'Hello world', publish_now: true, targets: [{ account_id: 'acc_1' }] }), 'Publish', 'Hello world', 'acc_1');
});

test('create_post with scheduled_at asks and names the time', () => {
  assertAsk(run('mcp__socialapi__social_api_create_post', { text: 'Later', scheduled_at: '2026-12-24T09:00:00Z' }), 'Schedule', '2026-12-24T09:00:00Z');
});

test('create_post with scheduled_at on a target asks', () => {
  assertAsk(run('mcp__socialapi__social_api_create_post', { text: 'Per target', targets: [{ account_id: 'a1', scheduled_at: '2026-12-24T09:00:00Z' }] }), 'Schedule', 'a1');
});

test('create_post into a queue asks, since it publishes at a time the server picks', () => {
  assertAsk(run('mcp__socialapi__social_api_create_post', { text: 'Queued', queue_id: 'default' }), 'queue_id default');
});

test('create_post draft passes untouched', () => {
  assert.equal(run('mcp__socialapi__social_api_create_post', { text: 'Draft only' }), null);
  assert.equal(run('mcp__socialapi__social_api_create_post', { text: 'Draft', publish_now: false }), null);
});

test('send_dm asks and names the conversation', () => {
  assertAsk(run('mcp__claude_ai_SocialAPI__social_api_send_dm', { account_id: 'acc_9', thread_id: 'th_7', text: 'Hi there' }), 'direct message', 'th_7', 'Hi there');
});

test('delete_post asks and says it cannot be undone', () => {
  assertAsk(run('social_api_delete_post', { post_id: 'post_42' }), 'Delete', 'post_42', 'cannot be undone');
});

test('update_post always asks, since the hook cannot see whether the post is live', () => {
  assertAsk(run('mcp__socialapi__social_api_update_post', { post_id: 'post_5', text: 'New text' }), 'post_5', 'New text');
  assertAsk(run('mcp__socialapi__social_api_update_post', { post_id: 'post_5' }), 'post_5');
});

test('delete_queue and update_account_permissions ask', () => {
  assertAsk(run('mcp__socialapi__social_api_delete_queue', { queue_id: 'q_1' }), 'q_1', 'cannot be undone');
  assertAsk(run('mcp__socialapi__social_api_update_account_permissions', { account_id: 'acc_3' }), 'acc_3', 'deletes');
});

test('repost_x_post asks and names the post', () => {
  assertAsk(run('mcp__socialapi__social_api_repost_x_post', { account_id: 'acc_1', action: 'repost', post_id: '1900' }), 'Repost', 'acc_1', '1900');
});

test('write_x_article asks to publish, and for a missing or unknown action', () => {
  assertAsk(run('mcp__socialapi__social_api_write_x_article', { account_id: 'acc_1', action: 'publish', article_id: 'art_8' }), 'Publish', 'art_8');
  assertAsk(run('mcp__socialapi__social_api_write_x_article', { account_id: 'acc_1' }));
  assertAsk(run('mcp__socialapi__social_api_write_x_article', { account_id: 'acc_1', action: 'other' }));
});

test('write_x_article create passes untouched, since it only makes a draft', () => {
  assert.equal(run('mcp__socialapi__social_api_write_x_article', { account_id: 'acc_1', action: 'create', article: { title: 'Draft' } }), null);
});

test('manage_x_list asks for every action and says delete cannot be undone', () => {
  assertAsk(run('mcp__socialapi__social_api_manage_x_list', { account_id: 'acc_1', action: 'delete', list_id: 'l_4' }), 'List', 'cannot be undone', 'action delete', 'l_4');
  assertAsk(run('mcp__socialapi__social_api_manage_x_list', { account_id: 'acc_1', action: 'add_member', list_id: 'l_4', user_id: 'u_6' }), 'l_4', 'u_6');
});

test('apply_automation_scan asks and names the Scan and the count it applies', () => {
  assertAsk(run('mcp__socialapi__social_api_apply_automation_scan', { automation_id: 'aut_1', scan_id: 'asc_2', expected_count: 37 }), 'Scan', 'aut_1', 'asc_2', 'expected_count 37');
});

test('the Scan preview, its reads, stop and undo pass untouched', () => {
  for (const name of ['create_automation_scan', 'get_automation_scan', 'stop_automation_scan', 'undo_automation_scan', 'undo_automation_firing', 'preview_automation', 'get_automation_capabilities']) {
    assert.equal(run(`mcp__socialapi__social_api_${name}`, { automation_id: 'aut_1', scan_id: 'asc_2' }), null, name);
  }
});

test('reads and checks pass untouched', () => {
  assert.equal(run('mcp__socialapi__social_api_list_accounts'), null);
  assert.equal(run('mcp__socialapi__social_api_validate_post', { text: 'x', publish_now: true }), null);
  assert.equal(run('mcp__socialapi__social_api_get_constraints'), null);
});

test('tools of other servers pass untouched', () => {
  assert.equal(run('mcp__other__delete_post', { post_id: '1' }), null);
  assert.equal(run('Bash', { command: 'ls' }), null);
});

test('every confirm-first tool asks', async () => {
  const { CONFIRM_FIRST } = await import('../hooks/confirm.mjs');
  for (const name of Object.keys(CONFIRM_FIRST)) {
    const input = name === 'create_post' ? { publish_now: true } : {};
    assertAsk(run(`mcp__socialapi__social_api_${name}`, input));
  }
});

test('bad stdin passes untouched instead of failing', () => {
  const r = spawnSync(process.execPath, [hook], { input: 'not json', encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});
