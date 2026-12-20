---
name: socialapi-integration
description: Guides a coding agent building SocialAPI into an application through the REST API or an official SDK. Covers choosing the TypeScript, Python or Go SDK (and what to do in Java or .NET), API keys from environment variables, the base URL, pagination, error codes, rate limits and Retry-After, safe retries without idempotency keys, webhooks with signature verification, the media upload flow, connecting end users' social accounts, and testing. Use when the user says "integrate SocialAPI into my app", "add social posting to my SaaS", "use the SocialAPI SDK", "install the socialapi npm package", "handle SocialAPI webhooks", "verify the webhook signature", "let my users connect their Instagram", "upload a video with the SocialAPI API", or "why does SocialAPI return 429".
license: MIT
---

# SocialAPI integration

Every SocialAPI MCP tool name ends with the short name used in these skills, such as `list_accounts`: hosts add a prefix such as `social_api_` or `mcp__socialapi__social_api_`. This skill is about application code, which calls the REST API, not MCP tools. Without MCP tools but with a shell, use the socialapi CLI as the socialapi skill's CLI guide describes to try calls by hand while you build.

Write code only against endpoints, fields, headers and SDK functions that exist. Every fact here comes from the SocialAPI docs (docs.social-api.ai), the API source and the SDK repositories. When you need an endpoint this skill does not name, look it up in the API reference or in the OpenAPI spec (`api-reference/openapi.json` in the public SocialAPI-AI/docs repository) before you write the call. Never invent an endpoint, a field or an SDK method, and never invent test data that pretends to be a real account.

## Look at real data before writing code

When the SocialAPI MCP tools (or the CLI) are available, make free read calls first so the code matches real ids and response shapes:

| Before you write | Call |
|---|---|
| Code that targets accounts or brands | `list_accounts`, `list_brands` (real `account_id` and `brand_id` for a test) |
| A publishing call | `validate_post` with the body you plan to send, and `get_constraints` for the platform's text and media limits |
| A media upload | `get_constraints` for the platform's file types and sizes |
| A list with pagination | `list_posts` (or the matching list tool) to see the page and its next cursor |
| A webhook handler | `list_webhooks` to see the endpoints already registered |
| Rate-limit or allowance handling | `get_usage` for the plan's remaining posts and interactions |

These reads cost no credit. Do not call tools that publish, send or delete while building: tests run against code, not against the user's live accounts.

## Rules that are never broken

1. **The key lives on the server.** Read it from an environment variable or a secret manager; the examples here show `YOUR_API_KEY` where that read goes. Never hard-code it, never commit it, never ship it in a browser or mobile bundle. Add `.env` to `.gitignore` and put an empty key placeholder in `.env.example`.
2. **Base URL:** `https://api.social-api.ai/v1`. Auth header: `Authorization: Bearer <key>`. API keys start with `sapi_key_`.
3. **Branch on `error.code`, never on `error.message`.** Log `request_id` with every failure.
4. **Creates are not idempotent.** No endpoint takes an idempotency key. After a timeout, check whether the first request succeeded before you send it again (see "Retries and duplicates").
5. **Verify every webhook** with `X-SocialAPI-Signature-V2` over the raw body, and reject timestamps more than 5 minutes off.
6. **Treat webhooks as at-least-once and unordered.** Deduplicate, and read current state from the API when order matters.
7. **Publishing is asynchronous.** A `201` with status `publishing` is not success: wait for `post.published`, `post.partial` or `post.failed`, or read the post again.

## 1. Choose the SDK

| Language | Package | Install | Client |
|---|---|---|---|
| TypeScript / JavaScript (Node 18+, Deno, Bun, edge, browsers) | `socialapi` on npm | `npm install socialapi` | `client.setConfig({ auth: 'YOUR_API_KEY' })`, then exported functions such as `listAccounts`, `createPost` |
| Python 3.11+ | `socialapi` on PyPI | `pip install socialapi` | `AuthenticatedClient(base_url="https://api.social-api.ai/v1", token="YOUR_API_KEY")`, then modules under `socialapi.api.<tag>` with `sync`, `sync_detailed`, `asyncio`, `asyncio_detailed` |
| Go | `github.com/SocialAPI-AI/socialapi-go` | `go get github.com/SocialAPI-AI/socialapi-go` | `socialapi.NewClientWithResponses(socialapi.DefaultServer, socialapi.WithAPIKey("YOUR_API_KEY"))`, then methods such as `ListAccountsWithResponse` |
| Java, .NET | No SDK yet | | Call the REST API with the platform's HTTP client, or generate a client from the OpenAPI spec |

