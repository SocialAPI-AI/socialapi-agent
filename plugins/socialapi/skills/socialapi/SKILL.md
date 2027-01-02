---
name: socialapi
description: Operates SocialAPI, one API for social media inboxes and publishing, through its MCP tools or the socialapi CLI. Reads and answers comments, DMs, reviews and mentions, and drafts, validates, schedules and publishes posts on Instagram, Facebook, Threads, TikTok, X, YouTube, LinkedIn, Google Business Profile, Pinterest, Bluesky and Zalo, with DMs on WhatsApp and Telegram and App Store reviews through App Store Connect. Also covers brands for agencies with several clients, posting Queues, analytics and exports, comment and DM Automations, webhooks and plan usage. Use when the user says things like "what came in overnight", "which comments still need a reply", "answer this review", "reply to that DM", "post this to Instagram and LinkedIn", "schedule this for Tuesday 9am", "how did my account do last month", "connect my TikTok", "set up an auto-reply for comments" or "why did my post fail".
license: MIT
---

# SocialAPI

Every SocialAPI MCP tool name ends with the short name used here: the host adds a prefix, so `list_accounts` may appear as `social_api_list_accounts` or `mcp__socialapi__social_api_list_accounts`. When no SocialAPI tool is available but a shell is, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide (references/cli.md).

Never invent accounts, posts, comments, messages, reviews or numbers. Every id and every figure comes from a tool result in this conversation.

## Connect

The SocialAPI MCP server is `https://api.social-api.ai/mcp` (streamable HTTP). The first call opens a SocialAPI sign-in page (OAuth): the user signs in and approves, and the host keeps the session. No API key is needed.

When no SocialAPI tool is present:
- With a shell, use the CLI: `npm install -g socialapi-cli`, then `socialapi login` (browser) or `socialapi login --with-api-key`. See the CLI guide.
- Without a shell, explain how to add the connector: in the host's settings for connectors or MCP servers, add a server with the URL above, then sign in to SocialAPI when asked. An account is free at https://social-api.ai.

A tool that answers HTTP 401 means the sign-in expired: remove the server and add it again to sign in again.

## First call: list_accounts

`list_accounts` returns each connected account: `id` (the `account_id` almost every other tool needs), `platform`, `username`, `brand_id`, `status`. Call it before anything else in a conversation. Never guess an id or reuse one from an earlier conversation.

- **No accounts**: say plainly that no social account is connected yet, so there is nothing to read, and offer `connect_account`. Never invent comments, messages, reviews or posts.
- **`status` other than `active`**: that account must be reconnected before anything works on it. Say so and offer `connect_account` for its platform and brand.
- `connect_account` takes `platform` and `brand_id` (a new brand is created when it is omitted). OAuth platforms return an `auth_url` for the user to open; the account connects by itself once they approve, with no further call. Telegram (bot token), Bluesky (app password) and App Store Connect (API key) connect at once and return the `account_id`.
- LinkedIn member profiles and company Pages both connect with `platform: "linkedin"`. Instagram connects with Instagram Login by default; Facebook Login is chosen with `metadata: {"connection_type": "facebook_login"}`.
- When a connection comes back as `selection_required` (Google Business Profiles, LinkedIn profiles and Pages, Facebook Pages, WhatsApp numbers), `list_pending_profiles` and `select_pending_profile` finish it within 30 minutes.

## Brands: agencies and several clients

A brand groups one account per platform for one business or client. Keep clients apart:

1. `list_brands` first. When the user names a client, match it to a brand by name; when it is ambiguous, ask which one.
2. Pass that `brand_id` to `list_accounts`, `list_inbox_posts`, `list_conversations`, `list_posts`, `list_queues` and `get_analytics_overview`, so one client's data never mixes with another's.
3. `create_brand` adds a client (the number of brands is plan-limited: `get_usage`). `connect_account` with that `brand_id` connects an account the user can sign in to. When the client must sign in themselves, `create_invite` (`brand_id`, `platform`, `expires_in_days` 1, 3, 7, 14 or 30) returns a one-time link to send them.
4. `patch_me` with `lock_accounts_to_brand: true` refuses to move an account that already belongs to another brand.
5. `get_brand_analytics` sums every account of one brand per day.

Name the brand in every report and every confirmation, so the user knows which client an action is for.

## What came in, and what still needs a reply

