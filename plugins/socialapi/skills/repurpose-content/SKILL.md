---
name: repurpose-content
description: Turns one piece of content (a web page or blog post, pasted text, a transcript, release notes or a video link) into native drafts for every social platform the user has connected through SocialAPI, such as a LinkedIn post, an Instagram caption with a carousel outline, a short-video caption, an X thread, a Threads or Bluesky post and a Google Business Profile update. Writes each one in the brand voice from facts found in the source only, checks each draft against the platform's rules, asks for images or video where a platform needs them, and saves everything as drafts. Publishes nothing without the user's yes. Use when the user says "repurpose this", "turn this blog post into social posts", "make posts from this video", "share our release notes on social", "cross-post this article", "one post for each platform", "content from this transcript", or pastes a link and asks for social media posts.
license: MIT
---

# Repurpose content

Every SocialAPI MCP tool name ends with the short name used in this skill, such as `list_accounts`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without SocialAPI MCP tools but with a shell, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide. The socialapi skill's writing guide says how to write for each platform, its platform reference says what each platform can publish and which `platform_data` it takes, and its tools reference holds every `create_post` field: follow them for every draft.

Never invent a fact, a number, a quote, a price, a date or a customer. Every claim in a draft comes from the source or from the user.

## Confirm first

This skill saves drafts. Drafts (`create_post` with none of `publish_now`, `scheduled_at` or `queue_id`), `validate_post` and `get_constraints` need no confirmation. One call here makes a post public:

- `publish_post`, only after the user has said yes to publishing that exact draft (text, account, media) now

To schedule the drafts, hand over to the post-scheduling skill: it asks for the timezone and shows its review table before anything is scheduled. This skill deletes nothing.

## 1. Read the source

- **Pasted text, transcript, release notes:** use it as given.
- **Web page or blog post:** read it with the host's web tools when there are any; otherwise ask the user to paste the text. Keep the URL: it is the link the posts point to.
- **Video link:** an agent cannot watch a video. Use a transcript or description the host's tools can fetch, or ask the user for the transcript or the key points. Never guess what the video says.
- **Several sources or a long one:** ask which part matters when it is not clear.

Then write down, for yourself and briefly for the user:

- the one message every post carries,
- the facts, numbers and short quotes it rests on, quoted from the source,
- the audience and the call to action (read the page, try the feature, book, buy),
- the link, if there is one.

When the source is thin (a title and a link), say what is missing and ask rather than padding the posts.

## 2. Accounts and brand voice

- `list_brands` when the user has several businesses or clients, then `list_accounts` (with `brand_id`). Write for every connected account that can publish, unless the user named platforms. Messaging-only accounts (WhatsApp, Telegram) and review-only accounts have no posts: leave them out without comment. An account whose status is not active is listed as "needs reconnecting" and skipped.
- Read `.socialapi/brand-voice/<brand-slug>.md` in the user's working folder (the file whose `brand_id` matches; the slug is the brand name in lowercase with hyphens). Write every draft with its Tone, Words to use and avoid, Emoji and hashtags, and Per-platform notes.
- When the file is missing, say once that there is no brand voice profile yet and that the brand-voice skill can build one, then match the tone of the source. On a host without files, use the profile the user saved in their project instructions, if any.

## 3. Write one native draft per platform

Each platform gets its own piece, shaped for how people read there. Follow the socialapi skill's writing guide for length, opening line, structure, hashtags and links, and its section "Sound like a person" for the wording. Do not paste one text everywhere.

| Platform | What to write |
|---|---|
| LinkedIn | A post that opens with the result or lesson, short paragraphs, something the reader can use and a question. The source link goes in `platform_data.linkedin.article_url`, not in the text. Long how-to sources can become a document post (PDF) if the user supplies the file. A company Page (`connection_type` `organization`) speaks as the company; a member profile in the first person |
| Instagram | A caption (hook line, a few short lines, call to action, "link in bio", then hashtags) and a carousel outline: slide 1 the hook, one point per slide, last slide the call to action, 2 to 10 slides, with the words for each slide. Needs `content_type` and images or a video |
| Short video (TikTok, Instagram Reel, YouTube Short, Facebook Reel) | A caption that starts with what the video shows, plus a suggested hook for the first second and on-screen text. YouTube also needs a `title`. Needs the video file. On TikTok, `get_creator_info` gives the privacy levels to use |
| X | One post with the point first, or a thread with `segments` when the source has several points, each with its own image when the source has one; the link in the last segment. A question can become a `poll` in `platform_data.twitter` (2 to 4 options of up to 25 characters, no media) |
| Threads | One complete post of up to 500 characters: an observation or question that invites replies. Threads cannot chain posts through SocialAPI |
| Bluesky | One post of up to 300 characters, link included in the count |
| Facebook | A short post with the news or benefit and a real question; the link in `platform_data.facebook.link` for a preview card |
| Google Business Profile | A short local update (`topicType` `STANDARD`, or `EVENT` or `OFFER` when the source is one) with a `callToAction` button pointing to the link, no hashtags |
| Pinterest | A search-phrase title, a one to three sentence description and the `link`. Needs one image and a `board_id` (`list_pinterest_boards`) |
| Zalo | A short article with a title of up to 150 characters |

Keep each draft to one message from the source. Leave a `[placeholder]` for any fact the source does not give, and point it out.

## 4. Media

- Instagram, TikTok, YouTube and Pinterest cannot publish without media. Ask for it per platform: "For Instagram I need 3 to 5 images for the carousel; for TikTok a vertical video." Offer to save those drafts without media for now; they cannot be published until it is added.
- A public file goes in as `{"source_type": "url", "source": "https://..."}`. A file on the user's computer: only with a shell, `get_media_upload_url`, an HTTP PUT of the bytes within 15 minutes, then `verify_media_upload` and `{"source_type": "media_id", "source": "<media_id>"}`. Otherwise ask for a public link.

## 5. Check each draft

Run `validate_post` for each draft with `account_ids` set to that account, its text, its media, any `segments` and the same `platform_data` you will save. Fix every `errors` entry and run it again. Keep `warnings` for the summary. `validate_post` does not flag a missing Instagram image or video: check that yourself.

## 6. Show and save

Show every draft in full, one block per platform: platform and account, the text, the media it needs or has, the `validate_post` result, and for Instagram the carousel outline.

Then save them as drafts, one `create_post` per platform so each can be scheduled on its own day: `text`, one entry in `targets` with the `account_id` (plus `page_id` for a chosen Facebook Page, `board_id` for Pinterest), `media` when given, and `platform_data`. Do not set `publish_now`, `scheduled_at` or `queue_id`. Drafts are free.

If the user asks to save nothing yet, keep them in the chat and skip the saving.

## 7. What next

Report the drafts saved with their post ids, the ones waiting for media, and the platforms left out and why. Then offer:

- **Schedule them:** the post-scheduling skill takes over: timezone, a review table and a yes before anything is scheduled.
- **Publish one now:** show the draft again and, after a yes, `publish_post` with its post id (1 post credit). Publishing runs in the background: call `get_post` until it reads `published`, `partial` or `failed`, and give the result. On a failure, the failed-post-troubleshooting skill takes over.
- **Edit a draft:** `update_post` on the draft, then `validate_post` again.
