# SocialAPI tools reference

Every SocialAPI MCP tool name ends with the short name used below; the host adds a prefix such as `social_api_`. Every tool the server registers is listed here by group. What each platform supports is in the platform reference (platforms.md); the CLI command for each tool is in the CLI guide (cli.md).

Every tool except `report_missing_capability` also accepts an optional `context` string: the goal of the call in one short sentence, with people described by role, never by name. A call without it runs the same way.

## Where each id comes from

| Value | Comes from | Goes to |
|---|---|---|
| account `id` (`acc_...`) | `list_accounts` | `account_id` of nearly every tool |
| brand `id` | `list_brands`, `create_brand` | `brand_id` |
| page `id` | `list_account_pages` | `page_id` (Facebook Pages) |
| board `id` or `board_id` | `list_pinterest_boards` | `board_id` on every Pinterest target (either value works) |
| Queue `id` (`que_...`) | `list_queues`, `create_queue` | `queue_id` of the Queue tools and of `create_post` (or `"default"`) |
| inbox post `id` (a platform post id) | `list_inbox_posts` | `inbox_post_id` of `list_post_comments`, `post_id` of every comment action |
| comment `platform_id` | `list_post_comments`, and `ID` of `get_comment_replies` | `comment_id` of `reply_to_comment`, `private_reply_to_comment`, `hide_comment`, `unhide_comment`, `like_comment`, `unlike_comment`, `delete_comment`, `get_comment_replies` |
| `sapi_cmt_...` id | webhook payloads, `comment_id` returned by `reply_to_comment` | `interaction_id` of `moderate_comment` |
| conversation `id` | `list_conversations` | `thread_id` of every DM tool (`conversation_id` is accepted too) |
| review `ID` (`sapi_rev_...`) | `get_reviews` | `review_id` of `reply_to_review` |
| mention `id` (`sapi_mnt_...`) | `get_mentions` | `media_id` of `reply_to_mention` |
| post `id` (a UUID) | `list_posts`, `create_post` | `post_id` of the publishing tools and `get_post_analytics` |
| media id | `media_id` of `get_media_upload_url`, `ID` of `list_media` | media items with `source_type: media_id`, `verify_media_upload`, `delete_media` |
| Automation `id` (`aut_...`) | `list_automations`, `create_automation` | `automation_id` |
| webhook `id` | `list_webhooks`, `create_webhook` | `webhook_id` |
| delivery `id` | `list_webhook_deliveries` | `delivery_id` |
| export `id` | `create_export`, `list_exports` | `export_id` |
| invite `id` | `create_invite`, `list_invites` | `invite_id` |
| key `id` | `list_keys` | `key_id` |
| `connection_id` | a `selection_required` connection | `list_pending_profiles`, `select_pending_profile` |

The two comment id forms only partly mix:
- `reply_to_comment`, `private_reply_to_comment`, `hide_comment`, `unhide_comment` and `get_comment_replies` accept either the raw `platform_id` or a `sapi_cmt_` id.
- `like_comment`, `unlike_comment` and `delete_comment` take the raw `platform_id`.
- `moderate_comment` accepts only a `sapi_cmt_` id.

`get_post`, `get_post_metrics` and `get_posts_metrics` also accept a platform post id.

## Pagination and page sizes

`limit` takes a number. Pass a cursor back exactly as the previous page returned it and never build one yourself.

