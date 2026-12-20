# What each platform supports

A "no" is final: the tool returns `resource.not_supported` or the sentence "Operation not supported for this platform" (`account.platform_unsupported` for reviews and for posts aimed at Telegram or App Store Connect, `automation.platform_unsupported` for Automations), and retrying never changes it. Tell the user which platform cannot do it and offer one that can.

Every platform and every operation is open on every plan, except WhatsApp template messages and visual analysis in exports, which need a paid plan.

## Platform values

| Platform | `platform` value | Connects with | Notes |
|---|---|---|---|
| Instagram | `instagram` | OAuth: Instagram Login (default) or Facebook Login (`connection_type: "facebook_login"`) | Professional (Business or Creator) account. Facebook Login needs a linked Facebook Page and unlocks liking comments, deleting published posts and paid-partnership labels |
| Facebook | `facebook` | OAuth | Pages. One login can hold several Pages: see `list_account_pages` |
| Threads | `threads` | OAuth | |
| TikTok | `tiktok` | OAuth | The default connection reads comments and mentions. A creator connection (`connection_type: "creator"`) publishes only |
| X | `twitter` | OAuth, through the user's own X developer app | X rate, credit and permission errors come from that app's X plan. DMs cover the last 30 days |
| YouTube | `youtube` | OAuth | One account per channel |
| LinkedIn | `linkedin` | OAuth | Member profiles and company Pages both use `linkedin`; `connection_type` is `profile` or `organization`. `linkedin_page` is refused when connecting |
| Google Business Profile | `google` | OAuth | One account per Business Profile location |
| Pinterest | `pinterest` | OAuth | Boards instead of Pages |
| WhatsApp | `whatsapp` | OAuth | WhatsApp Business number. `onboarding: "business_app"` keeps a number in use on the WhatsApp Business app |
| Telegram | `telegram` | Bot token from @BotFather | A bot |
| Zalo | `zalo` | OAuth | Official Account |
| Bluesky | `bluesky` | App password | DMs need an app password that allows direct messages |
| App Store Connect | `app_store_connect` | App Store Connect API key | One app per account. Reviews only |

## Comments, DMs, mentions, reviews

| Platform | Read comments | Reply | Hide | Delete | Like | Private reply | DMs | Mentions | Reviews |
|---|---|---|---|---|---|---|---|---|---|
| Instagram | yes | yes [1] | yes | yes | Facebook Login only | yes | read and send [2] | partial [3] | no |
| Facebook | yes | yes | yes | yes | yes | yes | read and send [2] | partial [3] | no |
| Threads | yes | yes | yes [4] | own replies only | no | no | no | yes [5] | no |
| TikTok | yes [6] | yes [6] | others' comments only | own comments only | yes | no | no | Business accounts [7] | no |
| X | yes | yes | replies to own posts only | own replies only | usually refused [8] | no | read and send, text only | read only | no |
| YouTube | yes | yes | yes | yes | no | no | no | no | no |
| LinkedIn company Page | yes | yes | no | yes | yes | no | no | yes | no |
| LinkedIn member profile | no (cannot list) | yes | no | yes | yes | no | no | no | no |
| Google Business Profile | no | no | no | no | no | no | no | no | yes |
| Pinterest | no | no | no | no | no | no | no | no | no |
| WhatsApp | no | no | no | no | no | no | read and send [9] | no | no |
| Telegram | no | no | no | no | no | no | read and send [9] | no | no |
| Zalo | no | no | no | no | no | no | read and send | no | no |
| Bluesky | yes | yes | threads it started [10] | own replies only | no | no | read and send, text only | read and reply | no |
| App Store Connect | no | no | no | no | no | no | no | no | yes |

