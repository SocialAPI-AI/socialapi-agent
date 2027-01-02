---
name: comment-automations
description: Sets up and monitors SocialAPI Automations on every platform that has them (Instagram, Facebook, Threads, TikTok, X, YouTube, LinkedIn Pages, Bluesky, WhatsApp, Telegram, Zalo). Builds comment-to-DM lead magnets ("comment LINK to get it"), keyword auto-replies to comments and DMs, spam and link filters that hide, delete or like comments, follow-gated links on Instagram and once-per-person rules. Runs a Scan to act on comments already on a post, with a preview and the user's yes first. Checks how each run went, undoes hides, and pauses, edits or deletes Automations. Refuses bulk unsolicited DMs. Use when the user says "auto reply", "automation", "comment to DM", "send the link to everyone who comments", "keyword reply", "hide spam comments", "delete comments with links", "clean up the comments on my post", "follow to unlock", "lead magnet", "DM people who comment", "is my automation working", or wants replies to go out without them.
license: MIT
---

# Comment and DM Automations

Every SocialAPI MCP tool name ends with the short name used in this skill, such as `list_automations`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without SocialAPI MCP tools but with a shell, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide. The socialapi skill's tools reference holds the full Automation format (steps, Filters, Actions, buttons, Scans) and every response shape: follow it for every call.

Never invent an account, a post, a run or a number. Report only what the tools return.

## Confirm first

An Automation acts on people's comments and messages on the user's behalf, with no one checking each one. Make these calls only after the user has said yes, right now:

- `create_automation`: to the account, trigger, Filters, posts, every Action, every text it can send, buttons and links, `once_per_person`, and the cost per run.
- `update_automation`: to the exact change, including pausing and resuming.
- `apply_automation_scan`: to the Scan's counts (section 6). Deleting a comment cannot be undone.
- `delete_automation`: name what disappears (the Automation and its whole run history, and buttons it already sent stop working) and wait for yes.

Reads, `preview_automation` and `create_automation_scan` (a Scan preview) change nothing and need no confirmation. `stop_automation_scan`, `undo_automation_scan` and `undo_automation_firing` only stop or take back: say what they do, then call them when the user asks.

## What an Automation can and cannot do

