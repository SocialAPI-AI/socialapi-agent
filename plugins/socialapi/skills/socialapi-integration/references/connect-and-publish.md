# Connect accounts, upload media, publish

## Brands for your customers

`POST /v1/brands` creates a brand; `GET /v1/brands` lists them; `GET /v1/accounts?brand_id=...` lists one brand's accounts. A brand holds one connected account per platform (LinkedIn excepted: any number of member profiles and company Pages). Your plan sets how many brands you can have (`billing.brands_limit` when exceeded). A brand-restricted key only sees its brands, which keeps agency clients apart.

## Connect flow

```bash
curl -X POST https://api.social-api.ai/v1/accounts/connect \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "platform": "instagram",
    "brand_id": "1c9f6f0e-2b3a-4c5d-8e7f-0a1b2c3d4e5f",
    "redirect_uri": "https://app.example.com/oauth/callback",
    "state": "session_abc123"
  }'
```

| Request field | Notes |
|---|---|
| `platform` | `instagram`, `facebook`, `threads`, `google` (Business Profile), `tiktok`, `linkedin`, `twitter` (or `x`, through your own X app), `youtube`, `pinterest`, `zalo`, `whatsapp`, `telegram`, `bluesky`, `app_store_connect` |
| `brand_id` | Always send it. Without it a new brand is created, and on a reconnect the account moves into that new brand |
| `redirect_uri` | `http` or `https`, no user info, no `#fragment`. Once you register redirect URIs in the dashboard, only those are accepted (`validation.redirect_uri_not_whitelisted`) |
| `state` | Your value, up to 512 characters, returned unchanged. Tie it to the user's session and check it on return |
| `permissions` | Optional subset of `posts.read`, `posts.write`, `comments.read`, `comments.write`, `messages.read`, `messages.write`, `reviews.read`, `reviews.write`, `analytics.read` |
| `extra_permissions` | X only, optional: `bookmarks`, `lists`, `mutes`, `followers`, `likes`, `spaces`. Requested only when named; a reconnect keeps those the account holds |
| `metadata` | Platform options: `bot_token` (Telegram), `identifier` and `app_password` (Bluesky), App Store Connect key fields, `connection_type` (TikTok, LinkedIn, Instagram through Facebook Login) |

Responses:

- `202` with `auth_url`, `state` and `message`: send the browser to `auth_url`. The user has 1 hour to finish.
- `201` with `account_id`, `brand_id`, `platform`, `username`, `display_name` for Telegram, Bluesky and App Store Connect, which connect in one request.

The browser comes back to `redirect_uri` with query parameters:

| Parameter | When |
|---|---|
| `status` | Always: `success`, `selection_required` or `error` |
| `platform`, `state` | Always (`state` when you sent one) |
| `account_id` / `account_ids` | Success, one or several accounts (a Google login with several YouTube channels) |
| `brand_id` / `brand_ids` | Success |
| `connection_id` | `selection_required` |
| `error`, `error_description` | `error`: the platform's code (such as `access_denied`) or a SocialAPI code (such as `billing.brands_limit`, `account.already_linked`, `platform.<name>.insufficient_scope`) |

Your callback handler:

1. Compare `state` with the session's value; refuse on mismatch.
2. `success`: store `account_id` against your user. It is usable at once.
3. `selection_required`: `GET /v1/accounts/pending/{connection_id}` lists the Google locations, LinkedIn profiles or Pages, Facebook Pages or WhatsApp numbers; the user picks; `POST /v1/accounts/pending/{connection_id}/select` within 30 minutes.
4. `error`: show `error_description` and offer a new connection (the old `auth_url` is spent). `platform.<name>.insufficient_scope` means the user unticked a permission: ask them to allow every permission.

Without a `redirect_uri`, the user sees a SocialAPI page instead of returning to your app.

## Account health and reconnecting

`GET /v1/accounts` returns `status` for each account:

| `status` | Meaning | Do |
|---|---|---|
| `active` | Works | Nothing |
| `reconnect_recommended` | The platform refused a request or access shrank; requests still go through | Ask the user to reconnect; check `reconnect_reason` first |
| `token_expired` | Authorization is gone; actions return `403 account.reconnection_required` | Reconnect |

Reconnect = the same `POST /v1/accounts/connect` with the same `platform` and the account's current `brand_id`, through the same platform login. The account keeps its `acc_` id, posts, conversations and Automations.

`DELETE /v1/accounts/{account_id}` disconnects for good: it deletes the account's stored data and Automations, deletes posts that targeted only it, and connecting again gives a new `acc_` id. Confirm with your user before calling it.

## Invite links for agency clients

`POST /v1/invites` with `brand_id`, `platform` and `expires_in_days` (`1`, `3`, `7`, `14` or `30`) returns a single-use `url` that lets someone without access to your SocialAPI account connect their own account to that brand. `account.connected` is sent to your webhooks when they finish. `GET /v1/invites?brand_id=...` lists, `DELETE /v1/invites/{invite_id}` revokes. Invites need a full-access key.

