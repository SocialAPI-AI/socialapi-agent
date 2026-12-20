---
name: failed-post-troubleshooting
description: Finds out why a social media post failed or only partly published through SocialAPI. Finds the post, reads each platform's error, explains it in plain words, fixes the cause (reconnecting an account, adding media, a board or a privacy level, correcting the text), and retries the failed platforms only after the user says yes, then checks the result. Use when the user says "my post failed", "it didn't publish", "the post isn't showing on Instagram", "my scheduled post didn't go out", "it says partial", "publishing error", "retry my post", "why did it fail", or shares an error code from a post.
license: MIT
---

# Failed post troubleshooting

Every SocialAPI MCP tool name ends with the short name used in this skill, such as `list_accounts`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without SocialAPI MCP tools but with a shell, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide. The socialapi skill's tools reference holds the post fields, statuses and error codes, and its platform reference says what each platform supports: follow them for every call.

Never invent a post, an error or a cause. Explain only what `get_post` and the other tools return; when the error does not say why, say so.

## Confirm first

These calls publish again. Make each one only after the user has said yes to the exact post, the platforms it goes to and, for a new post, the exact text:

- `retry_post` (1 post credit)
- `create_post` with `"publish_now": true` or `scheduled_at`, when a new post replaces a partial one (step 4)
- `update_post` on a post that is `scheduled` or `published`

`update_post` on a `failed` post, reads and `validate_post` need no confirmation: editing a failed post does not publish it. This skill deletes nothing: send the user to the socialapi skill for that.

## 1. Find the post

- The user gave an id or a link: `get_post` with that `post_id` (a SocialAPI post id or a platform post id).
- Otherwise: `list_posts` with `status: failed`, then `status: partial`, with `sort: created_desc`. Narrow with `platform`, `brand_id`, `from`, `to` or `search` (words from the text). A scheduled post that never went out reads `failed` here too.
- Several candidates: list them (date, platforms, first words of the text) and ask which one.
- Nothing failed or partial: say so. A post still `publishing` is not a failure: publishing runs in the background and may already be live, so check `get_post` again in a minute instead of retrying. A post still `scheduled` has not reached its time.

## 2. Read each platform's error

`get_post` returns one entry per platform in `targets`, each with `platform`, `account_id`, `status` and, when it failed, an `error` with `code`, `message`, `category` and `caused_by`.

- `partial`: some platforms published and others failed. Name both, with the link of the ones that are live.
- `caused_by: user`: the content, the media or the account connection must change before a retry can work.
- `caused_by: platform`: the platform refused or was unavailable. A retry can work once the cause is gone.
- `caused_by: system`: SocialAPI failed. One retry is reasonable; if it fails again, tell the user to write to support@social-api.ai with the post id.
- When the `message` is vague, `list_events` with `resource_id` set to the post id and `category: post` shows what each platform answered (its `error_message`).

## 3. Explain and fix

For each failed platform, one plain sentence on what went wrong, then the fix. Use the error tables in the socialapi skill and its tools reference; the usual causes:

| Error | In plain words | Fix |
|---|---|---|
| `account.reconnection_required`, `platform.<name>.auth`, `platform.<name>.unauthorized`, `platform.<name>.insufficient_scope`, `publishing.delivery.account_load_failed`, or the account's status in `list_accounts` is not active | The platform no longer lets SocialAPI post for this account | `connect_account` for that platform; the user opens the link, then retry |
| `account.permission_missing` | The account was not allowed to publish when its time came | Add the publishing permission (the socialapi skill covers account permissions), then retry |
| Instagram without image or video, or without `content_type` | Instagram cannot publish text alone | Add media and `platform_data.instagram.content_type` |
| TikTok privacy level refused | The account cannot post with that audience | `get_creator_info`, then a privacy level it lists |
| `validation.board_id_required` | Pinterest needs a board | `list_pinterest_boards`, then a `board_id` on the target |
| `publishing.delivery.page_resolve_failed` | The Facebook Page could not be found | `list_account_pages`, then the right `page_id` |
| Media not reachable, `media.not_found`, wrong format or size | The platform could not fetch or accept the file | A public `https` link, or an upload verified with `verify_media_upload`; `get_constraints` gives the formats and sizes |
| `validation.*`, `validation.publish`, `publishing.validation_failed` | The content breaks a platform rule; `message` and `field` say which | Correct it and run `validate_post` until it has no `errors` |
| `publishing.velocity_limit`, `platform.<name>.rate_limit`, `platform.<name>.throttled` | Too many posts in a short time | Wait `retry_after_seconds` (60 when absent), then retry |
| `resource.not_supported` | The platform cannot do this at all | Retrying never helps: offer another format or platform |
| `resource.conflict` | The same text already went out on that account in the last 24 hours | Change the text, or set `skip_duplicate_check: true` if the user wants it again |
| `validation.post_limit_exhausted` | The plan's posts for this period are used up | `get_usage` shows `period_end`, when credits reset |
| `publishing.delivery.timeout`, `platform.<name>.publish_failed`, `system.internal` | Sending did not finish or the platform gave no reason | Check the account on the platform first: the post may be live. Retry once if it is not |

A Zalo target failing with `platform.zalo.article_processing` may still publish: ask the user to check the Official Account before retrying, or a retry creates a second article.

### Changing the content

- A `failed` post: `update_post` with the corrected fields (`text`, `media`, `targets`, `platform_data`). Run `validate_post` on the result first. The edit does not publish anything.
- A `partial` post cannot be edited for the failed platforms alone: an edit would change the platforms already live. Create a new post for the failed accounts only with `create_post`, show its text, and publish or schedule it after a yes.

## 4. Retry

Before retrying, show what will happen and wait for a yes, for example: "Retry Instagram and TikTok on the 20 October post? LinkedIn is already live and will not be sent again. This uses 1 post credit."

- `retry_post` with the `post_id` resends every target that failed or was edited since, on a `failed` or `partial` post. Published targets are never sent again.
- Then call `get_post` until it reads `published`, `partial` or `failed`, and report each platform's result with its link. Never say it worked before that.
- The same error again: do not retry in a loop. Say what is still wrong and what the user needs to do.

End with what was fixed, what was retried, the result per platform, and the post credits used.
