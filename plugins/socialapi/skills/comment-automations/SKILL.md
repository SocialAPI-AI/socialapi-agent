---
name: comment-automations
description: Sets up and monitors SocialAPI Automations on Instagram and Facebook accounts. Builds comment-to-DM lead magnets ("comment LINK to get it"), keyword auto-replies to comments and DMs, follow-gated links on Instagram, and once-per-person rules, then checks how each run went and pauses, edits or deletes Automations. Refuses bulk unsolicited DMs. Use when the user says "auto reply", "automation", "comment to DM", "send the link to everyone who comments", "keyword reply", "follow to unlock", "lead magnet", "DM people who comment", "is my automation working", or wants replies to go out without them.
license: MIT
---

# Comment and DM Automations

Every SocialAPI MCP tool name ends with the short name used in this skill, such as `list_automations`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without SocialAPI MCP tools but with a shell, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide. The socialapi skill's tools reference holds the full Automation format (steps, filters, actions, buttons) and every response shape: follow it for every call.

Never invent an account, a post, a run or a number. Report only what the tools return.

## Confirm first

An Automation sends messages to people on the user's behalf, with no one checking each one. Make these calls only after the user has said yes, right now:

- `create_automation`: to the account, trigger, keywords, posts, every text it can send, buttons and links, `once_per_person`, and the cost per run.
- `update_automation`: to the exact change, including pausing and resuming.
- `delete_automation`: name what disappears (the Automation and its whole run history, and buttons it already sent stop working) and wait for yes.

Reads need no confirmation.

## What an Automation can and cannot do

- Instagram and Facebook accounts only. On any other platform, say so and stop.
- It answers only people who just commented on the account's posts or messaged the account. The account's own comments and messages never trigger it.
- At most 50 Automations per account, 10 steps each.

**Refuse bulk unsolicited DMs.** Messaging every follower, everyone who liked a post, a list of usernames, or people who never wrote to the account is spam, breaks Instagram's and Facebook's rules, and no SocialAPI tool does it: a DM can only answer an existing conversation, inside its messaging window. Say so plainly, do not look for a workaround, and offer the allowed version instead: a post that invites people to comment a keyword, with a comment-to-DM Automation that sends the link to each person who does.

## 1. Get the goal

Find out, asking only for what is missing:

- the account (Instagram or Facebook)
- the trigger: a comment, or a DM
- the keywords, and whether a comment must contain one (`contains`, whole words or phrases) or be exactly one (`exact`); matching ignores case and accents
- what to send, and the link if any
- which posts it covers (comment trigger only), or every post
- whether each person gets it only once (`once_per_person`)

## 2. Account, posts and voice

- `list_accounts` for the account `id`. Check its platform is Instagram or Facebook.
- `list_automations` with `account_id` to see what already exists. When two Automations match the same comment, only one public reply goes out (the other is skipped) and the second private reply fails: point out any overlap.
- To limit it to some posts, `list_inbox_posts` for that account and use each chosen post's `id` in `post_ids` (up to 100). Leave `post_ids` out to cover every post, including future ones.
- Read `.socialapi/brand-voice/<brand-slug>.md` in the user's working folder for the account's brand (the file whose `brand_id` matches; the slug is the brand name in lowercase with hyphens) and write every text in that voice. When it is missing, say once that there is no brand voice profile yet and that the brand-voice skill can build one. On a host without files, use the profile the user saved in their project instructions, if any.

## 3. Build it

**Comment-to-DM lead magnet** (comment trigger): the `start` step has a keyword filter and a private reply carrying the link. A private reply is free, and Instagram and Facebook allow one per comment within 7 days of it. Add a public reply (action type reply_comment, 1 credit per run) only if the user wants one, such as "Sent you a DM!", so others see it works.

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

**Keyword auto-reply to DMs** (dm trigger): the `start` step sends a DM (action type send_dm), 1 credit per run. It answers the same person at most 5 times an hour.

**Spam guard** (comment trigger): `hide_comment`, free, on comments matching the keywords the user lists.

**Follow-gated link** ("follow to unlock", Instagram only, comment trigger): send `follow_gate` instead of `steps`, with the keywords, the opening texts, a button title, the link texts, the not-following texts and a retry button title. The commenter gets a private reply with a button; a tap sends the link if they follow, or asks them to follow first with a button to try again. Facebook refuses it, because Facebook does not say who follows a Page.

**Buttons and later steps:** up to 3 buttons under a private reply or DM, titles up to 20 characters. A url button opens a link; a postback button runs a later step, and later steps may only send DMs.

Texts:

- Write each variant following the brand voice and "Sound like a person" in the socialapi skill's writing guide. One text answers everyone, so name what the person asked for (the guide, the link), not a detail they may not have written.
- Ask for at least 5 different variants (up to 10). Public replies need them most: the same text goes out at most 40 times an hour from an account, across all its Automations, and an account sends at most 200 automated public replies an hour. With fewer than 5 texts, a busy post runs out of texts before it reaches the 200.
- A public reply uses the least recently used text. A private reply or a DM uses one at random.
- Up to 1000 characters each, or 640 when the step has buttons.
- Never promise anything the user did not give. Put a `[placeholder]` and point it out.

## 4. Confirm, then create

Show the Automation in plain words, then the JSON:

- when it fires (account, trigger, keywords, posts)
- what it sends, every text variant quoted, with buttons and links
- whether each person gets it once
- what it costs per run: free for private replies and hiding, 1 interaction credit for a public reply or a DM

Call `create_automation` only after an explicit yes. A new Automation starts active.

## 5. Test

Ask the user to trigger it from another account: comment the keyword on a covered post, or send the keyword by DM. Their own account never triggers it. Then `list_automation_firings` with the `automation_id` and show each action's outcome. `waiting` is not a failure: check again later.

## 6. Monitor

When the user asks how an Automation is doing:

- `list_automations` (or `get_automation`) for each one's status, its fired, sent, failed and skipped counts (`skipped_count`), how many actions are waiting right now (`waiting_count`), and `sending`, the state of the account it sends from. When these newer fields are missing, read them as 0 and `normal`.
- `list_automation_firings` for the runs of the last 30 days, newest first. Each run lists every action with one of four statuses:
  - `sent`: it went out.
  - `waiting`: it goes out by itself when the account has room again. Nobody needs to resend it. The entry then changes to `sent`, `failed` or `skipped`.
  - `skipped`: it will not be sent. This is a protection for the account, not an error, and `skip_reason` says why (table below).
  - `failed`: it was refused, and it is not retried. `error_code` is the code the same API call would return.
- Explain each error code with the socialapi skill's tools reference. Common ones: a private reply refused because the comment is older than 7 days or already had a private reply (often from an overlapping Automation), and a DM refused because the 24-hour messaging window closed.
- A run with no actions means the event matched no step's filters.
- **Nothing fired at all:** check, in order, that the Automation is active, the account has permission to read comments (comment trigger) or messages (dm trigger), the comment is on a covered post, the text matches the start step's keywords, the person was not already reached with `once_per_person`, a DM Automation has not already answered that person 5 times this hour, the comment did not come from the account itself (on Facebook, the Page), and the account does not need reconnecting.

| `skip_reason` | Tell the user |
|---|---|
| `rate_limit` | Too many public replies at once: its turn was more than 15 minutes away. |
| `repeated_text` | Every text had already gone out 40 times in the last hour. Add more texts. |
| `already_replied` | Another Automation already replied publicly to this comment. |
| `account_held` | Sending from the account was on hold when the comment came in. |
| `expired` | It waited too long: 24 hours for a private reply, 23 hours for a DM. |
| `automation_changed` | The Automation was paused, or its step or action removed, while it waited. |

When `sending.status` is not `normal`, tell the user why, and until when if `sending.until` is set. On a Facebook account with several Pages, it is the state of the worst Page.

- `held`: what stops depends on the reason, so read it before you say that nothing goes out.
  - `platform_block`: Instagram or Facebook blocked the account's sending for a while. Nothing goes out.
  - `platform_limit`: the account reached the platform's own rate limit. Nothing goes out.
  - `messaging_restricted`: the platform restricted the account's messaging. Private replies and DMs stop, public replies go on. It can last weeks, and a private reply or DM that waits about a day is skipped (`expired`).
- `slowed`: replies go out at a slower pace. Reason `recent_block`: the platform blocked the account in the last 7 days, so it sends at most 50 automated public replies an hour until `until`. Reason `volume`: the hourly or daily limit on public replies is reached, or actions are waiting for room. It has no end time.

On `platform_block`, advise the user not to switch to another tool and not to send more by hand meanwhile: the block is on the account itself, so another tool does not get around it, and another block within 7 days stops sending for longer. Sending starts again by itself at `until`.

Summarise per Automation: runs, actions sent, waiting, skipped and failed, the main skip and failure reasons, and what to change. Failed and skipped actions are not retried; waiting ones go out by themselves.

## 7. Change, pause or delete

- `update_automation` with only the fields to change. `status: paused` stops it, `active` resumes it. Pausing it, or removing a step or action, skips what is still waiting: say so before the user confirms. `steps` replaces the whole list, so send every step. In `post_ids`, an empty list means every post.
- `delete_automation` removes the Automation, its run history and anything still waiting for good, and buttons it already sent stop working. Offer pausing first.