## Media upload

| `source_type` | `source` |
|---|---|
| `url` | A public `http` or `https` URL that the platform can fetch |
| `media_id` | A file in your SocialAPI media library |
| `platform_attachment_id` | A media id you created on the platform yourself, with `type` (`image`, `video`, `audio`, `file`) |

Files up to 50 MB, one request (multipart field `file`):

```bash
curl -X POST https://api.social-api.ai/v1/media/upload \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -F "file=@photo.jpg"
# 201 {"media_id": "f47ac10b-..."}  ready at once
```

Larger files (video), three steps:

```bash
# 1. Signed URL: media_type and filename are required
curl "https://api.social-api.ai/v1/media/upload-url?media_type=video/mp4&filename=reel.mp4" \
  -H "Authorization: Bearer YOUR_API_KEY"
# 200 {"media_id": "...", "upload_url": "https://...", "expires_at": "..."}  valid 15 minutes, media is pending

# 2. PUT the bytes with Content-Type equal to media_type. The URL is already signed: never send your API key to it
curl -X PUT "$UPLOAD_URL" -H "Content-Type: video/mp4" --data-binary @reel.mp4

# 3. Verify: required, makes the media ready
curl -X POST "https://api.social-api.ai/v1/media/$MEDIA_ID/verify" \
  -H "Authorization: Bearer YOUR_API_KEY"
# 200 {"success": true}
```

If the file is missing at verify time the media becomes `failed` (`404 media.not_found`); over the storage quota it is deleted (`413 billing.storage_quota`). Only `ready` media publishes; a post naming media that is not ready fails with `400 publishing.validation_failed`. Storage: 100 MB on the free plan, unlimited on paid plans. SDK functions: `uploadMedia`, `getMediaUploadUrl`, `verifyMediaUpload` (TypeScript), modules `socialapi.api.media.upload_media`, `socialapi.api.media.get_media_upload_url`, `socialapi.api.media.verify_media_upload` (Python), `UploadMediaWithBodyWithResponse`, `GetMediaUploadUrlWithResponse`, `VerifyMediaUploadWithResponse` (Go).

## Publish

```bash
curl -X POST https://api.social-api.ai/v1/posts \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Behind the scenes from our studio shoot.",
    "media": [{ "source_type": "media_id", "source": "f47ac10b-58cc-4372-a567-0e02b2c3d479" }],
    "platform_data": { "instagram": { "content_type": "reel" } },
    "targets": [{ "account_id": "acc_01HZ9X3Q4R5M6N7P8V2K0W1J" }],
    "scheduled_at": "2026-12-15T09:00:00Z"
  }'
```

| You send | Result |
|---|---|
| `publish_now` set to `true`, and targets | Published now, status `publishing` |
| `scheduled_at` in the future and targets | Scheduled |
| Neither, or no targets | Draft: nothing is sent |

- Targets: `account_id` (required), `page_id` for one Facebook Page of a multi-Page account, `board_id` on every Pinterest target. Per-target `text`, `media`, `scheduled_at` and `platform_data` override the post's values.
- Validate first with `POST /v1/posts/validate` (same body fields, no credit). `GET /v1/posts/validate` returns each platform's text and media rules.
- The response is `201` (`draft`, `scheduled`, `publishing`), or `207` (`partial`) / `422` (`failed`) when delivery finished before the response, with the post object as body. Always read `status` and each target's `status`, whatever the HTTP code.
- The final result arrives as `post.published`, `post.partial` or `post.failed`, or via `GET /v1/posts/{post_id}`. Statuses: `draft`, `scheduled`, `publishing`, `published`, `partial`, `failed`, `cancelled`.
- `POST /v1/posts/{post_id}/retry` resends the failed targets of a `failed` or `partial` post. `POST /v1/posts/{post_id}/publish` publishes a draft or scheduled post now. `PATCH /v1/posts/{post_id}` edits a `draft`, `scheduled` or `failed` post, and the text of a published one on Google Business Profile, Facebook Page posts and X. An X edit returns a new `platform_post_id`, needs a paid X subscription and works for 30 minutes after publishing, 5 times at most.
- `POST /v1/posts/{post_id}/unpublish` removes the published copies and keeps the post; `DELETE /v1/posts/{post_id}` deletes it. Both reach the public: confirm with your user.

Credits: publishing or scheduling a post spends one post credit; replies, DMs, review and mention replies spend one interaction credit. Drafts, validation, reads, uploads and webhooks are free. The free plan has 10 posts and 50 interactions a month; `GET /v1/usage` shows what is left.

Platform rules (text length, media count and type, required fields such as YouTube `title` and Pinterest `board_id`) differ per platform: read them from `GET /v1/posts/validate` or the docs' platform pages rather than hard-coding them.

## X

Each customer connects through their own X developer app, saved in the SocialAPI dashboard, and X bills that app for reads and writes.

