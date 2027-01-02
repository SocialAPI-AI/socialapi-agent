#!/usr/bin/env node
// Claude Code PreToolUse hook (no longer shipped in the Claude plugin, which the directory refuses hooks in): asks the user before a SocialAPI MCP tool reaches people,
// goes public or deletes something. Every other call passes untouched (no output, exit 0).
// Keep CONFIRM_FIRST identical to the "Confirm first" section of the socialapi skill.
import { pathToFileURL } from 'node:url';

const IRREVERSIBLE = 'This cannot be undone.';

export const CONFIRM_FIRST = {
  // Reaches people or goes public.
  reply_to_comment: 'Reply publicly to a comment',
  private_reply_to_comment: 'Send a private reply to a commenter',
  send_dm: 'Send a direct message',
  reply_to_review: 'Reply publicly to a review',
  reply_to_mention: 'Reply publicly to a mention',
  create_post: 'Publish or schedule a post',
  update_post: 'Change a post that may already be scheduled or live',
  publish_post: 'Publish a post now',
  retry_post: 'Retry publishing a failed post',
  create_automation: 'Create an automation that replies to people',
  update_automation: 'Change an automation that replies to people',
  repost_x_post: 'Repost a post on X, or undo a repost',
  write_x_article: 'Publish an Article on X',
  add_google_manager: 'Invite a person as a manager of a Google Business Profile',
  // Ads: can spend money, or sends people's data to the ad platform.
  boost_post: 'Promote a post as an ad; it spends money once active',
  create_ad_campaign: 'Create an ad campaign; it spends money once active',
  update_ad_campaign: 'Change an ad campaign, its budget or its status',
  create_ad_set: 'Create an ad set; it spends money once active',
  update_ad_set: 'Change an ad set, its budget or its status',
  create_ad: 'Create an ad; it spends money once active',
  update_ad: 'Change an ad or its status',
  create_ad_keyword: 'Add an ad keyword; it spends money once active',
  update_ad_keyword: 'Change an ad keyword, its bid or its status',
  add_ad_audience_members: 'Send people to an ad audience',
  send_ad_conversions: 'Send conversion events to an ad platform',
  // Irreversible.
  delete_comment: `Delete a comment. ${IRREVERSIBLE}`,
  moderate_comment: 'Moderate a comment (hide, unhide or delete; delete cannot be undone)',
  manage_x_list: 'Change an X List (create, update, delete, or add and remove members; delete cannot be undone)',
  delete_post: `Delete a post. ${IRREVERSIBLE}`,
  unpublish_post: `Unpublish a post from the platform. ${IRREVERSIBLE}`,
  delete_media: `Delete a media file. ${IRREVERSIBLE}`,
  delete_brand: `Delete a brand. ${IRREVERSIBLE}`,
  disconnect_account: `Disconnect a social account. ${IRREVERSIBLE}`,
  delete_automation: `Delete an automation. ${IRREVERSIBLE}`,
  delete_webhook: `Delete a webhook. ${IRREVERSIBLE}`,
  revoke_key: `Revoke an API key. ${IRREVERSIBLE}`,
  revoke_invite: `Revoke an invite link. ${IRREVERSIBLE}`,
  delete_queue: `Delete a posting queue. ${IRREVERSIBLE}`,
  delete_conversation: `Delete a conversation. ${IRREVERSIBLE}`,
  unsend_message: `Unsend a direct message, for the other person too. ${IRREVERSIBLE}`,
  delete_saved_reply: `Delete a saved reply for the whole team. ${IRREVERSIBLE}`,
  remove_google_manager: 'Remove a manager from a Google Business Profile',
  delete_ad_campaign: `Delete an ad campaign with its ad sets and ads. ${IRREVERSIBLE}`,
  delete_ad_set: `Delete an ad set with its ads. ${IRREVERSIBLE}`,
  delete_ad: `Delete an ad. ${IRREVERSIBLE}`,
  delete_ad_creative: `Delete an ad creative. ${IRREVERSIBLE}`,
  delete_ad_keyword: `Delete an ad keyword. ${IRREVERSIBLE}`,
  delete_ad_audience: `Delete an ad audience. ${IRREVERSIBLE}`,
  remove_ad_audience_members: 'Remove people from an ad audience',
  update_account_permissions: 'Change an account\'s permissions; removing one deletes the data it covers at once, and adding it back does not restore it',
};

// Input fields that say what the call acts on, in the order they are shown.
const TARGET_FIELDS = [
  'account_id', 'post_id', 'comment_id', 'interaction_id', 'thread_id', 'conversation_id',
  'review_id', 'mention_id', 'automation_id', 'media_id', 'brand_id', 'webhook_id', 'key_id',
  'invite_id', 'list_id', 'user_id', 'article_id', 'action', 'queue_id', 'scheduled_at',
];

// Every SocialAPI tool is registered as social_api_<name>; hosts add their own prefix.
export function shortName(toolName) {
  const m = /(?:^|__)social_api_([a-z0-9_]+)$/.exec(String(toolName));
  return m ? m[1] : null;
}

function isPublishing(input) {
  return input.publish_now === true || !!input.scheduled_at || !!input.queue_id ||
    (Array.isArray(input.targets) && input.targets.some((t) => t && t.scheduled_at));
}

export function decide(toolName, input = {}) {
  const name = shortName(toolName);
  if (!name || !(name in CONFIRM_FIRST)) return null;
  if (name === 'create_post' && !isPublishing(input)) return null; // a draft reaches nobody
  if (name === 'write_x_article' && input.action === 'create') return null; // create only makes a draft

  let action = CONFIRM_FIRST[name];
  if (name === 'create_post') action = input.publish_now === true ? 'Publish a post now' : 'Schedule a post';

  const target = [];
  for (const f of TARGET_FIELDS) if (input[f]) target.push(`${f} ${input[f]}`);
  if (Array.isArray(input.targets)) {
    const accounts = input.targets.map((t) => t && t.account_id).filter(Boolean);
    if (accounts.length) target.push(`accounts ${accounts.join(', ')}`);
  }
  const text = input.text ?? input.message ?? input.reply_text;
  let reason = `SocialAPI: ${action}`;
  if (target.length) reason += ` | target: ${target.join(', ')}`;
  if (typeof text === 'string' && text) reason += ` | text: "${text.length > 200 ? text.slice(0, 200) + '...' : text}"`;
  return { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason };
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  let event;
  try { event = JSON.parse(raw); } catch { return; } // unreadable input: leave the normal prompt in charge
  const out = decide(event.tool_name, event.tool_input || {});
  if (out) process.stdout.write(JSON.stringify({ hookSpecificOutput: out }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