| Tool | Default | Max | Next page |
|---|---|---|---|
| `list_inbox_posts` | 25 | 100 | `next_cursor`, empty on the last page. Send it with the same `sort_by` and `sort_order` |
| `list_post_comments` | 25 (TikTok up to 30) | 100 | `next_cursor`, empty on the last page |
| `get_comment_replies` | 20 (TikTok up to 30) | 100 | none, first page only. `since` keeps newer replies |
| `list_conversations` | 25 | 100 | `next_cursor`, empty on the last page |
| `list_messages` | 50 | 100 | none, only `has_more`. Newest first, so the latest messages are always on the first page |
| `get_reviews` | 20 | 50 | `next_cursor`, empty on the last page |
| `get_mentions` | 20 | 100 | `next_cursor`, absent on the last page |
| `list_instagram_stories` | 20 | 100 | `next_cursor`, absent on the last page |
| `list_posts` | 25 | 100 | `cursor`, null on the last page |
| `list_media` | 25 | 100 | `next_cursor`, absent on the last page |
| `list_events` | 50 | 100 | `next_cursor`, absent on the last page |
| `list_webhook_deliveries` | 50 | 100 | `next_cursor`, empty on the last page |
| `list_automation_firings` | 20 | 100 | `next_cursor`, empty on the last page |
| `preview_queue` | `count` 10 | 100 | none |

`list_accounts`, `list_brands`, `list_account_pages`, `list_pinterest_boards`, `list_invites`, `list_keys`, `list_webhooks`, `list_automations`, `list_queues` and `list_review_accounts` take no `limit` and return everything as `{data, count}`. `list_exports` returns the latest 50 as `{exports, count}`. `list_events` puts its rows under `events`, not `data`.

Timestamps are RFC3339 with an offset or `Z` (`2026-10-12T18:00:00Z`). The analytics tools take days as `YYYY-MM-DD`.

## Response keys

Responses use snake_case keys, except these, which use capitalised keys:
- `list_review_accounts`: `AccountID`, `Name`, `Platform`, `Status` (`ok`, `reconnection_required` or `error`), `Summary`.
- `get_reviews` items: `ID`, `Rating` (1 to 5), `Title` (App Store Connect only), `Text`, `Author`, `Reply` (null when unanswered), `Media` (Google), `CreatedAt`, `UpdatedAt`. Its top-level `summary` holds `AverageRating`, `TotalCount`, `LastReviewAt`.
- `get_comment_replies` items: `ID` (the reply's platform id), `Text`, `Author` (`Name`, `Username`, `IsOwner`), `HasReplies`, `IsHidden`, `ParentID`, `CreatedAt`.
- `list_media` items: `ID`, `Filename`, `ContentType`, `SizeBytes`, `Status` (`pending` or `ready`), `CreatedAt`. `get_storage_usage`: `UsedBytes`, `LimitBytes` (-1 when unlimited), `Count`.
- `list_events` items: `ID`, `Category`, `Action`, `Status`, `Platform`, `AccountID`, `ResourceID`, `Summary`, `ErrorMessage`, `CreatedAt`.
- `profiles` of `list_pending_profiles`: `PlatformAccountID` (the `platform_account_id` that `select_pending_profile` takes), `DisplayName`, `Username`.

A failed call returns `{"error": "...", "code": "..."}` with any extra fields at the top level, or a plain sentence for a missing or malformed argument.

## Accounts and permissions (10)

| Tool | Notes |
|---|---|
| `list_accounts` | Optional `brand_id`. Each account carries `id`, `platform`, `username`, `brand_id`, `status` (`active` or needs reconnecting) and platform metadata such as follower counts. LinkedIn accounts carry `connection_type` `profile` or `organization`. |
| `connect_account` | `platform`, optional `brand_id` (a new brand is created when omitted), `metadata` (TikTok `connection_type: "creator"`; LinkedIn `connection_type` `profile` or `organization`; Instagram `connection_type: "facebook_login"`), `permissions`, and for WhatsApp `onboarding` (`cloud_api` default, or `business_app`). OAuth platforms return an `auth_url` for the user to open, and the account connects once they approve. Telegram, Bluesky and App Store Connect connect immediately and return the `account_id`. A WhatsApp Business account with several numbers cannot finish here. |
| `list_pending_profiles`, `select_pending_profile` | Finish a `selection_required` connection with its `connection_id`: Google, LinkedIn and WhatsApp take one `platform_account_id`; Facebook (and Instagram through Facebook Login) takes `page_ids`. Expires after 30 minutes, first selection wins. |
| `update_account_permissions` | `account_id`, and `permissions` (the full new list) or `unrestricted: true`. Values: `posts.read`, `posts.write`, `comments.read`, `comments.write`, `messages.read`, `messages.write`, `reviews.read`, `reviews.write`, `analytics.read`. Removing a permission immediately deletes the comments, messages, analytics and outside posts it covered; adding it back does not restore them. Adding one the platform did not grant needs a reconnect: read `effective_permissions`. |
| `disconnect_account` | Irreversible. Scheduled posts aimed at the account will fail. Connecting it again creates a new `account_id`. |
| `get_creator_info` | TikTok only: whether the account can post now, maximum video duration, the privacy levels it may use, comment, duet and stitch settings. Read it before every TikTok post. |
| `create_invite`, `list_invites`, `revoke_invite` | A one-time link letting someone else connect their account to a brand: `brand_id`, `platform`, `expires_in_days` 1, 3, 7 (default), 14 or 30, optional `permissions`. Telegram, Bluesky and App Store Connect take no invites. |

## Brands, pages and boards (7)

| Tool | Notes |
|---|---|
| `list_brands`, `create_brand`, `update_brand`, `delete_brand` | A brand groups one account per platform for a business or client. The number of brands is plan-limited. `create_brand` takes `name`; names are not unique, so a repeated call creates a second brand. `update_brand` renames only. `delete_brand` disconnects all its accounts. |
| `list_account_pages`, `update_account_page` | Facebook Pages of an account, with `is_default` and `is_active`. `update_account_page` sets `is_default: true` or `is_active`. Pinterest accounts are refused. |
| `list_pinterest_boards` | `account_id` of a Pinterest account. Returns each board's `id`, `board_id` (Pinterest's own id), `name` and `privacy`. Other platforms return `account.boards_not_supported`. No tool creates or deletes a board. |