- **Posts:** up to 20 photos, one GIF or one video, in the post and in each entry of `segments` (a thread). Polls, alt texts and tags go in `platform_data.twitter`.
- **Comment replies:** one image in `attachment`. When `capabilities.can_reply` is false on a comment, X refuses the reply.
- **DMs:** `text`, or one image, GIF or video in `attachments`. A conversation with `encrypted: true` is a chat X encrypts: see [Encrypted chats on X](#encrypted-chats-on-x).
- **X only:** search, reposts, bookmarks, Lists, mutes, followers, liked posts, trends, Communities, Spaces and Articles are under `/v1/platforms/twitter/accounts/{account_id}/`. Some need an extra permission: `403 account.extra_permission_missing` names it in `meta.extra_permission`.
- **Real-time events:** off by default, see [webhooks.md](webhooks.md).

## Encrypted chats on X

X encrypts one-to-one chats between accounts that both set up X Chat, and more chats change over from 1 January 2027. Each X account has a mode, returned as `encrypted_chat_mode` by `GET /v1/accounts`:

| Mode | One-to-one encrypted chats |
|---|---|
| `off` (default) | New messages do not arrive. A send returns `403 platform.twitter.chat_encrypted` |
| `passthrough` | In the conversation list with `encrypted: true`, without text or messages. A send to the inbox endpoint returns the same `403`. Your code decrypts and encrypts, through the routes below |
| `decrypt` | Read, sent and pushed as `dm.received` and `dm.sent` like other DMs, with `encrypted: true` |

`encrypted: true` says that X encrypts the chat, not that SocialAPI can read it. Before a send, read `capabilities` on the conversation: `max_text_length` is `0` when SocialAPI cannot answer the chat, and `3000` when it can, with one image, GIF or video. Encrypted group chats stay locked in every mode: they are never in `GET /v1/inbox/conversations` and send no webhook event.

`decrypt` is turned on in the SocialAPI dashboard only (Settings > Integrations > Twitter integration, section "Encrypted chats"), where the account's owner types their X Chat PIN: the public API takes no PIN, so build no field or call for one. `PUT /v1/platforms/twitter/accounts/{account_id}/encrypted-chat` (scope `accounts:manage`) sets `{"mode": "passthrough", "consent": true}` or `{"mode": "off"}`. Send `consent: true` only after the account's owner agreed. Going back to `off`, or from `decrypt` to `passthrough`, deletes the stored messages of these chats.

The pass-through routes are under `/v1/platforms/twitter/accounts/{account_id}/chat` and work in `passthrough` and `decrypt`:

| Scope | Routes |
|---|---|
| `dms:read` | `GET /public-keys`, `/conversations`, `/conversations/{conversation_id}`, `/conversations/{conversation_id}/events`, `/conversations/{conversation_id}/keys`, `/media/{conversation_id}/{media_hash_key}` |
| `dms:send` | `POST /conversations/{conversation_id}/messages`, `/conversations/{conversation_id}/keys`, `/media/upload/initialize`, `/media/upload/{session_id}/append`, `/media/upload/{session_id}/finalize` |

- `{conversation_id}` is X's id. A successful response is X's own JSON, unchanged, and pages the way X does. It holds what X returns, group chats included, so check each conversation's `type` before you treat it as one-to-one.
- A 401, a missing scope, a 429 or a 5xx from X returns the usual code: `platform.twitter.auth`, `platform.twitter.insufficient_scope`, `platform.twitter.rate_limit`, and `platform.twitter.unavailable` or `platform.twitter.api_error`. Any other 4xx from X returns `platform.twitter.chat_request_refused` with X's HTTP status. When X explains the error, its problem is in `error.meta.type`, `error.meta.title` and `error.meta.detail`: the Chat XDK recovery steps need `recipient-key-changed` and `connected-app-keys-required`.
- These routes cost no interaction credit. The account needs the permission `messages.read` for a `GET` and `messages.write` for a `POST`. Photos and videos also need an account connected with `posts.write`.
- Encryption needs [X's Chat XDK](https://docs.x.com/xchat/chat-xdk/overview) in your code. X ships it for TypeScript and JavaScript, Python, Go, C#/.NET, Java, Ruby, PHP and Rust.
- With `realtime_events_enabled` on, `passthrough` sends the webhook events `dm.encrypted.received` and `dm.encrypted.sent`. Their `data` holds `account_id`, `platform`, `conversation_id` (SocialAPI's), `platform_conversation_id` (X's) and `event`, X's payload unchanged.
- X allows each user 1,000 sends per 15 minutes and 50,000 per 24 hours, and 100 event reads per 15 minutes and 10,000 per 24 hours.
- X bills the customer's X app for these calls: about $0.01 per chat message received in real time. X has not published its prices for reading and sending.

Setup, payloads and errors: [Encrypted chats on X](https://docs.social-api.ai/platforms/twitter/encrypted-chats) in the docs.