1. On Instagram a reply needs `comment_id`: replying to the post itself is not supported. Replies nest one level deep.
2. Instagram and Facebook accept a DM only within 24 hours of the person's last message. `message_tag: HUMAN_AGENT` extends that to 7 days on Instagram Login only, for replies a team member writes, once support enabled it. Quick replies and buttons display on Instagram and Facebook; WhatsApp takes up to 3 postback buttons or one url button.
3. Instagram: `get_mentions` returns media the account is tagged in; caption and comment @mentions arrive only as `mention.received` webhook events. Facebook: posts that tag the Page; comment mentions arrive as events. `reply_to_mention` works on both.
4. Threads hides direct replies from other accounts to the account's own posts only. An account connected before 2026-10-17 gets an authorization error until it is reconnected.
5. Threads mentions need the `threads_manage_mentions` permission; many accounts get an error. Report it rather than retrying.
6. TikTok comments work on the default connection only. A creator connection, and an account connected before 2026-10-13 until it is reconnected, has no comments and no mentions.
7. TikTok mentions: Business accounts only. `reply_to_mention` answers mentions made in a comment only; a caption mention is refused.
8. X refuses likes for apps on most X access plans.
9. WhatsApp and Telegram conversations appear only after the person has messaged the account, and `send_dm` answers inside them. WhatsApp accepts a free-form reply only within 24 hours of the customer's last message.
10. Bluesky hides replies in threads the account started, at most 300 per thread.

More rules:
- `moderate_comment` follows the Hide and Delete columns; on LinkedIn only `delete` works.
- Private replies: Instagram and Facebook, once per comment, within 7 days of it.
- Stories (`list_instagram_stories`): Instagram only.
- Reviews (`list_review_accounts`, `get_reviews`, `reply_to_review`): Google Business Profile and App Store Connect only. A review has one business reply; replying again replaces it, and no tool deletes it. Google may answer `state: PENDING` while it checks the reply. An App Store response can take up to 24 hours to appear.
- Automations: Instagram and Facebook only. The Follow gate is Instagram only.
- Typing indicators and seen receipts (`send_sender_action`): Instagram, Facebook and WhatsApp.

## Publishing

| Platform | Publish and schedule | Text only | Media | Edit after publishing | Delete or unpublish | First comment |
|---|---|---|---|---|---|---|
| Instagram | yes | no | image, video, carousel, story | no | Facebook Login only [1] | yes |
| Facebook | yes | yes | image, video, album, reel, story | text of text, photo and album posts | yes | yes (not on stories) |
| Threads | yes | yes | image, video, carousel | no | yes | no |
| TikTok | yes | no | video, photo carousel | no | no [1] | no |
| X | yes | yes | up to 4 images or one video | no | yes | no |
| YouTube | yes | no | one video | metadata, outside these tools | yes | yes |
| LinkedIn | yes | yes | image, images, video, document, link | no | yes | no |
| Google Business Profile | yes | yes | one image | text and button | yes | no |
| Pinterest | yes | no | one image or one video | no | yes | no |
| Zalo | yes | yes | none (text articles) | no | yes | no |
| Bluesky | yes | yes | up to 4 images or one video | no | yes | no |
| WhatsApp, Telegram, App Store Connect | no | | | | | |

1. A published post on TikTok, or on Instagram connected with Instagram Login, cannot be removed through SocialAPI: `delete_post` reports the target as `not_supported`, and the user deletes it in the app.

`get_constraints` gives the exact limits; the main ones are in the writing guide (writing.md). `get_account_limits` reports the platform's own quotas on Instagram, Threads, YouTube, WhatsApp and Bluesky (X returns an empty map). It returns no usable quota for a Zalo account: do not call it for one.

### What `platform_data` takes

At the post level, key it by platform (`{"instagram": {...}}`); in a target's own `platform_data`, send the fields flat. Unknown keys are ignored.