## Your SocialAPI account (8)

| Tool | Notes |
|---|---|
| `get_me`, `patch_me` | Plan tier (`free`, `starter`, `pro`, `business`, `enterprise`), onboarding flag, `lock_accounts_to_brand`. `patch_me` sets `lock_accounts_to_brand` or marks onboarding done. |
| `get_usage` | `brands_used`/`brands_limit`, `posts_used`/`posts_limit`, `interactions_used`/`interactions_limit`, `period_start`, `period_end`. -1 means unlimited. |
| `get_account_limits` | The platform's own quotas for one account: Instagram, Threads, YouTube, WhatsApp and Bluesky. X returns an empty map. It returns no usable quota for Zalo: do not call it for a Zalo account. The others return `resource.not_supported`. |
| `list_keys`, `revoke_key` | API key metadata (`id`, `name`, `preview`, `is_active`, `last_used_at`). No tool creates a key or deletes the SocialAPI account: both are done in the dashboard. |
| `send_feedback` | `type` (`bug`, `feature_request` or `general`) and `message`. The SocialAPI team is notified. |
| `report_missing_capability` | `context`: the capability needed and what it would accomplish, people described by role. Returns `{"status": "received"}`. |

## Inbox: comments (11)

| Tool | Notes |
|---|---|
| `list_inbox_posts` | The accounts' posts with their comment counts, including posts with none: `min_comments: 1` keeps only commented posts. Filters `account_id`, `brand_id`, `page_id`, `platform`, `min_comments`, `since`. `since` and `sort_by: date` (default) use the post's publish date, not its latest comment; `sort_by: comments` sorts by comment count. `sort_order` `desc` (default) or `asc`. Rows: `id`, `account_id`, `platform`, `content`, `permalink`, `comment_count`, `published_at`. |
| `list_post_comments` | Needs `inbox_post_id` and `account_id`. The order depends on the platform. Rows: `platform_id`, `text`, `author_name`, `author_username`, `is_owner`, `has_replies`, `is_hidden`, `parent_id`, `created_at`, plus like and reply counts. |
| `get_comment_replies` | `account_id` and `comment_id`, optional `since`. |
| `reply_to_comment` | `account_id`, `post_id`, optional `comment_id` to answer that comment rather than the post, `text` up to 2200 bytes. On Instagram, `comment_id` is required. Returns the new reply's `comment_id`. 1 interaction credit. |
| `private_reply_to_comment` | Answers the commenter by DM. `account_id`, `post_id`, `comment_id`, `text` up to 1000 bytes, optional 1 to 3 `buttons`. Instagram and Facebook, once per comment, within 7 days of it. Free. |
| `hide_comment`, `unhide_comment`, `like_comment`, `unlike_comment`, `delete_comment` | `account_id`, `post_id`, `comment_id`. Always pass `post_id`: on accounts with several Pages it selects the Page that acts. `delete_comment` is irreversible. Free. |
| `moderate_comment` | `account_id`, `interaction_id` (`sapi_cmt_...`), `action` `hide`, `unhide` or `delete` (irreversible). |

