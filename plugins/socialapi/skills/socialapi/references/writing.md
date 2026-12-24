# Writing for each platform

How to write a post, reply or message that fits each platform SocialAPI reaches. The hard limits come from `get_constraints` (text length, how it is counted, hashtag and media rules) and the platform reference; the rest is craft. Always run `validate_post` on the final text of a post before it is published.

## Rules for every platform

- **One message per post.** Decide the single thing the reader should know or do before writing a word.
- **Write per platform.** The same idea needs a different length, tone and shape on each network. Use a per-target `text` in `create_post` rather than one text cut to the shortest limit.
- **Lead with the point.** Most feeds show one or two lines before a "more" fold. The opening line must make sense alone and give a reason to keep reading: a concrete fact, a number, a question the reader has, or the outcome. "Hook" below means this line: the fact or question itself, not a teaser.
- **Count the way the platform counts.** `get_constraints` gives `max_length` and `counting_mode`: `chars` (characters), `utf16` (TikTok: an emoji counts as 2) or `bytes` (YouTube descriptions: accented letters and emoji count as 2 to 4). Leave a margin rather than writing to the last character.
- **Plain words, short sentences, one idea per line.** Line breaks are free and make a caption skimmable on a phone.
- **Hashtags only where they help discovery,** at the end, never in place of words, and within the platform's limit.
- **One call to action,** concrete ("Book a table for Saturday", not "Check it out").
- **Media first on visual platforms.** Instagram, TikTok, Pinterest and YouTube need an image or video; the text supports it.
- **Nothing invented.** No made-up prices, dates, quotes, statistics or customer names. Ask the user for any fact you need.
- **Replies are short and human.** Answer the person's point first, use their name when the platform shows it, never paste the same reply under every comment, and move anything personal (orders, accounts, complaints with details) to DMs.

## Sound like a person

Follow these in every post, caption, reply, DM and Automation text. The patterns apply in any language; the word examples are English.

- **Say what it is.** Write "not just X, but Y" only when someone did claim X.
- **Say it without announcing it.** Cut "Excited to share" and "Here's the thing", and begin with the point.
- **Stop when the information stops.** No moral or slogan as a last line. A call to action or a real question can close the text.
- **Keep the number of points you have.** One or two real points stay one or two: no third added for rhythm.
- **Use full stops and commas.** A dash now and then is fine, not one in every sentence.
- **Give the detail instead of a stock word.** "Seamless", "elevate", "unlock", "game-changer" and "delve" say nothing: write what the thing does, or cut the word.
- **No decoration.** No bold for emphasis, and no emoji as bullets or line endings.
- **In a reply, name what the person said:** the dish, the wait, the error message. "Thank you for your feedback" fits any comment. A rating with no text still gets a short thank-you.

Limits:

- **Only the wording changes.** Rewording a text never adds, drops or alters a fact, price, date, name, link, hashtag or handle. When a detail is missing, ask for it or leave a `[placeholder]`.
- **The brand voice profile wins,** and so do the user's own words, even when they use a pattern listed above.
- **A text the user dictated or approved is sent as is.**
- **Check the final text.** Count its length again, then run `validate_post` on it. A reply or DM has no such check: count its bytes against the limit.

A post:

> Before: 🚀 Excited to share that our new terrace is more than a place to sit, it's an experience! 24 seats, open from Saturday at 8am. Because good mornings start outside. ☀️ Book your table: example.com/terrace
>
> After: Our new terrace opens on Saturday at 8am, with 24 seats. Book your table: example.com/terrace

A reply to Ana, who wrote "Lovely cake, but we waited 40 minutes for two coffees" (an example, not a template to reuse):

> Before: Thank you so much for your valuable feedback! We're thrilled you enjoyed your visit and remain committed to a seamless experience. Please reach out to us at [email]. 🙏
>
> After: Thank you, Ana. We're glad you liked the cake, and sorry you waited 40 minutes for two coffees. Could you write to us at [email] so we can look into it?

## Instagram

- **Length:** caption up to 2,200 characters, at most 30 hashtags and 20 mentions. Stories carry no caption.
- **Opening line:** the first line is all most people see under the image. Make it a hook that matches the picture: what it is, why it matters, or a question.
- **Structure:** hook, two to five short lines of substance with line breaks, a call to action, then hashtags on their own lines.
- **Hashtags:** 3 to 8 specific ones (topic, niche, place) beat 30 generic ones. Never more than 30.
- **Links:** links in captions are not clickable. Say where the link is ("link in bio") or answer commenters with a private reply carrying the link (an Automation can do it).
- **Formats that work:** carousels for step-by-step tips, before/after and lists (first slide is the hook, last slide the call to action); Reels for reach, with the point in the first 2 seconds and on-screen text; Stories for time-limited news.
- **Media needs:** required. Images JPEG only, up to 8 MB; video MP4 or MOV, 3 seconds to 15 minutes, up to 300 MB; carousel 2 to 10 items. Set `content_type` to `feed`, `carousel`, `reel` or `stories`. Add `alt_text` for images.