Turn the user's window ("overnight", "today") into an RFC3339 start time in their timezone (see Timezones), such as `2026-10-12T18:00:00+02:00`, and compare it with each comment's or message's own timestamp.

Comments:
1. `list_inbox_posts` with `min_comments: 1` and `limit: 100` (add `account_id`, `brand_id` or `platform` to narrow it). It returns the most recently published posts that have comments; follow `next_cursor` for more. Do not pass `since` here: it filters on the post's publish date, so it would hide new comments on older posts. Each post `id` is a platform post id.
2. For each post, `list_post_comments` with `inbox_post_id` (that `id`) and `account_id`. The order depends on the platform, so follow `next_cursor` until it is empty and filter on `created_at`.
3. Keep comments with `created_at` inside the window and `is_owner: false`. `has_replies: false` means nobody has answered. When `has_replies` is true, a reply row (`parent_id` set to that comment) or `get_comment_replies` shows whether one of the replies is the account's own (`Author.IsOwner`).

DMs:
1. `list_conversations` lists the most recently active first. Stop paging once `last_message_at` is before the window.
2. A conversation needs a reply when its newest message is from the other person: `list_messages` (`thread_id` set to the conversation `id`) returns newest first, so check the first message's `direction` (`incoming` or `outgoing`). `unread_count` above 0 is a quick hint.

Mentions: `get_mentions` per account (Instagram, Facebook, Threads, X, Bluesky, LinkedIn Pages, TikTok Business accounts) lists posts and comments that tag the account; `reply_to_mention` answers where the platform allows it.

X refuses a public reply to a comment that answers someone else and neither mentions nor quotes the account: draft none for it. X encrypts a conversation with `encrypted: true`: say it can be read and answered only in X.

Report by brand and account, quote what people wrote, and draft replies following "Sound like a person" in the socialapi skill's writing guide (references/writing.md). Send nothing until the user approves a specific text (see Confirm first).

## Reviews

Reviews come from two platforms: Google Business Profile (`google`) and App Store Connect (`app_store_connect`, the App Store reviews of one app).

1. `list_review_accounts` (optionally `platform`). Use the accounts whose `Status` is `ok`. This tool and the review tools return capitalised keys: `AccountID`, `Name`, `Platform`, `Status`, `Summary`.
2. `get_reviews` with `account_id` set to that `AccountID` and `order: newest`. Each review has `ID`, `Rating`, `Title` (App Store Connect only), `Text`, `Author`, `CreatedAt` and `Reply`, which is null when the business has not answered. Follow `next_cursor` for more.
3. Draft each answer in the conversation, following "Sound like a person" in the socialapi skill's writing guide (references/writing.md). Call `reply_to_review` (`account_id`, `review_id` set to the review `ID`, `text` up to 2200 bytes) only for the replies the user approves.

A review has one business reply on both platforms, so `reply_to_review` again replaces it and costs another credit. Google may return `state: PENDING` while it checks the reply: that is a success. An App Store response can take up to 24 hours to appear. No tool deletes a reply.

## Drafting and checking a post

1. `list_accounts` to find the account for each platform the user named.
2. Write the text for each platform with the socialapi skill's writing guide (references/writing.md): length, opening line, hashtags, links and media differ per platform. Its section "Sound like a person" applies to every one. Use a per-target `text` when platforms need different versions.
3. `validate_post` with `account_ids` (preferred over `platforms`: it runs each account's own checks), `text`, any `media`, and the same `platform_data` you would publish with. Instagram needs `{"instagram": {"content_type": "feed"}}`, or `reel`, `stories` or `carousel`.
4. Report `errors` (blocking) and `warnings` (advisory), each with its `platform`, `field` and `message`. `get_constraints` gives the raw limits (text length and how it is counted, media count, file types and sizes) when the user asks for them.
5. Instagram, TikTok, Pinterest and YouTube cannot publish text alone. When the user gave no media for them, say an image or video is needed before anything is published.
6. Save or publish only when asked: `create_post` (see Publishing).

## Timezones

Never schedule without a timezone. A time without one ("Tuesday 9am") is ambiguous.

- Use the timezone the user stated. Otherwise take it from the brand's Queue (`list_queues` returns each Queue's IANA `timezone`) or from earlier in the conversation, and say which one you used. When none is known, ask.
- `scheduled_at` is RFC3339 with an offset or `Z`: 9am in Paris on 20 October 2026 is `2026-10-20T09:00:00+02:00`. Account for daylight saving on that date, not today's offset.
- A `scheduled_at` in the past is refused (`validation.field_invalid`).
- In every confirmation, give the time in the user's timezone and in UTC: "Tuesday 20 October, 09:00 Paris (07:00 UTC)".
- Analytics days are cut in UTC unless the tool takes `tz`: `get_analytics_overview` does (`tz: "Europe/Paris"`), and each history series names its `day_tz`.