## Inbox: DMs (7)

| Tool | Notes |
|---|---|
| `list_conversations` | Filters `account_id`, `brand_id`, `page_id`, `platform`, `status` (`active` default, or `archived`). Rows: `id`, `account_id`, `platform`, `participant_name`, `last_message`, `last_message_at`, `status`, `unread_count`. |
| `list_messages` | `thread_id`. Newest first. Rows: `id`, `direction` (`incoming` or `outgoing`), `text`, `sender_name`, `attachment_type`, `attachment_url`, `created_at`, `status`. |
| `get_conversation`, `update_conversation`, `mark_conversation_read` | `thread_id`. `update_conversation` sets `status` to `active` or `archived`. `mark_conversation_read` resets the unread count in SocialAPI only; the person sees nothing. |
| `send_dm` | Replies in an existing conversation; it cannot start a new one. `account_id`, `thread_id`, `text` up to 1000 bytes. Instagram and Facebook accept `quick_replies` (up to 13, labels up to 20 characters) or `buttons` (1 to 3, `url` or `postback`, labels up to 20 characters); WhatsApp accepts up to 3 postback buttons or one url button. Taps come back as `dm.postback` webhook events. `message_tag: HUMAN_AGENT` (Instagram Login, once enabled) extends the 24 hour window to 7 days for a reply a team member wrote. 1 interaction credit. |
| `send_sender_action` | `account_id`, `thread_id`, `action` `typing_on`, `typing_off` or `mark_seen`. Instagram, Facebook and WhatsApp. Visible to the person. Free. |

## Inbox: reviews, mentions, stories (6)