## Facebook

- **Length:** up to 63,206 characters, but posts read best under about 80 words.
- **Opening line:** state the news or the benefit plainly; Facebook audiences respond to clarity and to questions they want to answer.
- **Structure:** one short paragraph, an optional second with details (date, place, price), a call to action. Ask a real question to invite comments.
- **Hashtags:** one or two at most, or none.
- **Links:** clickable. Use `platform_data.link` for a preview card, or `cta_type` with `cta_link` for a button; do not paste a bare URL as well.
- **Formats that work:** a photo with a short caption, albums (2 to 10 images) for events and products, Reels for short vertical video, Stories for same-day updates.
- **Media needs:** optional. Images JPEG, PNG, GIF or WebP up to 10 MB; video up to 4 GB and 240 minutes.

## Threads

- **Length:** up to 500 characters and one hashtag.
- **Opening line:** conversational, like the first line of a message to a friend; an opinion or an observation gets replies.
- **Structure:** one thought per post. Threads cannot chain several posts through SocialAPI, so keep it complete in 500 characters.
- **Hashtags:** at most one, or a `topic_tag` instead.
- **Links:** clickable, at most 5 per post; `link_attachment` shows a preview.
- **Formats that work:** text-only takes, questions, polls (`poll_attachment`, 2 to 4 options of up to 25 characters), and image carousels of 2 to 20 items.
- **Media needs:** optional. Images JPEG, PNG, GIF or WebP up to 8 MB; video MP4 or MOV up to 1 GB.

## TikTok

- **Length:** video caption up to 2,200 UTF-16 units. A photo post's `text` is its title, up to 90 units; its caption goes in `platform_data.tiktok.description`, up to 4,000.
- **Opening line:** the video's first second is the real opening line; the caption adds context and search words. Start the caption with what the video shows.
- **Structure:** one or two short sentences, then 3 to 5 hashtags.
- **Hashtags:** a few specific ones that describe the content; they help search.
- **Links:** not clickable in captions.
- **Formats that work:** vertical video with a hook in the first second, captions on screen, and one idea; photo carousels for tips and lists.
- **Media needs:** required. Video MP4, MOV or WebM, at least 3 seconds, at least 360 pixels wide, 23 to 60 frames per second, up to 1 GB, and no longer than the maximum `get_creator_info` gives for the account. Photo posts: 1 to 35 JPEG or WebP images up to 20 MB each. Check the allowed privacy levels with `get_creator_info` before every post.

## X

- **Length:** 280 characters per post, where a link counts 23 and an emoji 2. An account with a paid X subscription can write longer: `validate_post` with `account_ids` applies its own limit. A longer message becomes a thread with `segments`, each segment its own post.
- **Opening line:** the post is the opening line. Put the point first and cut every word that does not carry weight.
- **Structure:** one post, one idea. In a thread, the first post must stand alone and say what follows; number the posts only when order matters.
- **Hashtags:** one at most, often none.
- **Links:** clickable, but a link takes room: put it in the last segment of a thread rather than the first.
- **Formats that work:** a short opinion, a useful fact, a question, a thread of tips, a poll; an image makes a post stand out, and each segment can have its own.
- **Media needs:** optional. Up to 20 photos (JPEG, PNG or WebP, up to 5 MB), one GIF up to 15 MB, or one MP4 video up to 140 seconds and 512 MB (more with X Premium). Describe photos in `platform_data.twitter.alt_texts`.

## YouTube

- **Length:** `title` up to 100 characters and required; the description (`text`) up to 5,000 bytes.
- **Opening line:** the title says what the viewer gets, with the search words near the start. The first two lines of the description repeat the promise and appear in search results.
- **Structure:** description: a two-line summary, then details, chapters as `00:00 Intro` lines for longer videos, links, and a call to subscribe or watch next.
- **Hashtags:** two or three at the end of the description; put search terms in `platform_data.youtube.tags`.
- **Links:** clickable in the description. `first_comment` can carry the main link or a question for viewers.
- **Formats that work:** how-to videos and tutorials with a clear title; short vertical videos for quick tips.
- **Media needs:** exactly one video (MP4, MOV, AVI or WebM). A custom thumbnail goes in `platform_data.youtube.cover_url`.

## LinkedIn

- **Length:** up to 3,000 characters.
- **Opening line:** about two lines show before "see more". Open with a specific result, a lesson or a claim the reader's work cares about, not with greetings.
- **Structure:** short paragraphs of one or two sentences with blank lines between them, something the reader can use (not a moral), then a question or call to action. First person from a member profile; the company's voice from a Page.
- **Hashtags:** three to five professional ones at the end.
- **Links:** use `article_url` (with `article_title` and `article_description`) for a link card rather than a bare URL; `cta_label` with `cta_url` adds a button.
- **Formats that work:** lessons learned, behind-the-scenes, hiring and milestones; document posts (a PDF of up to 300 pages, shown as swipeable slides) for guides; image carousels of 2 to 20 images.
- **Media needs:** optional. Images JPEG, PNG or GIF up to 10 MB; video MP4 3 seconds to 30 minutes, up to 500 MB and 30 frames per second; documents PDF, PPT, PPTX, DOC or DOCX up to 100 MB. Add `alt_text`.