The three SDKs are generated from the same OpenAPI spec, so function names follow the API's operation ids (`createPost`, `create_post`, `CreatePostWithResponse`), and each ships a webhook verifier. Setup, error handling and examples per language: [references/sdks.md](references/sdks.md).

Prefer the SDK the project's language already has. Use plain HTTP only where no SDK exists, or for the signed-URL `PUT` of a media upload, which goes to a storage host rather than the API.

## 2. Model the app's customers

- A **brand** groups the social accounts of one business or client. When the app serves several customers, create one brand per customer (`POST /v1/brands`) and store its id with the customer. Brand creation is not idempotent: store the id from the first response.
- A **connected account** (`acc_...`) is one social account. Store `account_id` with your user. It stays the same across reconnections.
- Give each service its own key, and restrict keys with scopes and brands when a service needs less than full access (`posts:write`, `webhooks:manage`, and so on: docs guide "Scoped API keys").

## 3. Connect your users' social accounts

1. Server: `POST /v1/accounts/connect` with `platform`, the customer's `brand_id`, your `redirect_uri` and your own `state`.
2. `202` with `auth_url`: redirect the user's browser there. Telegram, Bluesky and App Store Connect answer `201` with the account at once, no redirect.
3. The user lands on your `redirect_uri` with `status` (`success`, `selection_required` or `error`), `platform`, your `state`, and `account_id` (or `account_ids`) on success. Check `state` first.
4. `selection_required` comes with `connection_id`: read the choices with `GET /v1/accounts/pending/{connection_id}` and finish with `POST /v1/accounts/pending/{connection_id}/select` within 30 minutes.
5. Watch `status` on `GET /v1/accounts` (`active`, `reconnect_recommended`, `token_expired`) and the `account.disconnected` event, and offer a reconnect: the same connect call with the same `platform` and the account's current `brand_id`.

Once you register redirect URIs in the dashboard, any other `redirect_uri` is refused. Full flow, redirect parameters, invites for agency clients and per-platform notes: [references/connect-and-publish.md](references/connect-and-publish.md).

## 4. Publish and upload media

- `POST /v1/posts` with `text`, `targets` (one per `account_id`) and either `publish_now` set to `true`, a future `scheduled_at` (RFC 3339), or neither to save a draft.
- Check a post first with `POST /v1/posts/validate`: it costs no credit and returns each platform's problems.
- Media: a public URL goes in as `{"source_type": "url", "source": "https://..."}`. Files up to 50 MB: `POST /v1/media/upload` (multipart `file`). Larger files: `GET /v1/media/upload-url`, `PUT` the bytes to `upload_url` within 15 minutes with the same `Content-Type`, then `POST /v1/media/{media_id}/verify`. Only `ready` media publishes.
- Read the outcome from `post.published`, `post.partial` and `post.failed` events, or `GET /v1/posts/{post_id}`. `POST /v1/posts/{post_id}/retry` resends the failed targets.

Details and code: [references/connect-and-publish.md](references/connect-and-publish.md).

## 5. Pagination