## Queues

A Queue is a brand's weekly list of posting times in one IANA timezone. `create_post` with `queue_id` (`"default"` for the brand's default Queue, or a `que_...` id) takes the earliest free time. `preview_queue` shows the next free times to tell the user when a post would go out; never copy one of those times into `scheduled_at`. `create_queue` takes `brand_id`, `name`, `timezone` and `slots` (`{"day": "tuesday", "time": "19:00"}`, 1 to 100). Do not combine `queue_id` with `scheduled_at` or immediate publishing.

## Publishing

- `create_post` always takes `text` and one entry in `targets` per account, with `page_id` for a specific Facebook Page (`list_account_pages`) and `board_id` on every Pinterest target (`list_pinterest_boards` gives the board ids). `publish_now: true` publishes, `scheduled_at` (RFC3339 with offset) schedules, `queue_id` queues, none of them saves a free draft. `publish_post` publishes a draft or a scheduled post now.
- `stagger` (`min_seconds`, `max_seconds`) spreads the targets one after another instead of publishing them all at once; it needs immediate publishing or `scheduled_at`.
- TikTok: call `get_creator_info` first and use a privacy level it lists.
- Publishing finishes in the background: the call returns status `publishing`. Check `get_post` until it reads `published`, `partial` or `failed` before saying it worked. A target still `publishing` is not a failure: do not retry it, it may already be live. `retry_post` resends the failed targets of a `failed` or `partial` post.
- `update_post` edits a `draft`, `scheduled` or `failed` post. A published post's text can be edited only on Google Business Profile, on Facebook Page text, photo and album posts, and on X (within 30 minutes of publishing, with a paid X subscription).

## Media

- A public file goes in as `{"source_type": "url", "source": "https://..."}`.
- `get_media_upload_url` (`media_type`, `filename`) returns an `upload_url` and a `media_id`. The file's bytes must be sent by HTTP PUT to that address within 15 minutes, with the same `Content-Type`. Use it only when you can run HTTP requests yourself (a shell: `curl -X PUT -H 'Content-Type: image/jpeg' --data-binary @photo.jpg '<upload_url>'`), then `verify_media_upload` and pass `{"source_type": "media_id", "source": "<media_id>"}`. Otherwise ask the user for a public link.
- `list_media` lists the library, `get_storage_usage` its size (the free plan stores 100 MB).

## Analytics

- `get_analytics_overview` summarises the posts published in a range (totals against the previous range, top 10 posts, best weekday and hour slots), across accounts or narrowed to one account, brand or platform.
- `get_post_metrics` (one post) and `get_posts_metrics` (up to 20) fetch current figures from the platform.
- `get_account_analytics`, `get_brand_analytics` and `get_post_analytics` return daily history (`from` and `to` as `YYYY-MM-DD`). A `gauge` (followers) is a level: compare first and last values. A `flow` is a per-day count: sum it. A brand day with a lower `subjects_counted` is a gap in the data, not a decline. History starts when SocialAPI began tracking: say so rather than inventing earlier numbers.
- `get_followers_analytics` gives followers now and follower growth over `from`..`to`, per account and in total, with the platform's own gained and lost figures where it gives them (they may not add up to the change). Facebook, and Instagram connected through Facebook Login, give one row per Page; its `page_id` is SocialAPI's own Page ID, the one `get_account_analytics` takes as `page_id`, never the platform's. A row without a figure carries `unavailable_reason`: report the reason, never 0. Facebook Pages come with up to 2 years of past counts; on the other platforms history starts when the account is connected (on X, when follower history is turned on). Pinterest shows today's count only because Pinterest does not allow keeping it. YouTube rounds subscriber counts from 1,000. The performance-report skill explains how to read every field.
- X follower history is a switch of the account with a price: `follower_history_enabled`, off by default, set with `update_account_permissions`. X bills each daily reading to the user's own X app, about $0.01 a day, $0.30 a month per account. Say that price and ask the user before turning on follower history; turn it on only after a yes.
- `create_export` builds a spreadsheet and report page for one account in the background: poll `get_export`.