## Google Business Profile

- **Length:** up to 1,500 characters; only the first lines show on the card in Search and Maps.
- **Opening line:** what is new at this location and when: an offer, an event date, new opening hours.
- **Structure:** two or three sentences with the essentials (what, when, where, price), then the button.
- **Hashtags:** none; they do nothing here.
- **Links:** use a `callToAction` button (`BOOK`, `ORDER`, `SHOP`, `LEARN_MORE`, `SIGN_UP`, or `CALL` with no url) rather than a URL in the text.
- **Formats that work:** `STANDARD` updates, `EVENT` posts with a title and dates, `OFFER` posts with a coupon code or terms.
- **Media needs:** optional, one JPEG or PNG image up to 5 MB. No video.

## Pinterest

- **Length:** description up to 800 characters (the post `text`, or `platform_data.pinterest.description`); title up to 100 characters in `platform_data.pinterest.title`.
- **Opening line:** the title is a search phrase: what the Pin shows in the words people search with ("Easy weeknight pasta with spinach").
- **Structure:** a descriptive title, a description of one to three sentences with natural keywords, and the destination `link`.
- **Hashtags:** none needed; keywords in the title and description do the work.
- **Links:** `platform_data.pinterest.link` (up to 2,048 characters) makes the whole Pin clickable. Every Pin should have one.
- **Formats that work:** vertical images, short vertical video pins, recipes, how-tos, products and inspiration boards.
- **Media needs:** required, one image or one video. SocialAPI does not check the image's type or size in advance: Pinterest refuses a file it does not accept. A video's cover comes from `platform_data.pinterest.cover_image_url`, or an early frame of the video when it is not set. Add `alt_text` (up to 500 characters). Every target needs a `board_id`.

## Zalo

- **Length:** SocialAPI sets no text limit; the article title is limited to 150 characters.
- **Opening line:** the title is the opening line. When the text is longer than 150 characters, send a separate `title`, because the title falls back to the text.
- **Structure:** an article: a clear title, a short introduction, then paragraphs with the details, written for the Official Account's followers.
- **Hashtags:** not used.
- **Links:** write them in full in the text.
- **Formats that work:** announcements, offers and service updates written as short articles.
- **Media needs:** none possible: images and videos are ignored, only text is published.

## Bluesky

- **Length:** up to 300 characters.
- **Opening line:** direct and conversational; the post is the opening line.
- **Structure:** one complete thought. SocialAPI publishes a single post, not a thread.
- **Hashtags:** one or two at most.
- **Links:** clickable, and they count toward the 300 characters.
- **Formats that work:** short takes, questions, and images with a one-line caption.
- **Media needs:** optional. Up to 4 images (JPEG, PNG, GIF or WebP, up to 2 MB each) or one MP4 video up to 10 minutes and 300 MB.

## WhatsApp

WhatsApp is for messages only, sent with `send_dm` in a conversation the customer started.

- **Length:** up to 1,000 bytes per message.
- **Opening line:** answer the customer's question in the first sentence.
- **Structure:** two to four short lines, one question or next step at the end. Up to 3 reply buttons or one link button can replace typed choices.
- **Hashtags:** none.
- **Links:** write them in full; a link button is clearer for one main link.
- **Formats that work:** order and booking updates, answers to questions, a short list of options.
- **Media needs:** none through these tools. A free-form reply is possible only within 24 hours of the customer's last message.

## Telegram

Telegram is for messages only: the account is a bot that answers people who wrote to it, with `send_dm`.

- **Length:** up to 1,000 bytes per message.
- **Opening line:** the answer first.
- **Structure:** short lines; one step or question per message.
- **Hashtags:** none.
- **Links:** write them in full.
- **Formats that work:** answers, confirmations and short updates to people who started the chat.
- **Media needs:** none through these tools.

## App Store Connect

App Store Connect is for answering App Store reviews with `reply_to_review`.

- **Length:** up to 2,200 bytes. One response per review; a new one replaces it and can take up to 24 hours to appear.
- **Opening line:** name what the reviewer wrote, to thank them for it or to acknowledge the problem.
- **Structure:** acknowledge, answer or explain the fix (name the version when a fix shipped), then point to support for anything that needs details. Never ask for personal data in public.
- **Hashtags:** none.
- **Links:** only a support page, written in full.
- **Formats that work:** short, specific replies to low ratings first, and brief thanks to detailed positive reviews.
- **Media needs:** none.
