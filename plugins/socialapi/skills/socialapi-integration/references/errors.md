# Errors, rate limits, retries and pagination

## Error envelope

Every failed `/v1` request returns a non-`2xx` status and:

```json
{
  "error": {
    "code": "validation.field_required",
    "message": "Required field is missing: platform",
    "meta": { "field": "platform" }
  },
  "request_id": "a1b2c3d4"
}
```

- Branch on `error.code` (or a prefix such as `platform.` or `billing.`). Messages change, codes do not.
- `error.meta.field` names a bad input, `error.meta.retry_after_seconds` is a wait in seconds.
- `request_id` equals the `X-Request-ID` response header. Send your own `X-Request-ID` (letters, digits, `_`, `-`, up to 64) to correlate with your logs. Quote it to support.
- The API ignores unknown request fields, so a misspelled field is not an error: it is dropped.

## Namespaces

| Prefix | Meaning |
|---|---|
| `auth.*` | Missing, invalid or under-scoped credentials |
| `account.*`, `accounts.*` | Connected account lookup, state, sync |
| `brand.*` | Brand lookup |
| `platform.<name>.*` | The platform refused, or SocialAPI refused for a platform reason |
| `validation.*` | A field, parameter or media item is invalid |
| `resource.*` | Not found, conflict, not supported |
| `billing.*` | Plan allowance or plan feature |
| `publishing.*`, `post.*`, `media.*`, `conversation.*` | Errors on those objects |
| `messaging.*`, `inbox.*`, `ratelimit.*` | Rate limits |
| `system.internal` | Failure on SocialAPI's side |
| `http.<status>` | Routing or transport error, such as an unknown path |

## Codes to handle in every integration

