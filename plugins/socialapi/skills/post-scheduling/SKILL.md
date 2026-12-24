---
name: post-scheduling
description: Plans, writes and schedules social media posts through SocialAPI, from a single post to a week or month content calendar. Asks for the timezone before any time is set, adapts each post to each platform and brand voice, checks every draft against the platform's rules, shows a review table, saves drafts by default, and schedules, queues or publishes only after the user says yes, then confirms the result. Handles images and video, Facebook and LinkedIn Pages, Pinterest boards and posting Queues. Use when the user says "schedule a post", "post this tomorrow at 9", "plan my posts for the week", "content calendar for next month", "cross-post this", "post to Instagram and LinkedIn", "draft a post", "publish now", "add it to my queue", "move my Tuesday post", or shares an announcement to put on social media.
license: MIT
---

# Post scheduling

Every SocialAPI MCP tool name ends with the short name used in this skill, such as `list_accounts`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without SocialAPI MCP tools but with a shell, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide. The socialapi skill's tools reference holds every `create_post` field, id, media rule and error code, its platform reference says what each platform supports and which `platform_data` it takes, and its writing guide says how to write for each platform: follow them for every call.

Never invent an account, a post, a fact, a price, a date or a number. Ask the user for any fact a post needs.

## Confirm first

These calls make a post public or set it to go public. Make each one only after the user has said yes to the review table (step 6) showing the exact text, the account and the time:

- `create_post` with `"publish_now": true`, with `scheduled_at` (at the top level or on any `targets` entry), or with `queue_id`
- `publish_post`
- `update_post` on a post that is `scheduled` or `published`, and on a draft when the change adds `scheduled_at` or `queue_id`

A yes covers what the table showed. Any change to the text, the account, the media or the time needs a new table and a new yes. Drafts (`create_post` with none of `publish_now`, `scheduled_at` or `queue_id`), `update_post` on a draft that stays a draft, `validate_post` and `get_constraints` need no confirmation. This skill deletes nothing: send the user to the socialapi skill for that.

## 1. Brief

Collect, asking only for what is missing:

- **Message:** what the post says, the facts it needs (dates, prices, links), and the call to action. For a calendar: the themes, how many posts, which days.
- **Platforms and accounts:** which networks, and for an agency which brand.
- **When:** dates and times, or "add to my queue", or "save as drafts".
- **Timezone:** required before any `scheduled_at` is set. Use the one the user stated. Otherwise the brand's Queue timezone (`list_queues` returns each Queue's IANA `timezone`) or one given earlier in the conversation, and say which one you used. When none is known, ask, and set no time until the user answers. Drafts need no timezone.
- **Media:** a public `https` link to each image or video, or a file on the user's computer (step 4).

## 2. Accounts, Pages, boards

- `list_brands` when the user has several businesses or clients, then `list_accounts` (with `brand_id`). Map each platform the user named to its account `id`. No account for a platform: say so and offer `connect_account`. An account whose status is not active needs reconnecting first.
- **Facebook Page:** `list_account_pages` with the account, and put the chosen Page's id in the target's `page_id`. Without `page_id` the default Page posts: say which one that is.
- **LinkedIn Page:** a company Page is its own LinkedIn account (`connection_type` `organization`), next to the member profile (`profile`). Ask which one speaks when both are connected: a Page posts in the company's voice, a profile in the first person.
- **Pinterest:** `list_pinterest_boards` with the account, then a `board_id` on every Pinterest target. There is no default board and no tool creates one.
- **TikTok:** `get_creator_info` before every post, and use one of the privacy levels it lists in `platform_data.tiktok.privacy_level`. It also gives the longest video the account may post.
- **Queues:** when the user wants their usual posting times, `list_queues` (with `brand_id`) and `preview_queue` to show the next free times.

## 3. Brand voice

Read `.socialapi/brand-voice/<brand-slug>.md` in the user's working folder (the file whose `brand_id` matches; the slug is the brand name in lowercase with hyphens). Write every post with its Tone, Words to use and avoid, Emoji and hashtags, and Per-platform notes.

When the file is missing, say once that there is no brand voice profile yet and that the brand-voice skill can build one, then write in a neutral voice matched to the brief. On a host without files, use the profile the user saved in their project instructions, if any.

## 4. Media

- A public file goes in as `{"source_type": "url", "source": "https://..."}`.
- A file on the user's computer: only when you can run HTTP requests yourself (a shell), call `get_media_upload_url` with `media_type` and `filename`, send the bytes by HTTP PUT to the `upload_url` within 15 minutes with the same `Content-Type`, then `verify_media_upload` and pass `{"source_type": "media_id", "source": "<media_id>"}`. Without a shell, ask the user for a public link.
- A file already uploaded: `list_media` and use its id.
- Instagram, TikTok, Pinterest and YouTube cannot publish text alone. When one of them is in the plan with no media, ask for it, or leave that platform out and say so. `validate_post` does not flag a missing Instagram image or video, so check it yourself.

