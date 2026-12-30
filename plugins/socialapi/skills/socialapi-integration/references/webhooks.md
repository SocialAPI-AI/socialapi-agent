# Webhooks

A webhook endpoint is an HTTPS URL on your server. SocialAPI sends it a signed JSON `POST` for each event it is subscribed to. Managing endpoints costs no credits and needs the `webhooks:manage` scope. A brand-restricted key cannot manage endpoints, because endpoints belong to the whole SocialAPI account.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/v1/webhooks/events` | Event names you can subscribe to, with a description and category |
| `POST` | `/v1/webhooks` | Register an endpoint: `url` (https only) and `events` (non-empty). Returns `secret` once |
| `GET` | `/v1/webhooks` | List endpoints |
| `GET` | `/v1/webhooks/{webhook_id}` | One endpoint with `secret_hint` and delivery counts |
| `PATCH` | `/v1/webhooks/{webhook_id}` | Change `url`, `events` (replaces the list) or `is_active` |
| `DELETE` | `/v1/webhooks/{webhook_id}` | Delete an endpoint |
| `GET` | `/v1/webhooks/{webhook_id}/deliveries` | Deliveries, newest first, filter by `status` and `event_type` |
| `GET` | `/v1/webhooks/{webhook_id}/deliveries/{delivery_id}` | One delivery with its payload and attempts |
| `POST` | `/v1/webhooks/{webhook_id}/deliveries/{delivery_id}/retry` | Send a delivery again (new delivery id) |
| `POST` | `/v1/webhooks/{webhook_id}/test` | Send a signed test request with your own `event_type` and `payload` |

SocialAPI does not call the URL at registration. The `secret` is a 64-character string, shown only in the registration response: store it in a secret manager; the examples show `YOUR_WEBHOOK_SECRET` where that read goes. There is no rotate call: register a new endpoint, switch the handler to its secret, then delete the old one. Registering the same URL twice creates two endpoints.

One endpoint receives the events of every connected account and brand. There is no per-brand filter: route with `brand_id`.

## Request headers

| Header | Value |
|---|---|
| `Content-Type` | `application/json` |
| `X-SocialAPI-Event` | The event name, such as `comment.received` |
| `X-SocialAPI-Timestamp` | Unix time in seconds when this attempt was sent |
| `X-SocialAPI-Signature-V2` | `sha256=` + hex HMAC-SHA256 of `<timestamp>.<raw body>`. Verify this one |
| `X-SocialAPI-Signature` | `sha256=` + hex HMAC-SHA256 of the raw body alone. Legacy, no freshness check |
| `X-SocialAPI-Delivery` | The delivery id, the same on every retry of that delivery. Absent on test deliveries |

## Verify the signature

1. Read the raw request body bytes. Do not parse and re-serialize: that changes the bytes. In frameworks that parse JSON automatically, register a raw-body parser on the webhook route only.
2. Key the HMAC with the endpoint secret string exactly as returned (its UTF-8 bytes). Do not hex-decode it.
3. Compute HMAC-SHA256 over the `X-SocialAPI-Timestamp` value, a literal `.`, and the raw body. Hex-encode the digest in lowercase and prefix `sha256=`.
4. Compare with `X-SocialAPI-Signature-V2` in constant time (`crypto.timingSafeEqual`, `hmac.compare_digest`, `hmac.Equal`, `hash_equals`, `MessageDigest.isEqual`, `CryptographicOperations.FixedTimeEquals`), never with `==`.
5. Reject when the timestamp is missing, not a number, or more than 300 seconds from your clock.
6. Answer `401` on failure and do nothing else.

The SDK helpers do all of this: `verifyWebhook` (TypeScript), `socialapi.webhooks.verify_webhook` (Python), `socialapi.VerifyWebhook` (Go). See [sdks.md](sdks.md).

Without an SDK (Node, no dependencies):

```js
import crypto from "node:crypto";
import express from "express";

const app = express();

function verify(secret, rawBody, headers, toleranceSeconds = 300) {
  const timestamp = headers["x-socialapi-timestamp"];
  const received = headers["x-socialapi-signature-v2"];
  if (!timestamp || !received) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > toleranceSeconds) return false;
  const expected = "sha256=" + crypto
    .createHmac("sha256", secret)
    .update(timestamp + ".")
    .update(rawBody)
    .digest("hex");
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