- **Instagram** (required): `content_type` `feed` (one image), `carousel` (2 to 10 items, images and videos), `reel` (video) or `stories` (one image or a 3 to 60 second video, no caption). Optional: `alt_text`, `location_id`, `collaborators` (up to 3 usernames), `share_to_feed` and `cover_url` (reel), `user_tags`, `is_ai_generated`; `is_paid_partnership` and `branded_content_sponsor_ids` on Facebook Login only.
- **Facebook**: `content_type` `reel` or `stories` (omit for feed posts), `link` (link preview), `cta_type` with `cta_link`, `alt_text`, `title` (video, reel), `cover_url`, audience `min_age`, `max_age`, `countries`, `place`. A target's `page_id` picks the Page, otherwise the default Page posts.
- **Threads**: `link_attachment` (at most 5 links per post), `poll_attachment` (text posts, 2 to 4 options), `topic_tag`, `alt_text`, `threads.reply_control`, `quote_post_id`, `is_spoiler_media`. Chaining several posts into one thread is unavailable.
- **TikTok**: call `get_creator_info` first. `privacy_level` must be one it lists (required for photos and on a creator connection; a video on the default connection publishes publicly). `media_type` `video` or `photo`, `post_mode` `direct` (default) or `inbox` (sends a draft to the TikTok app), `disable_comment`, `disable_duet`, `disable_stitch`, `brand_content_toggle`, `brand_organic_toggle`, `is_aigc`, `video_cover_timestamp_ms`, `photo_cover_index`, `auto_add_music`, `description` (photo caption up to 4000 characters; the post `text` is then the title). A target still `publishing` may already be live: do not retry it.
- **X**: `segments` on the post chains a native thread. `platform_data`: `twitter.reply_settings`, `community_id`, `made_with_ai`, `paid_partnership`, `in_reply_to_tweet_id`.
- **YouTube**: top-level `title` is required (up to 100 characters); `text` is the description. `visibility` `public` (default), `unlisted` or `private`. `platform_data`: `tags`, `category_id`, `made_for_kids`, `playlist_id`, `cover_url` (thumbnail), `notify_subscribers`, `contains_synthetic_media`, and `youtube.publish_at`, YouTube's own scheduling time (requires `private`).
- **LinkedIn**: `article_url`, `article_title`, `article_description` (link post), `cta_label` with `cta_url`, `alt_text`, `alt_texts`, `media_title` (also titles a document), `disable_reshare`. `visibility` `connections_only` works on member profiles only. Documents (PDF, PPT, PPTX, DOC, DOCX) publish on LinkedIn only.
- **Google Business Profile**: `topicType` `STANDARD` (default), `EVENT` (with `event.title` and `event.schedule`), `OFFER` (with `offer`) or `ALERT`; `callToAction` `{"actionType": "LEARN_MORE", "url": "https://..."}` with `BOOK`, `ORDER`, `SHOP`, `LEARN_MORE`, `SIGN_UP` or `CALL` (no url); `languageCode`. The top-level `title` is not used.
- **Pinterest**: `board_id` is required on every target (`list_pinterest_boards`). `platform_data.pinterest`: `title` (up to 100 characters), `description` (up to 800, replaces `text`), `link` (up to 2048), `alt_text` (up to 500), `cover_image_url` (a video cover image; without it an early frame of the video is the cover). Only the first media item is used: one image or one video.
- **Zalo**: no `platform_data`. The article title is `title`, or `text` when no title is sent; Zalo limits it to 150 characters. Images and videos are ignored.
- **Bluesky**: no `platform_data` fields to set.

### Scheduling

Every publishing platform accepts `scheduled_at` and `queue_id`. SocialAPI holds the post and publishes it at that time (YouTube can also schedule natively). A scheduled post is never failed by a posting cap or a platform pause: it goes out late. One delivery attempt is made per target; a failed one is final until `retry_post`.

## Analytics

| Platform | Live post metrics | Daily history |
|---|---|---|
| Instagram, Facebook, Threads, TikTok, YouTube | yes | yes |
| Bluesky | yes | yes |
| X | yes | partial |
| Zalo | views and shares | yes |
| LinkedIn | no | company Page posts only |
| Google Business Profile, Pinterest | no | no |
| WhatsApp, Telegram, App Store Connect | no | no |

Follower history covers Instagram, Facebook Pages, Threads, TikTok, YouTube, LinkedIn, Bluesky and Zalo, from the day SocialAPI started tracking the account.