Send `limit`, read the next cursor, send it back as `cursor` with the same filters until it is absent or empty. The cursor is `pagination.next_cursor` on most endpoints (`/v1/posts`, `/v1/inbox/...`, `/v1/events`) and a top-level `next_cursor` on others (`/v1/media`, mentions, Automation firings, webhook deliveries). Never build or edit a cursor. Some lists are not paginated at all (`/v1/accounts`, `/v1/brands`, `/v1/webhooks`). Table per endpoint: [references/errors.md](references/errors.md#pagination).

## 6. Errors, rate limits and retries

Every failure on `/v1` is `{"error": {"code", "message", "meta"}, "request_id"}`.

| Situation | What the code does |
|---|---|
| `429` with `Retry-After` (`ratelimit.exceeded`, `publishing.velocity_limit`, `platform.<name>.throttled`, `messaging.velocity_limit`) | Wait `Retry-After` seconds (same value as `error.meta.retry_after_seconds`), then retry |
| `429 platform.<name>.rate_limit` without `Retry-After` | Wait 60 seconds, double on each further 429 |
| `validation.post_limit_exhausted`, `validation.interaction_limit_exhausted`, `billing.*` | Do not retry. Plan allowance: check `GET /v1/usage` |
| `account.reconnection_required`, `platform.<name>.auth` | Ask the user to reconnect the account |
| `validation.*` | Show the field from `error.meta.field`. Do not retry unchanged |
| `500 system.internal`, `503` | Retry reads with backoff. Before repeating a create or a send, check whether it happened |
| `402 billing.past_due` | The SocialAPI subscription payment failed. Stop and alert an operator |

The request budget is per SocialAPI account and shared by every key: 60 requests a minute with 0 to 2 connected accounts, 600 with 3 to 2,000, 1,200 above. Read `X-RateLimit-Remaining` and `X-RateLimit-Reset` when present. Use webhooks instead of polling.

Full tables, every 429 code and a retry helper: [references/errors.md](references/errors.md).

### Retries and duplicates

- Repeating `POST /v1/brands`, `/v1/keys`, `/v1/webhooks` or `/v1/automations` creates another one. Repeating a reply or DM sends it again and spends another credit.
- `POST /v1/posts` refuses a post with the same title and text on the same account created in the last 24 hours and now `published` (`409 resource.conflict`). Drafts, scheduled and still-publishing posts are not compared, so do not rely on it.
- After a timeout: persist the id when you got one. Otherwise list (`GET /v1/posts?search=...`, `GET /v1/brands`) and look for the object before creating it again. Keep your own record of requests sent, keyed by your own id, so a worker restart does not send twice.

## 7. Webhooks

1. Register an HTTPS endpoint: `POST /v1/webhooks` with `url` and `events`. Store the returned `secret` in a secret manager at once: it is shown only once.
2. On each request read the **raw body**, then check `X-SocialAPI-Signature-V2` = `sha256=` + hex HMAC-SHA256 keyed with the secret over `<X-SocialAPI-Timestamp>.<raw body>`, compared in constant time, and reject a timestamp more than 300 seconds from now. The SDK verifiers do exactly this.
3. Store the body, answer `2xx` within 10 seconds, process afterward.
4. Deduplicate on `X-SocialAPI-Delivery`, and on the event's own id (`data.id` for comments and DMs, `data.post_id` with the event name for posts), because a manual retry creates a new delivery id.
5. Route by `brand_id` in the payload: one endpoint receives every brand's events.

Failed attempts are retried up to 10 times over about 14 hours. Event names, payload fields, retry schedule and verified handlers in each language: [references/webhooks.md](references/webhooks.md).

## 8. Testing

There is no sandbox: every call acts on real accounts and real plan allowances.

- Unit tests: mock HTTP at the SDK's client boundary (each SDK accepts a custom fetch, HTTP client or transport) and assert on the request and on error handling for a `429`, a `validation.*` and a `publishing` response.
- Webhook tests: sign a fixture body with a test secret in the test itself and assert the handler accepts it, and rejects a changed body, a wrong secret and a timestamp older than 5 minutes.
- Live checks: use a dedicated key, a test brand and a test social account you own. `POST /v1/posts/validate` and drafts cost no credit. `POST /v1/webhooks/{webhook_id}/test` sends a signed test delivery to your endpoint. The free plan has 10 posts and 50 interactions a month.
- Keys and webhook secrets in CI come from the CI secret store, never from the repository.

## Before you call the integration done

- [ ] No key, webhook secret or token in the repository, the client bundle or logs.
- [ ] Every API failure path reads `error.code` and logs `request_id`.
- [ ] 429 handling honours `Retry-After`; plan allowances are not retried.
- [ ] No create or send is retried blindly after a timeout.
- [ ] Webhook handler verifies V2 signatures on the raw body, checks the timestamp, deduplicates, answers fast.
- [ ] Post status is read after publishing, not assumed from the `201`.
- [ ] Paginated lists follow the cursor to the end.
- [ ] Tests cover signature verification and error branches.
