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
| X | `twitter` | OAuth, through the user's own X developer app | X bills that app for what is read and written, even where SocialAPI takes no credit. X rate, credit and permission errors come from that app's X plan. DMs cover the last 30 days |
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
| X | yes | when mentioned or quoted [11] | replies to own posts only | own replies only | usually refused [8] | yes, text only | read and send [12] | read and reply | no |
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
11. X accepts a reply only to a post or comment that mentions or quotes the account, or that the account wrote. Any other reply returns `platform.twitter.reply_restricted`. A reply can carry one image.
12. An X message carries text, or one image, GIF or video with an optional caption. `send_dm` sends text only: send media with the CLI or the REST API. For a conversation with `encrypted: true`, see "Encrypted chats on X" below.

More rules:
- `moderate_comment` follows the Hide and Delete columns; on LinkedIn only `delete` works.
- Private replies: Instagram and Facebook, once per comment, within 7 days of it. On X, text without buttons; a person who does not accept messages from the account gives a `platform.twitter.dm_...` error.
- X only: search, reposts, bookmarks, Lists, mutes, followers, liked posts, trends, Communities, Spaces and Articles, with the X tools of the tools reference. Some need an extra permission, asked for with `extra_permissions` when connecting.
- Stories (`list_instagram_stories`): Instagram only.
- Reviews (`list_review_accounts`, `get_reviews`, `reply_to_review`): Google Business Profile and App Store Connect only. A review has one business reply; replying again replaces it, and no tool deletes it. Google may answer `state: PENDING` while it checks the reply. An App Store response can take up to 24 hours to appear.
- Automations: Instagram and Facebook only. The Follow gate is Instagram only.
- Typing indicators and seen receipts (`send_sender_action`): Instagram, Facebook and WhatsApp.

### Encrypted chats on X

X encrypts one-to-one chats between accounts that both set up X Chat, and more chats change over from 1 January 2027. A conversation with `encrypted: true` is encrypted on X, whether or not SocialAPI can read it. What you can do with it depends on the `encrypted_chat_mode` that `list_accounts` returns for the X account:

| `encrypted_chat_mode` | Name in the dashboard | One-to-one encrypted chats |
|---|---|---|
| `off` (default) | Off | New messages do not arrive, and `send_dm` returns `platform.twitter.chat_encrypted` |
| `passthrough` | Pass-through | Listed without text or messages, because the user's own software decrypts them. `send_dm` returns `platform.twitter.chat_encrypted` |
| `decrypt` | Decrypt on SocialAPI | `list_messages` and `send_dm` work as for any other DM |

- Before you answer an encrypted chat, read `capabilities` on the conversation. `max_text_length` is 0 when SocialAPI cannot answer it: do not send. In a chat you can answer it is 3000, but `send_dm` still takes 1000 bytes.
- Encrypted group chats stay locked in every mode: they are not in `list_conversations` and send no webhook event. X DMs that are not encrypted work in every mode.
- `private_reply_to_comment` to a person whose chat with the account is encrypted works in `decrypt`. In the other modes it returns `platform.twitter.chat_encrypted`.
- After `platform.twitter.chat_encrypted`, do not retry. The user answers in X or, for a one-to-one chat, turns on Decrypt on SocialAPI. When it is already on, the dashboard shows what is missing: a PIN reset in X, for example, means entering the PIN there again.
- The user changes the mode and enters the PIN in the SocialAPI dashboard: Settings > Integrations > Twitter integration, section "Encrypted chats", in the row of that X account. No tool does it, and no tool takes the X Chat PIN. Never ask for the PIN. If the user writes it in the conversation, do not use or repeat it, and send them to the dashboard.
- SocialAPI does not store the PIN. It keeps the key that the PIN unlocks, sealed, until the user turns the mode off.
- In `decrypt`, the X account that owns the X app gets its chat history. Other accounts connected through the same app get the messages from the setup on.
- Pass-through and Decrypt make calls that X charges to the user's X app: about $0.01 per chat message received in real time while `realtime_events_enabled` is on. X has not published its prices for reading and sending.

## Publishing