## 5. Write and check each post

One `create_post` per post (per time slot). Inside it, one target per account, each with its own `text` written for that platform following the socialapi skill's writing guide: length, opening line, structure, hashtags, links and the format that works there. Follow its section "Sound like a person" for the wording. Never paste the same text everywhere cut to the shortest limit. The platform reference lists each platform's `platform_data`; the ones most posts need:

- Instagram: `content_type` (`feed`, `carousel`, `reel` or `stories`) is required.
- YouTube: a `title` is required. Pinterest: `platform_data.pinterest.title` and `link`.
- LinkedIn: a link goes in `article_url`, not in the text. Facebook: `link` for a preview card.
- Google Business Profile: `topicType` (`STANDARD`, `EVENT`, `OFFER`) and a `callToAction` button instead of a URL in the text.
- X: a longer message becomes a thread with `segments`, each with its own `media` when it needs some. `platform_data.twitter` takes a `poll` (no media), `alt_texts` for photos and `reply_settings`. Threads and Bluesky publish one post each.

Run `validate_post` on every draft with `account_ids`, the target's text, the media, any `segments` and the same `platform_data` you will publish with. Fix every `errors` entry and run it again; keep `warnings` for the table. Call `get_constraints` when you need an exact limit.

For a calendar, spread the posts over the period the user gave, vary the formats, and keep each post to one message.

## 6. Review table

Before anything is saved as scheduled or published, show one table, one row per target, in date order:

| Date and time (timezone) | Platform | Account | Text | Media | Status |
|---|---|---|---|---|---|
| Tue 20 Oct 2026, 09:00 Europe/Paris (07:00 UTC) | LinkedIn | Acme (Page) | full text | 1 image | valid |
| Tue 20 Oct 2026, 09:00 Europe/Paris (07:00 UTC) | Instagram | @acme | full text | missing image | needs an image |

- **Date and time:** in the user's timezone with its name and in UTC; "draft, no time" for drafts; "queue: next free time" with the time `preview_queue` showed.
- **Text:** the full text, not a summary, with the thread segments numbered, each with its media, and the `first_comment` when there is one.
- **Status:** `validate_post` result: valid, a warning in plain words, or what still blocks it.

Under the table, say what will happen and ask one question, for example: "Save these 5 as drafts (free), schedule them at these times, or publish now? Scheduling or publishing uses 1 post credit per post." When more than 10 posts would be scheduled, call `get_usage` first and say how many post credits are left.

## 7. Save, schedule or publish

Do what the user approved, nothing more:

- **Drafts (default):** `create_post` with `text` and `targets`, and none of `publish_now`, `scheduled_at` or `queue_id`. Free. Say they are saved as drafts and can be scheduled later.
- **Schedule:** `create_post` with `scheduled_at` in RFC3339 with the offset of that date (daylight saving included), for example `2026-10-20T09:00:00+02:00`. A target may carry its own `scheduled_at`. A time in the past is refused.
- **Queue:** `create_post` with `queue_id` (`"default"` or a Queue id) and no `scheduled_at`. Never copy a time from `preview_queue` into `scheduled_at`.
- **Publish now:** `create_post` with `"publish_now": true`.
- **Existing drafts:** `update_post` with `scheduled_at` or `queue_id` schedules a draft; `publish_post` publishes a draft or scheduled post now.
- **Moving or editing a scheduled post:** `list_posts` with `status: scheduled` to find it, show the new version in the review table next to the old one, then `update_post` after a yes. A published post can only have its text edited, and only on Google Business Profile, on Facebook Page text, photo and album posts, and on X. X allows 5 edits in the 30 minutes after publishing, only with a paid X subscription, and bills each one as a new post.

The same text on the same account within 24 hours is refused (`resource.conflict`). Set `skip_duplicate_check: true` only when the user says they want the same post again.

## 8. Confirm

Call `get_post` for every post created or changed:

- Scheduled or queued: report the `scheduled_at` it returns, in the user's timezone and UTC.
- Published: publishing runs in the background. Call `get_post` again until it reads `published`, `partial` or `failed`, then give each platform's result and link. A target still `publishing` is not a failure: do not retry it.
- `partial` or `failed`: name the platforms that failed and their `error`, and hand over to the failed-post-troubleshooting skill. Never retry on your own.

End with what was saved, scheduled and published, and the post credits used.