| HTTP | Code | Handle by |
|---|---|---|
| 401 | `auth.missing_header`, `auth.empty_token`, `auth.invalid_key`, `auth.invalid_token` | Configuration error: check the configured key. Do not retry |
| 403 | `auth.insufficient_scope` | The scoped key lacks the scope in `meta.required_scope` |
| 402 | `billing.past_due` | Subscription payment failed. Every endpoint except `/v1/users/me` and `/v1/billing/*` refuses. Alert an operator |
| 403 | `account.permission_missing` | The connected account lacks the permission in `meta.permission` |
| 403 | `account.extra_permission_missing` | X only: connect the account again with the value of `meta.extra_permission` in `extra_permissions` |
| 402 | `platform.twitter.usage_capped` | The customer's X developer app is out of credits or at its spending limit. Do not retry: they add credits at X |
| 403 | `platform.twitter.reply_restricted`, `platform.twitter.subscription_required` | X does not allow this reply, or asks for a paid X subscription. Do not retry |
| 403 | `platform.twitter.chat_encrypted` | X encrypts this chat and SocialAPI cannot decrypt it. Do not retry: the user answers in X, or turns on Decrypt on SocialAPI in the dashboard (one-to-one chats only). See [Encrypted chats on X](connect-and-publish.md#encrypted-chats-on-x) |
| 409 | `platform.twitter.chat_key_changed` | The keys of this encrypted chat changed on X during the send, and the message did not go out. Send it once more, then stop |
| 403 | `platform.twitter.chat_not_enabled` | Encrypted chats are not turned on for your SocialAPI account yet. Do not retry |
| 409 | `platform.twitter.chat_off` | A pass-through route was called while the account's mode is `off`. Set `passthrough` first |
| X's 4xx status | `platform.twitter.chat_request_refused` | X refused a pass-through call for a reason other than a 401, a missing scope or a 429: its problem is in `meta.type`, `meta.title` and `meta.detail`. Those three and a 5xx return `platform.twitter.auth`, `platform.twitter.insufficient_scope` (403, reconnect), `platform.twitter.rate_limit`, and `platform.twitter.unavailable` or `platform.twitter.api_error`, as on every other route |
| 400 | `validation.consent_required`, `validation.mode_invalid` | Setting the encrypted chat mode: `consent: true` is missing, or the API does not take that `mode` (`decrypt` is turned on in the dashboard) |
| 403 | `account.reconnection_required` | The account's token is dead: ask the user to reconnect |
| 401 | `platform.<name>.auth` | Same: reconnect |
| 400 | `validation.body_invalid`, `validation.field_required`, `validation.field_invalid` | Fix the request; show `meta.field` |
| 404 | `resource.not_found`, `account.not_found`, `brand.not_found` | Wrong or foreign id |
| 409 | `resource.conflict` | Duplicate post content (send `skip_duplicate_check: true` only when the user really wants to post it again) or an active invite |
| 409 | `ambiguous_post_id` | Use the SocialAPI post id, not the platform's |
| 501 | `resource.not_supported` | The platform cannot do this. Do not retry |
| 400 | `publishing.validation_failed` | The post fails platform rules: problems in `error.meta.issues` |
| 413 | `billing.storage_quota` | Media storage full |
| 500 | `system.internal` | Retry reads with backoff. Check before repeating writes |
| 503 | `platform.<name>.api_error`, `platform.<name>.<code>` | The platform failed. Retry reads with backoff |

A `502` or `504` never comes from SocialAPI itself: it comes from something in front of it, has no error body, and the request may still have run.

The full list per area (connect, publishing, inbox, Automations, media, analytics, platform-specific) is in the docs' Errors guide.

## Rate limits

All rate limits answer HTTP `429`. SocialAPI's own 429s carry `Retry-After` and the same number in `error.meta.retry_after_seconds`.

| Code | Limits | Retry-After |
|---|---|---|
| `ratelimit.exceeded` | Requests per minute for the SocialAPI account | Yes |
| `publishing.velocity_limit` | Posts per hour and per 24 hours for one publish target. `meta.window` is `hour` or `day` | Yes |
| `platform.<name>.rate_limit` | The platform's own limit | When the platform gives a wait |
| `platform.<name>.throttled` | Calls for an account or Page paused after a platform limit | Yes |
| `messaging.velocity_limit` | DM and reply sending speed for one Instagram account, Facebook Page or WhatsApp number | Yes |
| `messaging.recipient_limit` | Distinct people messaged per UTC day | Yes |
| `inbox.sync_rate_limited`, `accounts.sync_rate_limited`, `accounts.sync_daily_limit` | Repeated sync calls | Yes |
| `validation.post_limit_exhausted`, `validation.interaction_limit_exhausted`, `billing.export_limit`, `billing.export_cooldown`, `billing.export_concurrent`, `billing.post_limit` | Plan allowances | No: do not retry, check `GET /v1/usage` |

Request budget per SocialAPI account, shared by every key, dashboard session and agent connection:

| Connected accounts | Requests per minute |
|---|---|
| 0 to 2 | 60 |
| 3 to 2,000 | 600 |
| More than 2,000 | 1,200 |

Responses can carry `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` (seconds until reset). Read them only when present. More keys do not raise the budget.

Posting caps per publish target (per hour / per 24 hours): Instagram 25 / 45, Facebook 25 / 100, Threads 25 / 250, X 25 / 50, TikTok 25 / 15, Pinterest none / 1,000, every other platform 25 / 50. An immediate publish at a cap is refused with nothing created and no credit spent, and a request with several targets is all or nothing. A scheduled post is never failed by a cap: it goes out late.

A request refused by `ratelimit.exceeded`, `publishing.velocity_limit`, `platform.<name>.throttled` or any `messaging.*` code sent nothing and spent no credit, so retrying it after the wait is safe.

### Retry helper

```ts
async function withRetry(call: () => Promise<Response>, maxAttempts = 4): Promise<Response> {
  let backoff = 60;
  for (let attempt = 1; ; attempt++) {
    const resp = await call();
    if (resp.status !== 429 || attempt === maxAttempts) return resp;
    const body = await resp.clone().json();
    const code: string = body.error?.code ?? '';
    if (code.startsWith('validation.') || code.startsWith('billing.')) return resp; // allowance: waiting minutes does not help
    const retryAfter = Number(resp.headers.get('Retry-After'));
    const wait = retryAfter > 0 ? retryAfter : backoff;
    await new Promise((r) => setTimeout(r, wait * 1000));
    backoff *= 2;
  }
}
```

Use it for reads and for writes refused with a 429 (nothing was sent). Do not wrap a create or send in a retry on timeouts or `5xx`: see below.

## No idempotency keys

No endpoint accepts an idempotency key. What a repeat does:

| Request | A repeat |
|---|---|
| `POST /v1/brands` | Creates another brand (names are not unique) |
| `POST /v1/keys` | Creates another key |
| `POST /v1/webhooks` | Creates another endpoint, even for the same URL |
| `POST /v1/automations` | Creates another Automation |
| `POST /v1/invites` | `409 resource.conflict` while an active invite exists for the same brand and platform |
| `POST /v1/posts` | `409 resource.conflict` only when the same account has a post with the same title and text created in the last 24 hours and now `published`. Drafts, scheduled and publishing posts are not compared |
| Replies and DMs | Sent again, and another interaction credit spent |

So:

1. Persist the returned id as soon as you get it.
2. After a timeout, a `5xx`, or a `502`/`504` from in front of the API, look for the object before you create it again (`GET /v1/posts` with `search`, `from`, `to`; `GET /v1/brands`; `GET /v1/webhooks`).
3. Keep an outbox table keyed by your own operation id, with the SocialAPI id once known, so a crashed worker resumes without sending twice.

## Pagination

Send `limit`, read the next cursor, send it back as `cursor` with exactly the same filters, `sort` and `limit`, until the cursor is absent or empty. A cursor is opaque: never build, parse or edit it.

| Endpoint | Default | Max | Next cursor |
|---|---|---|---|
| `GET /v1/posts` | 25 | 100 | `pagination.next_cursor` |
| `GET /v1/events` | 50 | 100 | `pagination.next_cursor` |
| `GET /v1/inbox/conversations` | 25 | 100 | `pagination.next_cursor` |
| `GET /v1/inbox/conversations/{conversation_id}/messages` | 25 | 200 | `pagination.next_cursor` |
| `GET /v1/inbox/comments` | 25 | 100 | `pagination.next_cursor` |
| `GET /v1/inbox/comments/{post_id}` | 25 | 100 | `pagination.next_cursor` |
| `GET /v1/inbox/comments/{post_id}/{comment_id}/replies` | 10 | 100 | `pagination.next_cursor` |
| `GET /v1/inbox/reviews/{account_id}` | 20 | 50 | `pagination.next_cursor` |
| `GET /v1/accounts/{account_id}/mentions` | 20 | 100 | `next_cursor` |
| `GET /v1/automations/{automation_id}/firings` | 20 | 100 | `next_cursor` |
| Lists under `/v1/platforms/twitter/accounts/{account_id}/`, except `chat/` | 10 | 100 | `pagination.next_cursor` |
| `/v1/platforms/twitter/accounts/{account_id}/chat/conversations` and its `/{conversation_id}/events` | Set by X | Set by X | `meta.next_token`, sent back as `pagination_token` |
| `GET /v1/media` | 50 | 100 | `next_cursor` |
| `GET /v1/webhooks/{webhook_id}/deliveries` | 50 | 100 | `next_cursor` |

A `limit` above the maximum uses the maximum (except webhook deliveries, where it uses 50). A comments page can hold fewer items than `limit` because the platform sets its own page size: keep following the cursor.

Not paginated (everything in one response): `GET /v1/accounts`, `/v1/brands`, `/v1/keys`, `/v1/invites`, `/v1/webhooks`, `/v1/webhooks/events`, `/v1/automations`, `/v1/accounts/{account_id}/pages`, `/v1/inbox/reviews`, `/v1/exports` (50 newest). Analytics endpoints return a date range, not pages.

```ts
async function listAll(path: string, params: Record<string, string>) {
  const items = [];
  let cursor = '';
  do {
    const query = new URLSearchParams(params);
    if (cursor) query.set('cursor', cursor);
    const resp = await fetch('https://api.social-api.ai' + path + '?' + query, {
      headers: { Authorization: 'Bearer YOUR_API_KEY' },
    });
    const body = await resp.json();
    if (!resp.ok) throw new Error(body.error.code + ' ' + body.request_id);
    items.push(...body.data);
    cursor = body.pagination?.next_cursor || body.next_cursor || '';
  } while (cursor);
  return items;
}
```

## Timestamps and ids

- Send timestamps in RFC 3339 / ISO 8601 UTC, such as `2026-10-02T09:00:00Z`.
- Store every id as text: formats differ per object (`acc_...`, UUIDs, `sapi_cmt_...`, platform ids).