- It reacts only to people who comment on the account's posts or message the account. The account's own comments and messages never trigger it.
- At most 50 Automations per account, 10 steps each, 10 Filters per step.
- What it can do depends on the platform and on the account. **Read `get_automation_capabilities` with the `account_id` before you propose anything**, and propose only what it lists as `available`. An unavailable entry carries a `reason`: `platform_unsupported` (the platform has no such feature), `platform_policy` (the platform's own rules forbid doing it automatically), `needs_setup` (finish the account's setup first, such as turning on real-time events on X) or `not_enabled` (not open to this SocialAPI account yet). Say the reason in plain words and offer what is available instead.
- An Action can carry a `note`: `within_7_days` (a private reply only within 7 days of the comment), `facebook_login_only` (not on an Instagram account connected with Instagram Login), `top_level_only` (only comments on the post itself, not replies), `others_only` (not the account's own comments), `own_threads_only` (only in threads the account started), `inside_reply_window` (only while the platform's messaging window is open), `daily_limit` (the platform's quota allows only a few a day).

In short, as the capabilities say today (the capabilities win when they differ):

| Platform | Comment Actions | DM Actions | Reacts |
|---|---|---|---|
| Instagram | hide, reply, private reply, delete, like (Facebook Login) | send DM, mark read, archive | at once |
| Facebook | hide, reply, private reply, delete, like | send DM, mark read, archive | at once |
| Threads | reply, hide (top-level comments) | none | at once |
| TikTok | reply, hide (others' comments), like | none | after a short delay |
| X | reply | send DM (in the reply window), mark read, archive | at once, once real-time events are on |
| YouTube | reply (a few a day), hide | none | within a few minutes |
| LinkedIn Pages | delete, like | none | within a few minutes |
| Bluesky | hide (own threads) | mark read, archive | within a few minutes |
| WhatsApp, Telegram, Zalo | none | send DM, mark read, archive | at once |

On YouTube an Automation replies to only a few comments a day per channel: when the day's room is used, replies are skipped with `platform_limit` until the next day. On LinkedIn, the Automation keeps no names or texts of the people it acted on.

**Refuse bulk unsolicited DMs.** Messaging every follower, everyone who liked a post, a list of usernames, or people who never wrote to the account is spam, breaks the platforms' rules, and no SocialAPI tool does it: a DM can only answer an existing conversation, inside its messaging window. Say so plainly, do not look for a workaround, and offer the allowed version instead: a post that invites people to comment a keyword, with a comment-to-DM Automation that sends the link to each person who does.

## 1. Get the goal

Find out, asking only for what is missing:

- the account
- the trigger: a comment, or a DM
- which comments or messages it acts on: keywords, media or links, top-level comments or replies, certain authors (Filters below)
- what it does: reply, send a private reply or DM, hide, delete, like, mark read, archive; the texts and the link if any
- which posts it covers (comment trigger only), or every post
- whether each person gets it only once (`once_per_person`, where the capabilities have it)
- whether it should also act on comments already on a post (a Scan, section 6)

## 2. Account, capabilities, posts and voice

- `list_accounts` for the account `id` and platform.
- `get_automation_capabilities` with `account_id`: check the trigger, every Filter, content kind, Action and button you plan, and the notes.
- `list_automations` with `account_id` to see what already exists. When two Automations match the same comment, only one public reply goes out (the other is skipped with `already_replied`) and the second private reply fails: point out any overlap.
- To limit it to some posts, `list_inbox_posts` for that account and use each chosen post's `id` in `post_ids` (up to 100). Leave `post_ids` out to cover every post, including future ones.
- Read `.socialapi/brand-voice/<brand-slug>.md` in the user's working folder for the account's brand (the file whose `brand_id` matches; the slug is the brand name in lowercase with hyphens) and write every text in that voice. When it is missing, say once that there is no brand voice profile yet and that the brand-voice skill can build one. On a host without files, use the profile the user saved in their project instructions, if any.

## 3. Build it

### Filters

Every Filter of a step must pass. Each can carry `negate: true`, and then passes when its test fails.

- `keyword`: `keywords`, `match` (`contains`, whole words or phrases, or `exact`), `mode` (`any`, the default, or `all`). Matching ignores case and accents.
- `content`: `kinds`, passes when the comment or message has one of them: `image`, `gif`, `sticker`, `video`, `audio`, `file`, `any_media`, `link`, `mention`, `emoji_only`, `no_text`. `link`, `mention`, `emoji_only` and `no_text` exist on every platform; the media kinds are listed per platform in the capabilities.
- `comment_level` (comment trigger): `top_level` or `reply`.
- `author`: up to 200 `usernames`, without `@`, case ignored. With `negate`, everyone except them, such as the brand's partners.
- `follows_account`: Instagram, later steps only.

### Actions

- Comment trigger, first step: `reply_comment` (public reply, 1 credit per run), `private_reply`, `hide_comment`, `delete_comment`, `like_comment`.
- DM trigger: `send_dm` (1 credit per run), `mark_read`, `archive_conversation`.
- One of each type per step. They run in this order: like, hide, public reply, private reply, DM, mark read, archive, delete. `delete_comment` cannot share a step with a hide, a public reply or a like.
- All Actions but `reply_comment` and `send_dm` are free. A skipped Action costs nothing.
- `hide_comment`, `like_comment`, `mark_read` and `archive_conversation` can be taken back (`reversible`). `delete_comment` cannot: say so whenever you propose it, and suggest hiding when the user only wants the comment out of sight.

### Patterns

**Comment-to-DM lead magnet** (comment trigger): the `start` step has a keyword Filter and a private reply carrying the link. A private reply is free, and Instagram and Facebook allow one per comment within 7 days of it. Add a public reply (action type reply_comment, 1 credit per run) only if the user wants one, such as "Sent you a DM!", so others see it works.

```json
{
  "account_id": "acc_...",
  "name": "Guide link",
  "trigger": "comment",
  "once_per_person": true,
  "steps": [{
    "key": "start",
    "filters": [{"type": "keyword", "keyword": {"keywords": ["guide"], "match": "contains"}}],
    "actions": [{"type": "private_reply", "private_reply": {"texts": ["Here is the guide: https://...", "As promised, the guide: https://..."]}}]
  }]
}
```

**Keyword auto-reply to DMs** (dm trigger): the `start` step sends a DM (action type send_dm), 1 credit per run. It answers the same person only a few times in a short time. Add `mark_read` or `archive_conversation` if the user wants handled conversations out of the way.

**Spam guard** (comment trigger): `hide_comment` or `delete_comment`, free, on comments matching the keywords the user lists, or on comments with a link (`content` with `link`) from anyone but the brand's partners (`author` with `negate`):

```json
{
  "key": "start",
  "filters": [
    {"type": "content", "content": {"kinds": ["link"]}},
    {"type": "author", "negate": true, "author": {"usernames": ["partner_one"]}}
  ],
  "actions": [{"type": "hide_comment"}]
}
```

**Thank-you like** (comment trigger, where `like_comment` is available): like every comment, or only top-level comments (`comment_level`).

**Follow-gated link** ("follow to unlock", Instagram only, comment trigger): send `follow_gate` instead of `steps`, with the keywords, the opening texts, a button title, the link texts, the not-following texts and a retry button title. The commenter gets a private reply with a button; a tap sends the link if they follow, or asks them to follow first with a button to try again. Other platforms refuse it, because they do not say who follows the account.

**Buttons and later steps:** up to 3 buttons under a private reply or DM, titles up to 20 characters, where the capabilities list them (`buttons.url`, `buttons.postback`). A url button opens a link; a postback button runs a later step, and later steps may only send DMs.

Texts:

- Write each variant following the brand voice and "Sound like a person" in the socialapi skill's writing guide. One text answers everyone, so name what the person asked for (the guide, the link), not a detail they may not have written.
- Ask for at least 5 different variants (up to 10). Public replies need them most: one text goes out only so often in a short time from an account, across all its Automations. On a busy post, public replies are spread out, and they are skipped once the texts are used up.
- A public reply uses the least recently used text. A private reply or a DM uses one at random.
- Up to 1000 characters each, or 640 when the step has buttons.
- Never promise anything the user did not give. Put a `[placeholder]` and point it out.

## 4. Preview, confirm, then create

**Preview before an Automation that hides or deletes**, and whenever the Filters are more than one keyword: call `preview_automation` with the draft (`account_id`, `trigger`, `post_ids` if any, `steps`). It reads recent comments or messages, sends nothing and costs nothing. Show the user:

- how many it read and how many matched (`read`, `matched`)
- a few matched items with their text and the Actions that would run, and a few that did not match with `failed_filter`
- when `replies_included` is false, that replies to comments were not read, although the live Automation acts on them
- posts in `posts_not_read`: preview them with a second call if they matter

Adjust the Filters until the matches look right to the user.

Then show the Automation in plain words, then the JSON:

- when it fires (account, trigger, Filters, posts, how fast it reacts on that platform)
- what it does, every text variant quoted, with buttons and links; say that a delete cannot be undone
- whether each person gets it once
- what it costs per run: free for private replies, hides, deletes, likes, mark read and archive, 1 interaction credit for a public reply or a DM

Call `create_automation` only after an explicit yes. A new Automation starts active, or paused with `status: paused` (useful to run a Scan before it goes live, or to switch it on later with `update_automation`).

## 5. Test

Ask the user to trigger it from another account: comment on a covered post, or send a DM, in a way the Filters match. Their own account never triggers it. On YouTube, LinkedIn and Bluesky it reacts within a few minutes, not at once. Then `list_automation_firings` with the `automation_id` and show each action's outcome. `waiting` is not a failure: check again later.

## 6. Act on existing comments: the Scan

An Automation reacts to new comments only. To act on comments already on a post, run a Scan. It runs the Automation's `start` step on the comments of up to 20 posts, replies included. It works on an active or a paused Automation. Check `scan` in the capabilities first: where it is false, say a Scan is not available on that platform.

1. **Preview.** `create_automation_scan` with `automation_id` and `post_ids`. It reads and plans, changes nothing on the platform and costs nothing. Call `get_automation_scan` until `status` is `ready` (it is `previewing` meanwhile).
2. **Show the counts** and wait for the user's answer: comments read (`read_count`), matched (`matched_count`), comments that get an Action (`planned_count`), the planned count per Action (`actions`), what is skipped and why (`skipped`, for example `already_handled` for comments this Automation already handled live, or `platform_limit` for an Action with the note `daily_limit`, which a Scan never runs), the credits it would cost (`credits`), and a few items with their text. When `truncated` is true, say that not every comment was read. If it deletes, say that deleting cannot be undone. A ready Scan expires after 7 days.
3. **Get a yes.** Ask plainly, for example: "Hide 184 comments on these 2 posts? Free, and you can show them again later." Wait for an explicit yes to these numbers.
4. **Apply with the count.** `apply_automation_scan` with `automation_id`, `scan_id` and `expected_count` equal to the `planned_count` you showed. If it answers `automation.scan_count_changed`, read the Scan again, show the new counts and ask again. `automation.scan_automation_changed`: the start step changed since the preview, start a new Scan. `automation.scan_already_applying`: another Scan of the account is applying, wait for it to finish. `automation.scan_expired`: start a new Scan.
5. **Follow it.** A Scan goes slower than live comments, after every live Action, and can take hours on a large post. Report progress from `done_count` against `planned_count`, and `failed_count`. Each comment it acts on gets a run with `source: scan` in `list_automation_firings`. Pausing the Automation does not stop a Scan; changing its start step or deleting it does.
6. **Stop.** When the user wants to stop, `stop_automation_scan`. What it already did stays; the rest is skipped with `scan_stopped`.
7. **Undo.** When the Scan is done or stopped and `hidden_count` is above 0, `undo_automation_scan` shows again every comment it hid. It works in the background: `hidden_count` goes down as it goes. It is safe to repeat. Replies and likes stay, and deleted comments do not come back. For a single run, `undo_automation_firing` with its `firing_id` shows that comment again.

## 7. Monitor

When the user asks how an Automation is doing:

- `list_automations` (or `get_automation`) for each one's status, its fired, sent, failed and skipped counts (`skipped_count`), how many actions are waiting right now (`waiting_count`), and `sending`, the state of the account it sends from. When these newer fields are missing, read them as 0 and `normal`.
- `list_automation_firings` for the runs of the last 30 days, newest first. Filter with `source` (`live` or `scan`), `action` and `status`; given together, `action` and `status` match one outcome. Each run names the comment or message (`comment_id`, `post_id`, `author_username`, `text`, `content_kinds`; names and texts stay empty on LinkedIn) and lists every action with its status:
  - `sent`: it went out.
  - `waiting`: it goes out by itself when its turn comes. Nobody needs to resend it. The entry then changes to `sent`, `failed` or `skipped`. A public reply waits only a short time, a private reply, a hide or a delete up to 24 hours, a DM up to 23.
  - `skipped`: it will not be sent. This is a protection for the account, not an error, and `skip_reason` says why (table below).
  - `failed`: it was refused, and it is not retried. `error_code` is the code the same API call would return.
  - `undone`: a hidden comment was shown again.
  - `planned`: only in a Scan that has not been applied.
- Explain each error code with the socialapi skill's tools reference. Common ones: a private reply refused because the comment is older than 7 days or already had a private reply (often from an overlapping Automation), and a DM refused because the platform's messaging window closed.
- A run with no actions means the event matched no step's Filters.
- **Nothing fired at all:** check, in order, that the Automation is active, the platform reacts at once (on YouTube, LinkedIn and Bluesky wait a few minutes), the capabilities show the trigger available (on X, real-time events must be on), the account has permission to read comments (comment trigger) or messages (dm trigger), the comment is on a covered post, the comment passes every Filter of the start step, the person was not already reached with `once_per_person`, a DM Automation has not already answered that person several times just before, the comment did not come from the account itself (on Facebook, the Page), and the account does not need reconnecting.

| `skip_reason` | Tell the user |
|---|---|
| `rate_limit` | Many comments arrived in a short time. A public reply goes out within 15 minutes of the comment or not at all, and there was no room for this one. Likes are spread the same way. |
| `repeated_text` | Every text had already gone out too often in a short time. Add more texts. |
| `already_replied` | Another Automation already replied publicly to this comment. |
| `account_held` | Sending from the account was on hold when the comment came in. |
| `expired` | It waited as long as it could: up to 24 hours for a private reply, a hide or a delete, up to 23 for a DM. |
| `automation_changed` | The Automation was paused, or its step or action removed, while it waited. |
| `platform_limit` | The platform's own limit or quota was reached, such as YouTube's few replies a day. It starts again when the platform gives room back. |
| `not_supported` | This comment does not allow the Action, such as a nested reply on Threads, or the account's own reply. |
| `already_handled` | A Scan met a comment this Automation had already acted on. Nothing is done twice. |
| `scan_stopped` | The Scan was stopped before it reached this comment. |

**A post with very many comments.** When many comments arrive in a short time, Actions are spread out. Hides and deletes wait their turn and all get done; they are never skipped for lack of room. Public replies and likes go to part of the comments, and the others are skipped with `rate_limit`. `sending` then says `slowed` with the reason `volume`. Tell the user this is expected and protects the account, that every hide and delete will go through, and that more reply texts help. A Scan on such a post can take hours; `done_count` shows how far it is.

When `sending.status` is not `normal`, tell the user why, and until when if `sending.until` is set. On a Facebook account with several Pages, it is the state of the worst Page.

- `held`: what stops depends on the reason, so read it before you say that nothing goes out.
  - `platform_block`: the platform blocked the account's sending for a while. Nothing goes out. A Scan that was applying stops with `stop_reason: platform_block`.
  - `platform_limit`: the account reached the platform's own rate limit. Nothing goes out.
  - `messaging_restricted`: the platform restricted the account's messaging. Private replies and DMs stop, public replies go on. It can last weeks. `until` is the end date the platform named. When it named none, `until` is when sending is tried next, and it can move later.
- `slowed`: Actions still go out, at a slower pace. Reason `recent_block`: this follows a block by the platform, and `until` is when the normal pace returns. Reason `volume`: many comments or messages arrived in a short time, and actions are waiting for their turn or skipped. It has no `until`.

On `platform_block`, advise the user not to switch to another tool and not to send more by hand meanwhile: the block is on the account itself, so another tool does not get around it. Sending starts again by itself at `until`.

Summarise per Automation: runs, actions sent, waiting, skipped, failed and undone, the main skip and failure reasons, and what to change. Failed and skipped actions are not retried; waiting ones go out by themselves. A hide done by mistake can be taken back with `undo_automation_firing`.

## 8. Change, pause or delete

- `update_automation` with only the fields to change. `status: paused` stops it, `active` resumes it. Pausing it, or removing a step or action, skips what is still waiting: say so before the user confirms. Changing the start step stops a Scan that is applying. `steps` replaces the whole list, so send every step. In `post_ids`, an empty list means every post. Read the capabilities again before adding a Filter or an Action, and preview again before adding a hide or a delete.
- `delete_automation` removes the Automation, its run history and anything still waiting for good, stops a Scan that is applying, and buttons it already sent stop working. Offer pausing first.