| Platform | Publish and schedule | Text only | Media | Edit after publishing | Delete or unpublish | First comment |
|---|---|---|---|---|---|---|
| Instagram | yes | no | image, video, carousel, story | no | Facebook Login only [1] | yes |
| Facebook | yes | yes | image, video, album, reel, story | text of text, photo and album posts | yes | yes (not on stories) |
| Threads | yes | yes | image, video, carousel | no | yes | no |
| TikTok | yes | no | video, photo carousel | no | no [1] | no |
| X | yes | yes | up to 20 photos, one GIF or one video | text, with a paid X subscription [2] | yes | yes |
| YouTube | yes | no | one video | metadata, outside these tools | yes | yes |
| LinkedIn | yes | yes | image, images, video, document, link | no | yes | no |
| Google Business Profile | yes | yes | one image | text and button | yes | no |
| Pinterest | yes | no | one image or one video | no | yes | no |
| Zalo | yes | yes | none (text articles) | no | yes | no |
| Bluesky | yes | yes | up to 4 images or one video | no | yes | no |
| WhatsApp, Telegram, App Store Connect | no | | | | | |

1. A published post on TikTok, or on Instagram connected with Instagram Login, cannot be removed through SocialAPI: `delete_post` reports the target as `not_supported`, and the user deletes it in the app.
2. X allows 5 edits in the 30 minutes after publishing. Each edit is a new version with its own `platform_post_id`, and X bills it as a new post. A post with a poll, a post in a Community and a reply to someone else's post cannot be edited.

`get_constraints` gives the exact limits; the main ones are in the writing guide (writing.md). `get_account_limits` reports the platform's own quotas on Instagram, Threads, YouTube, WhatsApp and Bluesky, and on X the credits and post reads left on the user's X developer app. It returns no usable quota for a Zalo account: do not call it for one.

### What `platform_data` takes

At the post level, key it by platform (`{"instagram": {...}}`); in a target's own `platform_data`, send the fields flat. Unknown keys are ignored.

- **Instagram** (required): `content_type` `feed` (one image), `carousel` (2 to 10 items, images and videos), `reel` (video) or `stories` (one image or a 3 to 60 second video, no caption). Optional: `alt_text`, `location_id`, `collaborators` (up to 3 usernames), `share_to_feed` and `cover_url` (reel), `user_tags`, `is_ai_generated`; `is_paid_partnership` and `branded_content_sponsor_ids` on Facebook Login only.
- **Facebook**: `content_type` `reel` or `stories` (omit for feed posts), `link` (link preview), `cta_type` with `cta_link`, `alt_text`, `title` (video, reel), `cover_url`, audience `min_age`, `max_age`, `countries`, `place`. A target's `page_id` picks the Page, otherwise the default Page posts.
- **Threads**: `link_attachment` (at most 5 links per post), `poll_attachment` (text posts, 2 to 4 options), `topic_tag`, `alt_text`, `threads.reply_control`, `quote_post_id`, `is_spoiler_media`. Chaining several posts into one thread is unavailable.
- **TikTok**: call `get_creator_info` first. `privacy_level` must be one it lists (required for photos and on a creator connection; a video on the default connection publishes publicly). `media_type` `video` or `photo`, `post_mode` `direct` (default) or `inbox` (sends a draft to the TikTok app), `disable_comment`, `disable_duet`, `disable_stitch`, `brand_content_toggle`, `brand_organic_toggle`, `is_aigc`, `video_cover_timestamp_ms`, `photo_cover_index`, `auto_add_music`, `description` (photo caption up to 4000 characters; the post `text` is then the title). A target still `publishing` may already be live: do not retry it.
- **X**: `segments` on the post chains a native thread, each with its own `media`. `platform_data`: `twitter.reply_settings` (`following`, `mentionedUsers`, `subscribers` or `verified`), `community_id`, `made_with_ai`, `paid_partnership`, `poll` (`{"options": ["Yes", "No"], "duration_minutes": 1440}`: 2 to 4 options of up to 25 characters, 5 to 10080 minutes, no media), `clip` (`post_id`, `start_seconds`, `end_seconds`: 5 to 60 seconds of another post's video), `quote_tweet_id` (X accepts it only from apps on its Enterprise plan), `card_uri`, `direct_message_deep_link`. With media: `alt_texts` (images, one text per item in order, up to 1000 characters, `""` to skip one), `tagged_user_ids` (photos, up to 10 X user ids), `media_countries` (two-letter codes of the only countries that see it), `sensitive_media` (`adult_content`, `graphic_violence`, `other`). With one video: `cover_url`, `subtitles` (`url` of an SRT file, `language`, `name`), `media_title`, `media_description`, `media_call_to_action` (`visit_site`, `watch_now` or `app_install`).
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
| X | yes | posts, with `post_series_enabled` on |
| Zalo | views and shares | yes |
| LinkedIn | no | company Page posts only |
| Google Business Profile, Pinterest | no | no |
| WhatsApp, Telegram, App Store Connect | no | no |

Follower history covers Instagram, Facebook Pages, Threads, TikTok, YouTube, LinkedIn, Bluesky and Zalo, from the day SocialAPI started tracking the account.
