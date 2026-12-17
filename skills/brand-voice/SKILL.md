---
name: brand-voice
description: Builds or updates a brand voice profile from the brand's own published posts and its own replies to comments, read through SocialAPI, with at most three questions to the user (audience, words to avoid, emoji or not). Saves one profile file per brand that the other SocialAPI skills read when they draft posts and replies, and on update shows what changed. Use when the user says "learn our brand voice", "set up my tone of voice", "how do we sound on social", "write like us", "update the brand voice", "our replies sound off", "make a style guide from our posts", or starts drafting for a brand that has no voice profile yet.
license: MIT
---

# Brand voice

Every SocialAPI MCP tool name ends with the short name used in this skill, such as `list_accounts`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without SocialAPI MCP tools but with a shell, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide. The socialapi skill's tools reference holds every parameter, id, pagination rule and response shape, and its writing guide says what works on each platform: follow them for every call.

Never invent a post, a reply, a quote or a number. Every trait in the profile comes from what the brand published or from the user's answers, and every example is quoted word for word.

## Confirm first

This skill only reads from SocialAPI and writes one file in the user's working folder. It publishes, sends and deletes nothing, so no SocialAPI call here needs confirmation. Before overwriting an existing profile, show what changed (step 5) and wait for the user's yes.

## 1. Pick the brand

- `list_brands`. One profile per brand: when there are several, ask which one, or do each in turn when the user says "all".
- `list_accounts` with `brand_id`. Skip accounts whose status is not active and say so. No account at all: say there is nothing to learn from yet, offer `connect_account`, and offer to build the profile from the three answers alone (`sources: 0 posts, 0 replies`).
- The file is `.socialapi/brand-voice/<brand-slug>.md` in the user's working folder, where the slug is the brand name in lowercase with hyphens: accents dropped, every run of other characters replaced by one hyphen ("Café Lumière & Co" becomes `cafe-lumiere-co`). The other skills find the file by its `brand_id`. If the file exists, this is an update: read it first.

## 2. Read what the brand wrote

Posts:

- `list_inbox_posts` with `brand_id` and `limit: 100` returns the accounts' published posts, newest first, each with `platform`, `content`, `like_count`, `comment_count`, `permalink` and `published_at`. Follow `next_cursor` up to about 50 posts per platform. Skip posts with empty `content`.
- `list_posts` with `brand_id` and `status: published` adds posts published through SocialAPI with their per-platform text.

The brand's own replies:

- From the posts that have comments (`list_inbox_posts` with `min_comments: 1`), take up to 20 recent ones and call `list_post_comments` with `inbox_post_id` and `account_id`. Keep comments with `is_owner: true`: those are the brand speaking.
- For comments with `has_replies: true`, `get_comment_replies` with `comment_id` (the comment's `platform_id`) and keep replies whose author is the owner (`Author.IsOwner` true: these rows use capitalised keys).
- Note what each reply answered (the parent comment) so it can be sorted into complaint, question, praise or lead.

Stay inside the plan's request budget: the socialapi skill's rate limits apply, so read pages of 100 and do not call every post. Platforms without comments (see the platform reference) simply add no replies.

Count what you used: that number goes in `sources`.

## 3. Ask at most three questions

Ask in one message, and only what the posts do not already answer:

1. **Audience:** who the posts are for (customers, their job or situation, where they are).
2. **Words to avoid:** any word, phrase, claim or topic the brand never uses.
3. **Emoji:** yes or no, and if yes, how many.

If the user skips a question, write what the posts show and say it came from the posts.

## 4. Work out the voice

From the posts and replies, note what repeats: sentence length, person (we, I, you), formality, humour, how posts open and close, recurring words and phrases, emoji and hashtag habits per platform, how links and calls to action are written, and how the brand answers complaints, questions, praise and buying questions.

- **Tone:** 3 to 5 traits. Each gets one "do" and one "don't", both concrete enough to apply to a sentence.
- **Per-platform notes:** one line per platform the brand posts on, from its own posts there (length, hashtags, emoji, format), checked against the socialapi skill's writing guide.
- **Reply style:** for each of complaint, question, praise and lead, how the brand answers, from its own replies. When there is no reply of that kind, write a default consistent with the tone and mark it "(default: no reply of this kind found)". Any sample text you write yourself follows "Sound like a person" in the socialapi skill's writing guide.
- **Examples:** the 3 posts that best show the voice, quoted word for word, even where they break the writing guide, with platform and date. Prefer posts with more engagement. Fewer than 3 posts exist: quote those there are and say so.

## 5. Write or update the file

Write the file in exactly this format, sections in this order:

```markdown
---
brand_id: brd_...
brand_name: Acme Coffee
updated: 2026-12-09
sources: 48 posts, 17 replies
---

## Audience

Who the brand writes for, in two or three sentences.

## Tone

- **Warm**: Do: thank people by name. Don't: open with "Dear customer".
- **Plain**: Do: short sentences, everyday words. Don't: jargon or buzzwords.
- **Playful**: Do: one light joke when the topic allows. Don't: jokes on complaints.

## Words to use

- words and phrases the brand repeats

## Words to avoid

- words, claims and topics the brand never uses

## Emoji and hashtags

Emoji: yes or no, how many and which. Hashtags: how many, where, which ones recur.

## Per-platform notes

- **Instagram**: ...
- **LinkedIn**: ...

## Reply style

- **Complaint**: ...
- **Question**: ...
- **Praise**: ...
- **Lead**: ...

## Examples

> exact text of the post
> (Instagram, 2026-11-02)

> exact text of the post
> (LinkedIn, 2026-10-21)

> exact text of the post
> (Facebook, 2026-10-05)
```

- `updated` is today's date as YYYY-MM-DD. `sources` counts the posts and replies actually used.
- **New file:** create the `.socialapi/brand-voice/` folder if needed, write the file, and show the profile.
- **Update:** compare with the old file section by section and show only what changed: traits added, removed or reworded, words added to or removed from each list, a new platform, a changed reply style, replaced examples, and the new `sources` count. Keep what the user wrote by hand unless the new posts clearly contradict it, and say so when they do. Save after the user's yes.
- **Host without files:** show the whole profile and ask the user to save it in their project instructions, so the other skills can use it.

## 6. Hand over

Say where the file is and that the post-scheduling, repurpose-content, inbox-triage, review-replies and comment-automations skills read it when they draft for this brand. Suggest an update after a change of positioning or every few months.