| Tool | Notes |
|---|---|
| `list_review_accounts` | Google Business Profile and App Store Connect accounts, each with its rating summary and status. Optional `platform`. |
| `get_reviews` | `account_id`, `order` (`newest`, `rating_asc`, `rating_desc`). An account whose platform has no reviews returns `account.platform_unsupported`. |
| `reply_to_review` | `account_id`, `review_id`, `text` up to 2200 bytes. Returns `reply_id` and `state` (`PENDING`, `APPROVED` or `REJECTED` on Google). A review has one business reply: replying again replaces it. App Store responses can take 24 hours to appear. 1 interaction credit. |
| `get_mentions` | Posts and comments by others that mention or tag the account. Optional `since`. Rows carry `id` (`sapi_mnt_...`), `author`, `content`, `permalink`, `received_at`. |
| `reply_to_mention` | `account_id`, `media_id` (the mention `id` or the post it is on), `comment_id` only when the mention is inside a comment, `text` (up to 2200 bytes on Instagram and Facebook, the platform's post length on Threads and Bluesky). Not on X. 1 interaction credit. |
| `list_instagram_stories` | The account's stories still live, each expiring about 24 hours after posting. |

## Publishing (12)

| Tool | Notes |
|---|---|
| `list_posts` | Filters `status` (`draft`, `scheduled`, `publishing`, `published`, `partial`, `failed`, `cancelled`), `platform`, `account_ids` (comma separated), `brand_id`, `page_id`, `from`, `to`, `search`, `sort` (`scheduled_asc` default, `scheduled_desc`, `created_asc`, `created_desc`), `hidden`. |
| `create_post` | See below. |
| `update_post` | `post_id`. Only `draft`, `scheduled` or `failed` posts take every field; `targets` replaces the whole list; `queue_id` moves the post to a Queue's earliest free time (`""` takes it out and keeps its time). A published or partial post accepts only `text` (and the Google button), edited in place on Google Business Profile and on Facebook Page text, photo and album posts; other accounts are listed in `not_updated_account_ids`. Free. |
| `publish_post` | Publishes a `draft` or `scheduled` post now. 1 post credit, even for a scheduled post. |
| `delete_post` | Deletes a draft, scheduled or failed post entirely, or removes a published one from each platform. `results` reports each target as `deleted`, `not_supported` (TikTok, Instagram Login) or `failed`. |
| `unpublish_post` | Removes the post from one platform (`account_id`) or all, keeping the record. Not on TikTok or Instagram Login. |
| `retry_post` | `failed` or `partial` posts only: resends every target that failed or was edited since. 1 post credit. |
| `get_post` | Delivery status per target, with each target's `error`, and engagement. |
| `get_post_metrics`, `get_posts_metrics` | Current engagement fetched live from each platform, for one post or 1 to 20 `post_ids`. |
| `validate_post` | `text`, `account_ids` (preferred) or `platforms`, `media`, `segments`, `platform_data`. Returns `{valid, errors, warnings}`, each issue with `platform`, `field`, `message`, and `target` or `segment_index` when relevant. |
| `get_constraints` | Per-platform limits: `text` (`max_length`, `counting_mode` `chars`, `utf16` or `bytes`, `max_hashtags`, `max_mentions`), `media` (types, sizes, durations), `carousel` (min and max items), `scheduling`. |

`create_post` fields:
- `text` is always sent; it may be `""` when every target sets its own. Also `title` (YouTube, and the title of a LinkedIn document), `media`, `visibility` (`public` default, `private`, `unlisted`), `first_comment`.
- `publish_now: true` publishes, `scheduled_at` schedules, `queue_id` takes a Queue's earliest free time, none of them saves a draft. `queue_id` cannot be combined with the other two.
- `stagger`: `{min_seconds, max_seconds}` (at most 86400) publishes the targets one after another in listed order; needs immediate publishing or `scheduled_at`.
- `targets[]`: `account_id`, plus `page_id` or `board_id`, and per-target overrides of `text`, `title`, `media`, `first_comment`, `visibility`, `scheduled_at`, `platform_data`.
- `segments[]`: follow-up posts chained after the main one as an X thread. Other platforms ignore them.
- `platform_data` keyed by platform, for example `{"instagram": {"content_type": "reel"}}` or `{"tiktok": {"privacy_level": "PUBLIC_TO_EVERYONE"}}`. A target's own `platform_data` is flat (no platform key) and wins on conflicts. The fields per platform are in the platform reference.
- The same title and text on the same account, created in the last 24 hours and now published, is refused (`resource.conflict`) unless `skip_duplicate_check: true`.
- 1 post credit when it publishes, schedules or queues, whatever the number of targets; free as a draft.

Media items are `{source_type, source, type}`:
- `url` is a public http or https address.
- `media_id` is an item of the media library (it must be `ready`: verified).
- `platform_attachment_id` is a media id already uploaded to the platform. It publishes on `instagram`, `threads`, `linkedin` and `twitter` only, needs `type` (`image`, `video`, `audio` or `file`), and on Instagram and Threads must be the only media item.

Post status runs `draft` or `scheduled`, then `publishing`, then `published`, `partial` or `failed` (or `cancelled`).

## Queues (6)

| Tool | Notes |
|---|---|
| `list_queues` | Optional `brand_id`. Each Queue carries `id`, `brand_id`, `name`, `timezone` (IANA), `slots`, `active`, `is_default`. |
| `get_queue` | `queue_id`. |
| `create_queue` | `brand_id`, `name`, `timezone`, `slots` (1 to 100 of `{"day": "tuesday", "time": "19:00"}`, 24-hour, in the Queue's timezone), optional `active` and `is_default`. A brand's first Queue is its default; up to 20 Queues per brand. |
| `update_queue` | `queue_id` and only the fields to change. `slots` replaces the whole list. Queued posts keep their times unless `reshuffle_existing: true`, which moves them onto the new slots in order and returns `reshuffled_count`. |
| `delete_queue` | Cannot be undone. Its posts keep their scheduled times and leave the Queue: `released_count` says how many. |
| `preview_queue` | `queue_id`, `count` (1 to 100, default 10): the next free times, soonest first, each with the Queue's local offset. Show them; never copy one into `scheduled_at`. |

## Media (5)

| Tool | Notes |
|---|---|
| `get_media_upload_url` | `media_type` (MIME type, for example `image/jpeg`, `video/mp4`, `application/pdf` for a LinkedIn document) and `filename`. Returns `upload_url` and `media_id`. Send the bytes by HTTP PUT with the same `Content-Type` within 15 minutes. |
| `verify_media_upload` | `media_id`, after the PUT. The item becomes usable as `source_type: media_id`. |
| `list_media`, `delete_media`, `get_storage_usage` | The media library. Deleting a file removes it from any post that uses it. The free plan stores 100 MB, paid plans are unlimited. |

## Analytics and exports (8)

| Tool | Notes |
|---|---|
| `get_analytics_overview` | Posts published in `from`..`to` (`YYYY-MM-DD` in `tz`, an IANA timezone, default UTC), across every account or narrowed by `account_id`, `brand_id` or `platform`. Totals with the previous range of equal length, engagement per publish day, breakdowns by platform and media type, the top 10 posts (`sort`: `engagements` default, `likes`, `comments`, `shares`, `views`), the best weekday and hour slots, and the replies, DMs and moderation SocialAPI performed. Engagements are likes + comments + shares + saves; views are apart. No platform call. |
| `get_account_analytics` | `account_id`, optional `page_id`. Daily follower and following counts, and the replies, DMs and moderation SocialAPI performed. Reach and views are not part of it. |
| `get_brand_analytics` | `brand_id`: every account and page of the brand, summed per metric per day; one follower series per platform. |
| `get_post_analytics` | `post_id` (UUID). Daily engagement history from when the post was first tracked. |
| `create_export`, `get_export`, `list_exports`, `get_export_videos` | Spreadsheet and report page for one account, built in the background (`include_transcript`, `include_vision` are plan-gated). Poll `get_export`; its spreadsheet link lasts 15 minutes. The free plan allows 2 a month, 7 days apart per account, 30 videos each, one export at a time. |

The three history tools take `from` and `to` as `YYYY-MM-DD` (default: the 30 days ending today, UTC) and an optional `metrics` list. They return `{data: {from, to, series}}`, where each series has `metric`, `kind`, `day_tz` and `points` of `{day, value, subjects_counted}`.
- A `gauge` is a level, such as followers: compare first and last values for growth.
- A `flow` is a per-day count: sum it over the range.
- On a brand, a day with a lower `subjects_counted` had fewer accounts reporting. Its lower total is a gap in the data, not a decline.

## Automations (6)

Automations answer matching comments or DMs automatically. They work on Instagram and Facebook accounts only, up to 50 per account (`automation.limit_reached`). Other platforms return `automation.platform_unsupported`.

| Tool | Notes |
|---|---|
| `list_automations` | Optional `account_id`. Each carries its trigger, steps, status and fired, sent and failed counts. |
| `get_automation`, `delete_automation` | `automation_id`. Deleting also deletes its run history, and buttons it already sent stop working. |
| `create_automation` | See below. |
| `update_automation` | `automation_id` and only the fields to change. `status: paused` stops it, `active` resumes it. `steps` replaces the whole list. |
| `list_automation_firings` | Runs from the last 30 days, newest first, with each action's outcome and error code. |

`create_automation` takes `account_id`, `name` (1 to 100 characters), `trigger` (`comment` or `dm`), optional `once_per_person` and `post_ids` (comment trigger only, up to 100; omitted means every post), and `steps`.
- Each step has a `key` (the entry step is `start`), optional `filters` (all must pass), `actions`, up to 3 `buttons` and an optional `fallthrough_step`.
- Filters: `{"type": "keyword", "keyword": {"keywords": [...], "match": "contains" or "exact"}}`, matching whole words or phrases, ignoring case and accents. `follows_account` exists on Instagram only and not on `start`.
- Actions on a comment trigger's `start` step: `{"type": "hide_comment"}` (free), `{"type": "reply_comment"}` (1 credit per run), `{"type": "private_reply"}` (free). On a `dm` trigger's `start` step: `{"type": "send_dm"}` (1 credit per run). Each text action holds `texts`, 1 to 10 variants of up to 1000 characters, or 640 when the step has buttons.
- Steps after `start` run when the person taps a `postback` button (`next_step`), and may only send DMs. A `url` button opens its `url`.
- A `dm` Automation answers the same person at most 5 times an hour.

Example, private reply with a link to anyone commenting "link":

```json
{"account_id": "acc_...", "name": "Send the link", "trigger": "comment",
 "steps": [{"key": "start",
   "filters": [{"type": "keyword", "keyword": {"keywords": ["link"], "match": "contains"}}],
   "actions": [{"type": "private_reply", "private_reply": {"texts": ["Here you go: https://example.com"]}}]}]}
```

Instead of steps, `follow_gate` (Instagram, comment trigger) builds a three-step gate; send it with `"steps": []`. It sends a private reply with a button, then the link if the person follows the account, or a follow-first message with a retry button. Its fields are `keywords`, `opening_texts`, `button_title`, `link_texts`, `not_following_texts` and `retry_button_title`, with button titles up to 20 characters.

## Webhooks (9)

`list_webhooks`, `create_webhook` (`url`, `events`), `get_webhook`, `update_webhook` (`webhook_id`, `url`, `events`, `is_active`), `delete_webhook`, `list_webhook_deliveries` (filter `status` `pending`, `delivered` or `failed`, and `event_type`), `get_webhook_delivery`, `retry_webhook_delivery`, `test_webhook` (`event_type`, `payload`).

The URL must be HTTPS. The HMAC-SHA256 signing secret is returned once at creation, then only a 4 character hint. Each event is delivered at least once, possibly out of order. To debug a failing endpoint, run `list_webhook_deliveries` with `status: failed`, then `get_webhook_delivery` for the request, the response and the error.

Every event `create_webhook` accepts:
- Posts: `post.scheduled`, `post.published`, `post.failed`, `post.partial`, `post.updated`, `post.deleted`, `post.unpublished`, `post.retried`
- Comments, reviews, mentions: `comment.received`, `review.received`, `review.updated`, `mention.received`
- DMs: `dm.received`, `dm.sent`, `dm.deleted`, `dm.referral`, `dm.postback`, `dm.status.sent`, `dm.status.delivered`, `dm.status.read`, `dm.status.failed`
- Accounts: `account.connected`, `account.disconnected`, `account.updated`, `page.removed`

## Activity log (2)

`list_events` filters by `category` (`post`, `webhook`, `inbox`, `api`, `account`, comma separated), `status` (`success`, `failed`, `pending`, `skipped`), `platform`, `account_id`, `resource_id` and `action`. It returns `{events, count, retention_days, next_cursor}`, where `retention_days` is how far back the plan keeps events. `events_summary` counts events, failures by error category and inbox activity over `from` and `to` (RFC3339, default: the last 24 hours).

## Not covered by any tool

No tool creates, rotates or edits an API key, deletes the SocialAPI account, uploads a file in the request body, creates or deletes Pinterest boards, sends WhatsApp templates, or reads platform insights under `/v1/platforms/`. The socialapi CLI covers the whole REST API, including these: see the CLI guide.