## Credits

One interaction credit: `reply_to_comment`, `send_dm`, `reply_to_review`, `reply_to_mention`. One post credit: `create_post` when it publishes, schedules or queues, `publish_post` (even for a post already scheduled), `retry_post`. A post costs one credit whatever the number of targets. Everything else is free, including drafts, reads, `private_reply_to_comment`, hiding, liking and deleting comments, typing indicators, and managing brands, Queues, Automations and webhooks. The free plan allows 2 brands, 10 posts and 50 interactions a billing period; paid plans have unlimited posts and interactions. `get_usage` shows what is left (-1 means unlimited) and `period_end`, when credits reset.

X charges the user's own X developer app for what is read and written on X, even where SocialAPI takes no credit. Say so before a large read on X, and keep `limit` low. `get_account_limits` shows the credits left on that app.

## Rate limits

- Every request to the MCP server counts against one per-minute budget for the whole SocialAPI account, shared by every key and every agent: 60 requests a minute with 0 to 2 connected accounts, 600 with 3 to 2,000, 1,200 above. Do not fan out hundreds of calls at once; page with `limit: 100` instead.
- Posting caps per account (or per Facebook Page or Pinterest board): 25 an hour on every platform but Pinterest, and per 24 hours 45 on Instagram, 100 on Facebook, 250 on Threads, 15 on TikTok, 1,000 per Pinterest board, 50 elsewhere. YouTube uploads also have a daily allowance per SocialAPI account, counted over all its YouTube channels in any rolling 24 hours; past it, `publishing.velocity_limit` comes with no limit given. Support can raise it. An immediate publish past a cap is refused as a whole; a scheduled post is never failed by a cap, it goes out late.
- Replies and DMs from one Instagram account, Facebook Page or WhatsApp number have their own pace (`messaging.velocity_limit`) and a daily limit on how many different people are messaged (`messaging.recipient_limit`).
- On `ratelimit.exceeded`, `publishing.velocity_limit`, `messaging.*`, `platform.<name>.rate_limit` or `platform.<name>.throttled`, wait the seconds the error gives (`retry_after_seconds`, or 60 when absent), then retry once. A request refused by one of these codes sent nothing and spent no credit. `get_account_limits` shows the quota a platform itself reports for one account.

## Repeating a call

No SocialAPI tool takes an idempotency key, so a repeated call does the thing again.

- After a timeout or an unclear result, check before repeating: `get_post` or `list_posts` for a post, `list_messages` for a DM, `list_post_comments` or `get_comment_replies` for a reply, `list_brands`, `list_webhooks` or `list_automations` for those. A repeated reply or DM is sent twice and costs twice.
- `create_post` refuses the same title and text on the same account when that post was created in the last 24 hours and is now published (`resource.conflict`). Set `skip_duplicate_check: true` only when the user explicitly wants the same post again.
- A Zalo target failing with `platform.zalo.article_processing` may still publish: check the Official Account before `retry_post`, which would create a second article.
- Updates are safe to repeat: setting the same value changes nothing.

## Confirm first

Reads, drafts (`create_post` without `publish_now`, `scheduled_at` or `queue_id`, and `write_x_article` with `create`), `validate_post` and `get_constraints` never need confirmation.