app.post("/webhooks/socialapi", express.raw({ type: "application/json" }), (req, res) => {
  if (!verify('YOUR_WEBHOOK_SECRET', req.body, req.headers)) {
    return res.sendStatus(401);
  }
  const event = JSON.parse(req.body.toString("utf8"));
  // Store event with req.headers["x-socialapi-delivery"], process it after responding.
  res.sendStatus(200);
});
```

Java (no SDK exists):

```java
static boolean verify(String secret, byte[] rawBody, String timestamp, String received) throws Exception {
    if (timestamp == null || received == null || !timestamp.matches("\\d+")) return false;
    if (Math.abs(Instant.now().getEpochSecond() - Long.parseLong(timestamp)) > 300) return false;
    Mac mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
    mac.update((timestamp + ".").getBytes(StandardCharsets.UTF_8));
    String expected = "sha256=" + HexFormat.of().formatHex(mac.doFinal(rawBody));
    return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), received.getBytes(StandardCharsets.UTF_8));
}
```

C# (no SDK exists):

```csharp
static bool Verify(string secret, byte[] rawBody, string? timestamp, string? received)
{
    if (timestamp is null || received is null || !long.TryParse(timestamp, out var sent)) return false;
    if (Math.Abs(DateTimeOffset.UtcNow.ToUnixTimeSeconds() - sent) > 300) return false;
    using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
    var message = Encoding.UTF8.GetBytes(timestamp + ".").Concat(rawBody).ToArray();
    var expected = "sha256=" + Convert.ToHexString(hmac.ComputeHash(message)).ToLowerInvariant();
    return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(received));
}
```

## Respond, retry, deduplicate

- Return `2xx` within 10 seconds. Store the body first, process afterward (a queue or a jobs table). Any other status, a timeout or a connection error is a failed attempt.
- A failed delivery is retried until it has used 10 attempts, waiting 10 s, 1 min, 5 min, 15 min, 30 min, 1 h, 2 h, 4 h and 6 h (each up to 10 percent either way): about 14 hours in all. Then its `status` becomes `failed`, and only a manual retry sends it again.
- On a connection error, a `429` or a `5xx` other than `501`, the same request can be sent once more within the same attempt, so the same delivery can arrive twice seconds apart.
- Delivery is at least once and not ordered. Deduplicate on `X-SocialAPI-Delivery`, and also on the event's own identity, because a manual retry gets a new delivery id: `data.id` for comment and DM events, `data.id` or each `data[].id` for `mention.received`, `data.post_id` with the event name for post events. `dm.encrypted.received` and `dm.encrypted.sent` have no `data.id`: use the message id you get by decrypting the event. Order by the event's own timestamps, not arrival.
- While an endpoint has `is_active: false`, nothing is sent and nothing is queued. Recover missed activity from `GET /v1/events` or the inbox and post endpoints.
- While the SocialAPI account is past due, no events are delivered.

## Envelope

```json
{
  "event": "comment.received",
  "data": { "id": "sapi_cmt_...", "platform": "instagram", "account_id": "acc_...", "brand_id": "...", "content": { "text": "..." }, "received_at": "2026-10-13T14:30:00Z" },
  "raw_payload": { }
}
```

Match on `event`. `data` is an object, except an array on a `mention.received` sent when you list mentions. `raw_payload` is the platform's own notification, present only on some inbox events, and its shape belongs to the platform: read `data` when it has the field. There is no event id or sent-at time in the body.

## Event names

| Category | Events |
|---|---|
| Posts | `post.scheduled`, `post.published`, `post.partial`, `post.failed`, `post.updated`, `post.deleted`, `post.unpublished`, `post.retried` |
| Comments | `comment.received` |
| Direct messages | `dm.received`, `dm.sent`, `dm.referral`, `dm.postback`, `dm.deleted`, `dm.status.sent`, `dm.status.delivered`, `dm.status.read`, `dm.status.failed`, `dm.encrypted.received` and `dm.encrypted.sent` (X only) |
| Mentions | `mention.received` |
| Reposts | `repost.received` (X only, ids only) |
| Reviews | `review.received`, `review.updated` |
| Accounts | `account.connected`, `account.disconnected`, `account.updated`, `page.removed` |

Platform coverage differs per event: Instagram, Facebook, Threads, WhatsApp, Telegram, Zalo and Google Business Profile push inbox activity as it happens. YouTube, Bluesky, Pinterest and LinkedIn push nothing, so their comments, DMs and reviews must be read with the inbox endpoints. The same goes for X until you turn on real-time events for the account. TikTok sends `comment.received` but no DM or review events. Check "Emitted for" under each event in the docs' Webhook events guide before you rely on one.

Real-time events on X: `PATCH /v1/accounts/{account_id}` with `realtime_events_enabled: true`. Replies then arrive as `comment.received`, mentions and quotes as `mention.received`, reposts as `repost.received`, and direct messages as `dm.received` and `dm.sent`. The Bearer Token of the customer's X app must be saved in the X credentials in the dashboard first, otherwise the call returns `400 byok.bearer_token_missing`. X bills that app $0.005 per reply, mention, quote or repost and $0.010 per direct message received.

A chat that X encrypts sends `dm.received` and `dm.sent` when the account decrypts on SocialAPI, `dm.encrypted.received` and `dm.encrypted.sent` in Pass-through, and nothing when the mode is `off`: see [Encrypted chats on X](connect-and-publish.md#encrypted-chats-on-x).

## Route by brand

| Where `brand_id` is | Events |
|---|---|
| `data.brand_id` | comment, DM, review, account and `page.removed` events, `post.unpublished`, `mention.received` from a platform notification |
| `data[].brand_id` | `mention.received` sent when you list mentions |
| `data.targets[].brand_id` | `post.scheduled` |
| `data.results[].brand_id` | `post.published`, `post.partial`, `post.failed` |

`post.updated`, `post.deleted` and `post.retried` carry no `brand_id`: record each post's brands when you create it. `dm.encrypted.received` and `dm.encrypted.sent` carry none either: route them by `data.account_id`. Treat `brand_id` as optional everywhere.

## Debug a missing event

1. `GET /v1/webhooks/{webhook_id}`: `is_active` is `true` and the event is in `events`.
2. The account is not past due (API calls would return `402 billing.past_due`).
3. The platform emits that event (see coverage above).
4. `GET /v1/webhooks/{webhook_id}/deliveries?status=failed`, then the attempts of one delivery: `status_code` is your endpoint's answer, `error_message` a connection error or timeout.
5. Every request answered `401`: you are hashing a parsed body, keying with a decoded secret, or comparing against the v1 header.
6. `POST /v1/webhooks/{webhook_id}/test` separates your handler from event delivery.
