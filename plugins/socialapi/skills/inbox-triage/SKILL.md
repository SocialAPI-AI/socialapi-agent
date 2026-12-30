---
name: inbox-triage
description: Triages the social inbox through SocialAPI. Collects new comments, DMs, mentions and reviews across every connected account and brand, ranks each one by priority with a reason (urgent complaint, sales lead, question, praise, spam or abuse), drafts replies in the brand voice, sends only the replies the user approves by number, and reports what was sent and the credits used. Flags legal, safety and press issues for a human instead of answering them. Use when the user says "what came in", "what came in overnight", "what needs a reply", "check my inbox", "answer my comments", "reply to my reviews", "any new DMs", "today's messages", "clear my inbox", "who do I need to get back to", or asks for customer replies on social media.
license: MIT
---

# Inbox triage

Every SocialAPI MCP tool name ends with the short name used in this skill, such as `list_accounts`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without SocialAPI MCP tools but with a shell, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide. The socialapi skill's tools reference holds every parameter, id, pagination rule and response shape, and its platform reference says what each platform supports: follow them for every call.

Never invent an account, post, comment, message, review or number. Report only what the tools return. An empty inbox is a valid answer.

## Confirm first

These calls reach people. Make each one only after the user has said yes to its exact text and its target (account, person, item), right now:

- `reply_to_comment`
- `private_reply_to_comment`
- `send_dm`
- `reply_to_review`
- `reply_to_mention`

Reads and drafts need no confirmation. This skill deletes and moderates nothing: send the user to the socialapi skill for that.

## 1. Set the scope

- Turn the user's window ("overnight", "today", "since Friday") into an RFC3339 start time in the user's time zone. With no window, use the last 24 hours and say so.
- `list_brands`, then `list_accounts` (with `brand_id` when the user named a brand). Cover every brand and every account unless the user narrowed it, and group the report by brand.
- No account: say nothing is connected, offer `connect_account`, and stop. An account whose status is not active goes in the report as "needs reconnecting" and is skipped.

## 2. Load the brand voice

For each brand in scope, read `.socialapi/brand-voice/<brand-slug>.md` in the user's working folder (the file whose `brand_id` matches; the slug is the brand name in lowercase with hyphens). Use its Tone, Words to use and avoid, Emoji and hashtags, Per-platform notes and Reply style sections (complaint, question, praise, lead) for every draft.

When the file is missing, say once, for all brands together, that there is no brand voice profile yet and that the brand-voice skill can build one. Then match the account's own earlier replies instead: comments with `is_owner: true` and `outgoing` messages. On a host without files, use the profile the user saved in their project instructions, if any.

## 3. Collect

Collect every item from the start time on. Skip platforms that have no comments, DMs, mentions or reviews (the platform reference lists them) without reporting them as errors.

- **Comments:** `list_inbox_posts` with `min_comments: 1`, then `list_post_comments` per post. Keep comments newer than the start time with `is_owner: false`. Its `since` filters on the post's publish date, not the comment's, so also check older posts that had recent comments when the window is short. Use `get_comment_replies` for threads where someone answered under a comment. X refuses a public reply to a comment that answers someone else and neither mentions nor quotes the account: list it without a public draft.
- **DMs:** `list_conversations`, then `list_messages` for each conversation active since the start time. A conversation needs a reply when its newest message is `incoming`. Note the time of the person's last message: it decides the messaging window (step 6). A conversation with `encrypted: true` is a chat X encrypts. When `list_accounts` shows `encrypted_chat_mode: decrypt` for the account, treat a one-to-one chat like any other DM. In another mode, in an encrypted group chat, or when the new messages cannot be read, put the conversation in the report as "answer in X", with no draft. Say once that the user can turn on Decrypt on SocialAPI in the dashboard to answer one-to-one chats from here.
- **Mentions:** `get_mentions` with `since` on each Instagram, Facebook, X and Bluesky account (most Threads accounts do not have mentions yet).
- **Reviews:** `list_review_accounts`, then `get_reviews` with `order: newest` for each account whose status is ok, until the reviews are older than the start time. A review whose reply is null is unanswered. For deeper review work, the review-replies skill takes over.

Follow every `next_cursor` until it is empty or the items are older than the start time.

## 4. Rank

Give every item one priority and a one-line reason that quotes or names what triggered it:

| Priority | What goes here |
|---|---|
| 1. Urgent complaint | Angry or public complaints, 1 or 2 star reviews, order, delivery, booking or payment problems, account or safety problems, and DMs whose messaging window closes within 4 hours |
| 2. Sales lead | Asks about price, availability, stock, a demo, a quote, opening hours with intent to buy, or how to order |
| 3. Question | Any other question that needs an answer |
| 4. Praise | Thanks, compliments, 4 or 5 star reviews, tags in happy posts. Worth a short reply, never urgent |
| 5. Spam or abuse | Scams, bots, link spam, off-topic promotion, insults. No reply. Offer to hide spam with `hide_comment` (free, reversible with `unhide_comment`) on the items the user picks |

Within a priority, oldest first. Emoji-only comments and replies between other people need no reply: count them, do not list them.

### Needs a human

Some items must not be answered by an agent. Mark them **Needs a human**, put them at the top of the report, write no draft, and do not hide them:

- **Legal:** a lawyer, a lawsuit, a formal complaint to a regulator, a data or privacy request, an accusation of fraud or discrimination, intellectual property claims.
- **Safety:** injury, illness, allergic reaction, food or product safety, threats, harassment of staff, self-harm, anything involving a child.
- **Press:** a journalist, a media outlet, an influencer threatening to go public, or a post that is spreading fast.

Say who in the business should handle it, and that the inbox item stays untouched.

## 5. Report and draft

Open with the totals per priority and per brand, then the Needs a human items, then one numbered list across all accounts, in priority order. Number items 1, 2, 3 across the whole report so the user can approve by number. For each item:

- number, priority and reason
- platform, account, author, when
- what they wrote, quoted
- the channel the reply will use (public comment reply, private reply, DM, review reply, mention reply)
- the draft

Drafting rules:

- Follow the brand voice file's Reply style for the item's kind (complaint, question, praise, lead), and the socialapi skill's writing guide for the platform, including its section "Sound like a person".
- Answer the question the person asked, and mention one specific thing they wrote.
- Complaints: acknowledge, apologise for the experience without admitting legal fault, and move the details to a private channel. Never post order numbers, addresses, emails, phone numbers or other personal data in a public reply.
- Never promise a refund, discount, date, price or fact the user has not given. Leave a `[placeholder]` and point it out.
- Leads in public: a short public reply, plus a private reply or DM with the details when the platform allows it.
- Keep within the platform's limit, counted in bytes (accents and emoji take more than one): 2200 for comment, mention and review replies, 1000 for DMs and private replies. Threads and Bluesky mention replies, and every public reply on X, are shorter: check `get_constraints`.

Then ask for approval in one line, for example: "Reply with the numbers to send (`1,3,4` or `all`), `edit 2: new text`, or `skip 5`."

## 6. Send

Before sending, check the rules for each approved item. Drop any item that breaks one and say why:

- **DM window:** Instagram and Facebook accept a DM only within 24 hours of the person's last message, WhatsApp a free-form message only within its 24-hour window, and Zalo within 7 days. On an Instagram account connected with Instagram Login, `message_tag: HUMAN_AGENT` extends the window to 7 days, but only for a reply a member of the team typed themselves and only when SocialAPI enabled it for the account: use it only when the user wrote or rewrote that reply, never for an unedited draft. Facebook Pages and Instagram accounts connected through Facebook Login take no tag. After the window closes, offer a public reply instead, if the item has one.
- **Private reply:** on Instagram and Facebook, one per comment, within 7 days of the comment. It does not open the DM window: the person must answer before a DM can follow. On X, text only, and only to people who accept messages from the account.
- **Credits:** public comment replies, review replies, mention replies and DMs cost 1 interaction credit each; private replies and hiding are free. On X, X also bills reads, replies and messages to the user's own X developer app. When more than 10 replies are approved, call `get_usage` first and stop if the remaining interactions cannot cover them.

Send each approved reply with its own call: `reply_to_comment` (with `comment_id` to answer in the thread), `private_reply_to_comment`, `send_dm`, `reply_to_mention` or `reply_to_review`. On Facebook and X, `attachment` adds one image to a comment reply. Never send a text the user has not seen in its final form; if they edit a draft, the edited text is what goes out.

## 7. Report what happened

List, by number:

- **Sent:** item, channel, and the id returned.
- **Pending:** review replies Google reported as `PENDING` are a success; they appear once Google approves them.
- **Failed:** the error code and what it means (the socialapi skill's tools reference lists them), and what the user can do.
- **Not sent:** skipped, Needs a human, or blocked by a rule, with the reason.

End with the credits used in this run (count the successful paid calls) and, when `get_usage` was called, the interactions left this period.
