---
name: performance-report
description: Builds client-ready social media performance reports from SocialAPI data. Covers account, brand and post analytics over a period compared with the previous period, follower growth, top posts, what commenters talk about, an agency roll-up across brands, and next steps backed by the numbers, saved as a Markdown file when possible. Use when the user says "how did my account perform", "monthly report", "weekly report", "social media report for my client", "which posts did best", "follower growth", "engagement this month", "compare my platforms", "report across all my brands", or "export my analytics to a spreadsheet".
license: MIT
---

# Performance report

Every SocialAPI MCP tool name ends with the short name used here, such as `list_accounts`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without MCP tools but with a shell, run the same steps with the socialapi CLI as the socialapi skill's CLI guide describes. The socialapi skill's tools reference holds every parameter and response shape.

Report only numbers that a tool returned. Never invent accounts, posts, comments or figures, and never fill a gap with an estimate. When a tool returns nothing, say so in the report.

## 1. Scope and period

1. `list_accounts` first. No accounts: say no social account is connected, offer `connect_account`, and stop. An account whose `status` is not `active` needs reconnecting: name it in the report and leave it out of the figures.
2. Scope:
   - One account: its `account_id` (and `page_id` for one Facebook or LinkedIn Page).
   - One client or business: `list_brands`, then its `brand_id`.
   - Several brands (agency roll-up): every `brand_id` from `list_brands`. See section 6.
3. Period: dates are `YYYY-MM-DD`, both ends inclusive, at most 400 days. With no period given, use the last 30 days ending today and write the exact dates in the report ("12 November to 11 December 2026"). "Last month" means the previous calendar month. Ask for the user's time zone only when it changes the answer; otherwise use `UTC` and say so.
4. The previous period is the same number of days ending the day before `from`.

## 2. Collect the numbers

Run these for the scope (pass `account_id`, `brand_id` or `platform` to narrow them):

| Need | Tool | Notes |
|---|---|---|
| Totals, previous period, per platform, per format, top 10 posts, best publishing slots | `get_analytics_overview` with `from`, `to`, `tz` | Returns `totals` and `previous` already, so one call gives the comparison. Reads stored counters: no platform call, no credit |
| Followers now, follower growth, gained and lost, per account | `get_followers_analytics` with `from`, `to` | Same `account_id`, `brand_id` and `platform` filters as the overview, no `tz`. Never calls a platform. The report's follower figures come from here: see "Follower growth" below |
| Daily follower series and SocialAPI activity for one account | `get_account_analytics` with `account_id`, `from`, `to` | Daily series |
| The same for a brand, summed | `get_brand_analytics` with `brand_id`, `from`, `to` | Daily series, one follower series per platform |
| One post's daily history | `get_post_analytics` with the SocialAPI `post_id` | Starts when SocialAPI first tracked the post |
| Live figures for up to 20 posts | `get_posts_metrics` with `post_ids` | Asks each platform. Use `get_post_metrics` for one post. Adds impressions and reach where the platform reports them |
| Posts by comment count, including posts published outside SocialAPI | `list_inbox_posts` with `sort_by: comments`, `since` set to the start of the period (RFC3339), `limit: 100` | Each row's `id` is the platform post id needed for comments |
| The comments themselves | `list_post_comments` with `inbox_post_id` and `account_id` | Follow `next_cursor` until it is empty |

`get_analytics_overview` fields to read: `totals` and `previous` (`posts`, `engagements`, `likes`, `comments`, `shares`, `saves`, `views`), `by_platform`, `by_format` (`media_type` such as `reel`, `image`, `carousel_album`), `by_day`, `top_posts` (with `permalink`, `platform`, `media_type`, `published_at`, `metrics`), `best_times.cells` (`weekday` 1 Monday to 7 Sunday, `hour`, `posts`, `avg_engagements`), `metrics_synced_at`, `accounts_excluded`.

## 3. Read the numbers correctly

- **Engagements** are likes + comments + shares + saves. Views are reported apart because only some platforms report them. Never add views into engagements.
- **Gauge series** (follower counts such as `instagram_followers_count`, `followers_count`, `page_follows`, `subscriber_count`, `linkedin_follower_count`, `threads_followers_count`) are levels. Growth is the last point minus the first point of the period. Never sum a gauge.
- **Flow series** (`replies_sent`, `dms_sent`, `reviews_answered`, `comments_moderated`, `replies_failed` and the rest) are per-day counts. Sum them over the period.
- **Missing days:** a day without a reading has no point, and `days_spanned` on the next point says how many days its `change` covers. Do not report that change as a one-day jump.
- **History start:** follower history starts when the account is connected (Facebook Pages come with up to 2 years of past counts; on X, when follower history is turned on). If the first point is after `from`, say growth is measured from that date.
- **Brand sums:** read `subjects_counted` on each point. A day with fewer subjects than usual had fewer accounts reporting: call it a gap in the data, never a drop.
- **Excluded accounts:** when `accounts_excluded` is above 0, some accounts lack the analytics permission and are not in the figures. Say how many.
- **Freshness:** quote `metrics_synced_at` as "figures as of ...". When it is absent, say the counters have not been refreshed yet.
- **Change in percent:** (current − previous) ÷ previous × 100, rounded to one decimal. When previous is 0, write "new" instead of a percentage.
- **Small samples:** with fewer than 5 posts in a group (platform, format, time slot), say the sample is small before drawing anything from it.
- Reach, impressions and views exist only where `get_post_metrics` or `get_posts_metrics` return them. Do not compare reach between platforms that measure it differently.

