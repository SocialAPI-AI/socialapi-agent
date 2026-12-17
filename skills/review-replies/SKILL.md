---
name: review-replies
description: Answers customer reviews through SocialAPI on every review platform it supports, Google Business Profile locations and App Store Connect apps. Finds the reviews with no reply yet, puts negative reviews first, drafts a reply for each in the brand voice, and posts only the replies the user approves. Use when the user says "reply to my reviews", "Google reviews", "App Store reviews", "answer reviews", "unanswered reviews", "bad review", "1 star review", "review responses", "respond to this review", "reputation", or asks about the rating of their business on Google or of their app on the App Store.
license: MIT
---

# Review replies

Every SocialAPI MCP tool name ends with the short name used in this skill, such as `list_review_accounts`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. Without SocialAPI MCP tools but with a shell, do the same jobs with the socialapi CLI by following the socialapi skill's CLI guide. The socialapi skill's tools reference holds every parameter, id, pagination rule and response shape: follow it for every call.

Never invent a review, a rating, a reviewer or a number. Report only what the tools return.

Reviews exist on Google Business Profile and App Store Connect only. Facebook recommendations, Instagram and other review sites are not available through SocialAPI: say so and stop for those.

## Confirm first

`reply_to_review` posts a public reply as the business. Call it only after the user has said yes to the exact text and the exact review, right now. Reads and drafts need no confirmation.

## 1. Find the locations and apps

`list_review_accounts` (add `platform: google` or `platform: app_store_connect` when the user named one). Each row has the account id, name, platform, status and a rating summary.

- Status ok: cover it.
- `reconnection_required`: say that location or app must be reconnected, offer `connect_account`, and skip it.
- `error`: the platform did not answer; say so and skip it.
- No row: say no Business Profile or App Store Connect app is connected and offer `connect_account`.
- Several accounts: cover them all, one section per location or app, unless the user named one. With several brands, group the sections by brand (`list_brands`, `list_accounts` with `brand_id`).

Open each section with its average rating, total count and last review time from the summary. App Store Connect reports an average rating of 0: say the average is not available there instead of reporting 0.

## 2. Load the brand voice

Read `.socialapi/brand-voice/<brand-slug>.md` in the user's working folder for the brand that owns the account (the file whose `brand_id` matches; the slug is the brand name in lowercase with hyphens). Use its Tone, Words to use and avoid, and the complaint, question and praise parts of its Reply style.

When the file is missing, say once that there is no brand voice profile yet and that the brand-voice skill can build one, then match the business's own earlier review replies. On a host without files, use the profile the user saved in their project instructions, if any.

## 3. Collect

`get_reviews` with `account_id`, up to 50 per page:

- `order: rating_asc` to start with the worst, or `newest` for "what came in". Follow `next_cursor` until it is empty or the reviews are older than the period the user asked about.
- A review whose reply is null has no answer from the business. A review with a reply shows its text and, on Google, its state (`PENDING`, `APPROVED` or `REJECTED`).
- App Store Connect reviews also have a title.

## 4. Sort

1. **1 and 2 stars, unanswered:** answer first.
2. **3 stars, unanswered.**
3. **4 and 5 stars, unanswered.**
4. **Rejected replies:** Google refused the earlier reply; offer a new one.
5. **Already answered:** list only when the user asks, or when the existing reply looks wrong.

Within a group, oldest first. A rating with no text still gets a short thank-you.

Flag for a human, with no draft, any review that mentions a lawyer or lawsuit, injury, illness, food or product safety, discrimination, a threat, a journalist, or a named employee accused of misconduct.

## 5. Draft

- **Thank** the reviewer, by the first name in the author field when there is one.
- **Be specific:** mention one thing they wrote. No template that could fit any review.
- **No personal data:** never put an order number, booking detail, address, email, phone number or health detail in the public reply, and never confirm that the reviewer is a customer beyond what they wrote.
- **Take complaints offline:** acknowledge the problem without arguing or admitting legal fault, apologise for the experience, and invite them to a private channel (`[phone or email]` placeholder unless the user gave one).
- **Never offer incentives:** no discount, gift, refund or free item in exchange for a review or for changing one, and never ask the reviewer to raise their rating. Google also rejects replies with promotional language, discount codes or links to sales pages.
- Never invent facts, dates or prices the user did not give: leave a `[placeholder]` and point it out.
- Follow the brand voice and the socialapi skill's writing guide, including its section "Sound like a person".
- **Length:** at most 2200 bytes (accents and emoji take more than one); most replies fit in 2 to 4 sentences.

Show each review (rating, author, date, text quoted) next to its draft, numbered, and ask which to post: "`1,2,4`, `all`, `edit 3: new text`, or `skip 5`."

**A new reply replaces the existing one.** A review has one business reply. Before posting on a review that already has a reply, quote the current reply and say it will be replaced, and that the new reply costs another credit.

## 6. Post

- Each reply costs 1 interaction credit. When more than 10 are approved, call `get_usage` first and stop if the remaining interactions cannot cover them.
- Call `reply_to_review` with `account_id`, `review_id` and the approved `text`, one call per review.
- **`state: PENDING` is a success:** Google accepted the reply and publishes it once it approves it. Say so; do not retry.
- `APPROVED`: live.
- `REJECTED`: Google refused it, and the reply's policy violation says why (for example promotional content). Offer a rewrite that avoids the reason. A review read right after a reply can still show the old reply.
- App Store Connect returns no state: the reply is accepted and can take up to 24 hours to appear on the App Store.
- A reply cannot be deleted or edited through SocialAPI, only replaced by a new one.

## 7. Report

List what was posted (with its state), what is pending, what failed (with the error code and its meaning from the socialapi skill's tools reference), what was flagged for a human, and what is still unanswered. End with the credits used in this run.
