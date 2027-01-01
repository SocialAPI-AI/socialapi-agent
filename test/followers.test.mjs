// The skills describe social_api_get_followers_analytics with the field names of the API contract
// GET /v1/analytics/followers, so an agent reads the figures the tool returns and nothing else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.mjs';

const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const SKILLS = 'plugins/socialapi/skills';
const REPORT = `${SKILLS}/performance-report/SKILL.md`;
const MAIN = `${SKILLS}/socialapi/SKILL.md`;
const TOOLS = `${SKILLS}/socialapi/references/tools.md`;
const PLATFORMS = `${SKILLS}/socialapi/references/platforms.md`;
const REASONS = ['not_supported', 'history_not_allowed', 'opt_in_required', 'permission_missing', 'no_reading_yet'];

function assertNames(file, names) {
  const text = read(file);
  const missing = names.filter((n) => !text.includes(n));
  assert.deepEqual(missing, [], `${file} does not name ${missing.join(', ')}`);
}

test('tools.json lists social_api_get_followers_analytics in sorted order', () => {
  const { tools } = JSON.parse(read('tools.json'));
  assert.ok(tools.includes('social_api_get_followers_analytics'));
  assert.deepEqual(tools, [...tools].sort());
});

test('the performance report reads the follower figures of the tool', () => {
  assertNames(REPORT, [
    '`get_followers_analytics`', '`change_from`', '`coverage.subjects_counted`', '`coverage.subjects_total`',
    '`gained`', '`lost`', '`unavailable_reason`', '`rounded`', '`day_tz`', '`mixed`', '`page_id`',
    '`accounts_excluded`', '`change_percent`', '`followers_day`', ...REASONS.map((r) => `\`${r}\``),
  ]);
  const text = read(REPORT);
  assert.match(text, /never (as|write) 0|never as a 0|never 0/i, 'a row without a figure is never reported as 0');
  assert.match(text, /may not add up to the change/, 'gained and lost may not add up to the change');
});

test('the socialapi skill and its references name the tool and the X switch', () => {
  for (const f of [MAIN, TOOLS, PLATFORMS]) assertNames(f, ['get_followers_analytics']);
  for (const f of [MAIN, TOOLS, PLATFORMS]) assertNames(f, ['follower_history_enabled']);
  for (const f of [MAIN, TOOLS, PLATFORMS]) assertNames(f, ["SocialAPI's own Page ID"]);
  assertNames(TOOLS, REASONS.map((r) => `\`${r}\``));
  assertNames(PLATFORMS, ['Pinterest', 'YouTube', '1,000', '2 years', '$0.01', '$0.30']);
  for (const f of [MAIN, TOOLS, PLATFORMS]) assert.match(read(f), /ask(s)? the user before turning on/i, `${f} says to ask before turning on X follower history`);
});

test('the performance-report evals have a case with follower figures and an account without one', () => {
  const { cases } = JSON.parse(read('evals/performance-report.json'));
  const c = cases.find((x) => x.should_trigger && x.expected_tools?.includes('get_followers_analytics') && /unavailable_reason/.test(x.expected_behavior));
  assert.ok(c, 'no case expects get_followers_analytics and names an account without a figure (unavailable_reason)');
});

test('the references say TikTok gained and lost are for Business Accounts, ad accounts have no row, App Store Connect is not_supported', () => {
  for (const f of [TOOLS, PLATFORMS, REPORT]) {
    const text = read(f);
    assert.match(text, /TikTok Business Accounts only/, `${f}: TikTok gained and lost for Business Accounts only`);
    assert.match(text, /ad accounts \(Meta Ads, Google Ads, TikTok Ads\) have no row/i, `${f}: ad accounts have no row`);
    assert.match(text, /`not_supported`[^\n]*App Store Connect/, `${f}: App Store Connect among not_supported`);
  }
  assert.match(read(TOOLS), /`metric`[^\n]*absent on `not_supported` and `history_not_allowed` rows/);
  assert.match(read(TOOLS), /`day_tz`[^\n]*absent without `followers`/);
});