### Follower growth

`get_followers_analytics` returns `data` with `from`, `to` (the days it covers, which the plan's history depth can move later than asked), `totals`, `by_day`, `by_account`, `coverage` and `accounts_excluded`. Read it this way:

- **Followers now:** `totals.followers` sums the latest reading of every row that has one. It covers `coverage.subjects_counted` of `coverage.subjects_total` accounts: when the two differ, write it ("12,400 followers across 4 of 6 accounts") and name the others with their reason.
- **Change over the period:** `totals.change` and `totals.change_percent` sum the rows that have a change (`totals.change_accounts` of them). When `change` is absent, no row has two readings yet: write "not enough history yet", never 0.
- **Per account:** `by_account` has one row per account, sorted by `followers`, rows without a figure last. Facebook accounts, and Instagram accounts connected through Facebook Login, give one row per Page, with `page_id`: SocialAPI's own Page ID, the one `get_account_analytics` takes as `page_id`, never the platform's. Every LinkedIn connection is one account with one row and no `page_id`: a company Page and a member profile each have their own row. `followers` is the latest reading in the period and `followers_day` its day. Ad accounts (Meta Ads, Google Ads, TikTok Ads) have no row.
- **Where the change counts from:** a row's `change` is its latest reading minus its first reading in the period, and `change_from` is the day of that first reading. When `change_from` is later than `from`, recording began inside the period: write "+320 since 14 November", not "+320 this month". A row without `change` has fewer than two readings. `change_percent` is the change over that first reading.
- **Gained and lost:** `gained` and `lost` are the platform's own daily figures summed over the period. They may not add up to the change: report them beside it, never in its place, never work out the change from them, and never work out a loss from two counts. When either is absent, the platform gave no daily figure in the period: leave it out of the report, never write 0 in its place. Facebook and YouTube give both; TikTok gives both for TikTok Business Accounts only (another TikTok account has neither); Instagram and LinkedIn company Pages give gained only; the other platforms and LinkedIn member profiles give neither. In `totals`, `gained` and `lost` cover `gained_accounts` and `lost_accounts` rows.
- **Rows without a figure:** a row with `unavailable_reason` has no `followers`. Name the account with its reason, never as 0, and keep it out of every sum (the totals already leave it out):

| `unavailable_reason` | What to write |
|---|---|
| `not_supported` | The platform gives no follower count SocialAPI can use (Telegram, WhatsApp, Google Business Profile, App Store Connect) |
| `history_not_allowed` | Pinterest shows today's count only, because Pinterest does not allow keeping it |
| `opt_in_required` | Follower history is off for this X account. Turning it on has a price: X bills each daily reading to the user's own X app, about $0.01 a day, $0.30 a month per account. Ask the user before turning it on (`update_account_permissions` with `follower_history_enabled: true`); never turn it on from this skill without a yes |
| `permission_missing` | Analytics is allowed for the account, but the platform did not grant what follower data needs. Reconnecting the account and granting it fixes that |
| `no_reading_yet` | The platform has a follower count, but none is recorded yet, for example an account connected today. History starts when the account is connected |

- **YouTube:** `rounded` set to true means YouTube rounded the subscriber count (it does from 1,000 subscribers). Write "about 12,000 subscribers" and do not read a small change as growth or loss.
- **Days:** days are the platform's own days: each row's `day_tz` names its boundary. When the top-level `day_tz` is `mixed`, a daily total in `by_day` adds days that do not start at the same hour: say so, and do not compare single days across platforms.
- **Daily totals:** each `by_day` entry sums `followers` over `accounts` rows. When `accounts` rises, an account's recording began that day: that jump is not growth.
- **Excluded accounts:** `accounts_excluded` counts accounts where the analytics permission is turned off. They are left out: say how many.

## 4. Top posts and what commenters talk about

1. Top posts: `top_posts` from the overview, in the order of `sort` (`engagements` by default; pass `sort: comments`, `likes`, `shares` or `views` when the user cares about one metric). Also name the weakest posts from the period when there are 6 or more.
2. For the 3 posts with the most comments in the period, read the comments with `list_post_comments`. Leave out rows with `is_owner: true` (the account's own replies).
3. Group what people say into 3 to 5 themes (questions, praise, complaints, requests, prices, delivery...). For each theme give the count of comments and quote 1 or 2 short comments word for word, without the author's name.
4. Note questions that never got a reply (`has_replies: false`) as an action, but do not reply from this skill: answering is the inbox-triage skill's job and needs the user's approval of each text.

## 5. The report

Write Markdown a client can read without editing. Follow this outline, and leave out a section only when it has no data, saying why in one line.

```markdown
# <Brand or account> social media report
<from> to <to> · compared with <previous from> to <previous to> · figures as of <metrics_synced_at>

## Summary
Three sentences: the main result, the biggest change, the one thing to do next.

## Headline numbers
| Metric | This period | Previous | Change |
|---|---|---|---|
| Posts published | ... | ... | ...% |
| Engagements | ... | ... | ...% |
| Views (platforms that report them) | ... | ... | ...% |
| Followers (<subjects_counted> of <subjects_total> accounts) | ... | | +... (...%) |

## Followers
| Account | Platform | Followers | Change | Since | Gained | Lost |
|---|---|---|---|---|---|---|
| ... | ... | ... | +... (...%) | <change_from> | ... | ... |
| ... | Pinterest | no figure: Pinterest shows today's count only, because Pinterest does not allow keeping it | | | | |

## By platform
| Platform | Posts | Engagements | Engagements per post | Views |

## By format
| Format | Posts | Engagements | Engagements per post |

## Top posts
| # | Post (first words) | Platform | Format | Published | Engagements | Link |

## What the audience talks about
- Theme (n comments): "quote"

## Activity handled
Replies, DMs, review replies and moderation performed in the period (summed flows).

## Next steps
1. Step tied to a number above.
2. ...
3. ...

## Notes on the data
Gaps, excluded accounts, accounts needing reconnection, accounts without a follower figure and why, rounded YouTube counts, days cut on `mixed` boundaries, small samples.
```

Next steps: exactly three, each citing a number from the report (a format that earns more per post, a weekday and hour from `best_times` with its `avg_engagements` and post count, a topic that drew the most comments, an unanswered-question count). Describe what went together, never claim that one thing caused another. `best_times` describes when past posts did well, not when the audience is online: say that when you use it.

### Save the file

When the host can write files, save the report as `socialapi-report-<scope-slug>-<from>-to-<to>.md` in the user's working folder and give the path. Otherwise show the whole report in the reply so the user can copy it.

## 6. Agency roll-up across brands

1. `list_brands`. For each brand: `get_analytics_overview` with its `brand_id` and the same `from`, `to`, `tz`, and `get_followers_analytics` with its `brand_id`, `from` and `to` for follower growth.
2. One summary table, one row per brand: posts, engagements, change against the previous period, followers and follower growth with how many accounts they cover, top post link. Sort by engagements, highest first.
3. Then one short section per brand with its own three next steps.
4. A brand whose accounts all need reconnecting, or with nothing published in the period, still gets a row with "no data" and the reason.
5. The all-brands total row comes from one `get_analytics_overview` call without `brand_id`, which covers every account the connection can read and gives its own previous-period comparison.

## 7. Spreadsheet export

When the user wants a downloadable file of an account's post data:

1. `create_export` with the `account_id` (one account per export). `include_transcript` and `include_vision` add video transcripts and visual analysis on plans that allow them.
2. Poll `get_export` with the returned `id` until `status` is `completed` or `failed`. `processed_videos` of `total_videos` shows progress.
3. When completed, share `result.excel_url` at once: it works for 15 minutes only. `result.report_url` is the hosted report page. `get_export_videos` returns the per-video rows if you want them in the Markdown report.
4. `list_exports` shows the last 50 exports, to find an earlier one.

Plan limits apply: the free plan allows 2 exports a month, 7 days between exports of the same account, and 30 videos per export, and only one export runs at a time. A `billing.export_limit`, `billing.export_cooldown` or `billing.export_concurrent` error means one of those limits was reached: say which, do not retry.

## 8. Recurring reports

This skill runs only when the user asks. It does not schedule itself and nothing runs it in the background. When the user wants a weekly or monthly report:

- If their agent host offers scheduled or recurring tasks, tell them to schedule a prompt such as "Build the monthly SocialAPI performance report for <brand>, last calendar month, and save it as a file".
- If they run agents from a terminal, they can trigger that same prompt from their system scheduler (cron, Task Scheduler) through their host's non-interactive mode, or script the calls with the socialapi CLI (see the socialapi skill's CLI guide).
- Never say the report "will be sent" or "is scheduled" unless the user has set that up themselves.

## Errors

| Error | Meaning |
|---|---|
| `validation.range_too_wide` | More than 400 days. Split the period |
| `validation.range_inverted`, `validation.from_invalid`, `validation.to_invalid` | Fix the dates (`YYYY-MM-DD`, `from` not after `to`) |
| `validation.tz_invalid` | Use an IANA zone such as `Europe/Paris` |
| `account.permission_missing` | The account lacks the analytics permission. Name it and leave it out |
| `account.not_found`, `resource.not_found` | Wrong id: call `list_accounts` or `list_brands` again, never guess |
| `account.reconnection_required` | The account needs reconnecting: offer `connect_account` |

For any other error, read the `code` and message out and follow the socialapi skill's error table.