- **Reaches people or goes public**: show the exact text, the target (brand, account, and the post, comment, review or person) and the time, and wait for the user's yes before `reply_to_comment`, `private_reply_to_comment`, `send_dm`, `reply_to_review`, `reply_to_mention`, `create_post` (when `publish_now` is true, `scheduled_at` is set on the post or on any `targets` entry, or `queue_id` is set), `publish_post`, `retry_post`, `update_post` (on a scheduled or published post), `create_automation`, `update_automation`, `repost_x_post`, `write_x_article` (with `publish`) and `add_google_manager` (Google emails the invitation).
- **Spends money on ads**: show the ad account, what it promotes, the budget or bid, the dates and whether it starts active or paused, and wait for a yes before `boost_post`, `create_ad_campaign`, `update_ad_campaign`, `create_ad_set`, `update_ad_set`, `create_ad`, `update_ad`, `create_ad_keyword` and `update_ad_keyword`. Create paused unless the user asks for active.
- **Sends people's data to an ad platform**: say how many people or events and where they go, and wait for a yes before `add_ad_audience_members` and `send_ad_conversions`.
- **Irreversible**: name what disappears and wait for a yes before `delete_comment`, `moderate_comment`, `delete_post`, `unpublish_post`, `delete_media`, `delete_brand` (disconnects all its accounts), `disconnect_account`, `delete_automation`, `delete_webhook`, `revoke_key`, `revoke_invite`, `delete_queue`, `delete_conversation`, `unsend_message` (it disappears for the other person too), `delete_saved_reply` (for the whole team), `remove_google_manager`, `delete_ad_campaign` (with its ad sets and ads), `delete_ad_set` (with its ads), `delete_ad`, `delete_ad_creative`, `delete_ad_keyword`, `delete_ad_audience`, `remove_ad_audience_members`, `manage_x_list` (every change to a List; `delete` cannot be undone) and `update_account_permissions` (removing a permission deletes the data it covered).
- **Costs money on X**: state the price and wait for a yes before `update_account_permissions` turns on `follower_history_enabled`, `post_series_enabled` or `realtime_events_enabled` on an X account: X bills the user's own X app for them.

A yes covers the exact text, target and time shown. Any change needs a new yes. Never send the same message to many people who did not write first.

## When a tool returns an error

A failed call returns `{"error": "...", "code": "..."}` with extra fields, or a plain sentence such as `account_id is required`. Read it out rather than guessing.

| `code` | Meaning and what to do |
|---|---|
| `resource.not_supported`, or "Operation not supported for this platform" | The platform cannot do this. Do not retry. Say which platform, and check the platform reference (references/platforms.md) for one that can. |
| `account.platform_unsupported`, `automation.platform_unsupported` | Same: reviews, Automations or publishing are not available on that platform. |
| `billing.platform_not_available` | That platform or account type is not open to this SocialAPI account. |
| `account.reconnection_required`, `platform.<name>.auth`, `platform.<name>.unauthorized`, `platform.<name>.insufficient_scope` | The account must be reconnected: `connect_account`. |
| `account.permission_missing`, `auth.insufficient_scope` | The account or API key lacks that permission (`required_scope` names it). Nothing was charged. |
| `account.extra_permission_missing` | X only: `connect_account` again with the `extra_permissions` value the message names. |
| `platform.twitter.reply_restricted`, `platform.twitter.chat_encrypted` | X does not allow this reply, or encrypts this chat. Do not retry: the user can answer in X. |
| `platform.twitter.usage_capped`, `platform.twitter.subscription_required` | The user's X developer app is out of credits or at its spending limit, or the X account needs a paid X subscription. Only the user can change that, at X. |
| `platform.<name>.window_closed`, `messaging.human_agent_window_closed` | Instagram and Facebook only accept a DM within 24 hours of the person's last message. `message_tag: HUMAN_AGENT` extends Instagram (Instagram Login) to 7 days only for a reply a person on the team wrote, and only once support enabled it (`messaging.tag_not_enabled` otherwise). Otherwise say the window has closed. |
| `platform.<name>.private_reply_ineligible` | A private reply was already sent for that comment, or the comment is older than 7 days. |
| `validation.post_limit_exhausted`, `validation.interaction_limit_exhausted`, `billing.*` | Plan limit reached. `get_usage` shows when it resets. Do not retry. |
| `ratelimit.exceeded`, `publishing.velocity_limit`, `messaging.*`, `platform.<name>.rate_limit`, `platform.<name>.throttled` | Too many calls: see Rate limits. |
| `resource.conflict` | Duplicate: see Repeating a call. |
| `post.state_invalid` | The post's status does not allow that action (for example editing a published post on a platform that cannot). |
| `validation.*`, `publishing.validation_failed` | A field is wrong: the message and `field` say which. When `create_post` refuses a post, `issues` lists each problem with its platform and field. |

For anything unexplained, `list_events` filtered by `account_id` or `resource_id` shows what the platform answered, and `events_summary` counts recent failures. When the user needs something no tool does, say so and offer `report_missing_capability` (a short description of the need, people described by role, never by name); for a bug or a wish, `send_feedback`.

## References

- The tools reference (references/tools.md): every tool, ids, pagination, response shapes, Automations, webhooks.
- The platform reference (references/platforms.md): what each platform supports.
- The writing guide (references/writing.md): how to write for each platform.
- The CLI guide (references/cli.md): the same jobs with the socialapi CLI, and the command for each tool.
