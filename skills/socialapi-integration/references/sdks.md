# SocialAPI SDKs

The official SDKs are generated from the API's OpenAPI spec, so each has one function per endpoint, named after the endpoint's operation id. The hand-written parts are the client setup helpers and the webhook verifier. The default base URL is `https://api.social-api.ai/v1` in every SDK.

| | TypeScript | Python | Go |
|---|---|---|---|
| Package | `socialapi` (npm) | `socialapi` (PyPI) | `github.com/SocialAPI-AI/socialapi-go` |
| Runtime | Node 18+, Deno, Bun, edge runtimes, browsers | Python 3.11+ | Go modules |
| Repository | SocialAPI-AI/socialapi-typescript | SocialAPI-AI/socialapi-python | SocialAPI-AI/socialapi-go |
| Webhook verifier | `verifyWebhook(secret, rawBody, headers)` returns a promise of a boolean | `socialapi.webhooks.verify_webhook(secret, body, headers)` returns a boolean | `socialapi.VerifyWebhook(secret, body, header, 0)` returns an error |

Even in a browser-capable runtime, an API key must never reach a browser: call SocialAPI from your server.

## TypeScript

```bash
npm install socialapi
```

```ts
import { client, listAccounts, createPost } from 'socialapi';

client.setConfig({ auth: process.env.SOCAPI_KEY });

const { data, error, response } = await listAccounts({ query: { brand_id: brandId } });
if (error) {
  // error is the API's error body: { error: { code, message, meta }, request_id }
  console.error(error.error.code, error.request_id, response.status);
}

const post = await createPost({
  body: {
    text: 'Spring sale starts today',
    targets: [{ account_id: accountId }],
    publish_now: true,
  },
});
```

- Every endpoint is an exported function taking `{ path, query, body }` as needed, and returning `{ data, error, response }`. `response.headers.get('Retry-After')` gives the wait on a 429.
- Pass `throwOnError: true` in the options to throw instead of returning `error`.
- For tests or several keys, build your own client: `createClient(createConfig({ baseUrl: 'https://api.social-api.ai/v1', auth: key, fetch }))` and pass it as `client` in each call's options. The `fetch` option lets a test answer requests without a network.
- Function names: `listAccounts`, `connectAccount`, `getPendingConnection`, `selectPendingConnection`, `disconnectAccount`, `listBrands`, `createBrand`, `listPosts`, `createPost`, `getPost`, `updatePost`, `publishPost`, `retryPost`, `unpublishPost`, `deletePost`, `validatePost`, `getPostMetrics`, `getBatchPostMetrics`, `uploadMedia`, `getMediaUploadUrl`, `verifyMediaUpload`, `listMedia`, `deleteMedia`, `listCommentedPosts`, `listComments`, `replyToComment`, `listConversations`, `listMessages`, `sendMessage`, `listReviewAccounts`, `listReviews`, `replyToReview`, `listWebhooks`, `createWebhook`, `updateWebhook`, `deleteWebhook`, `listWebhookEventTypes`, `listWebhookDeliveries`, `getWebhookDelivery`, `retryWebhookDelivery`, `testWebhook`, `getUsage`, `getAnalyticsOverview`, `getAccountAnalytics`, `getBrandAnalytics`, `getPostAnalytics`, `listEvents`. Check `src/client/sdk.gen.ts` in the package for the rest.

Webhook verification (raw body, before JSON parsing):

```ts
import { verifyWebhook } from 'socialapi';

export async function POST(request: Request) {
  const raw = await request.text();
  if (!(await verifyWebhook(process.env.SOCAPI_WEBHOOK_SECRET!, raw, request.headers))) {
    return new Response('invalid signature', { status: 401 });
  }
  const event = JSON.parse(raw);
  await saveForProcessing(request.headers.get('x-socialapi-delivery'), event);
  return new Response('ok');
}
```

`verifyWebhook` accepts a `Headers` object or a plain header record, and an optional tolerance in seconds (default 300).

## Python

```bash
pip install socialapi
```

```python
import os

from socialapi import AuthenticatedClient
from socialapi.api.accounts import list_accounts
from socialapi.api.posts import create_post
from socialapi.models import CreatePostRequest, ErrorResponse

client = AuthenticatedClient(
    base_url="https://api.social-api.ai/v1",
    token=os.environ["SOCAPI_KEY"],
)

accounts = list_accounts.sync(client=client, brand_id=brand_id)
if isinstance(accounts, ErrorResponse):
    raise RuntimeError(f"{accounts.error.code} (request_id {accounts.request_id})")

resp = create_post.sync_detailed(
    client=client,
    body=CreatePostRequest.from_dict({
        "text": "Spring sale starts today",
        "targets": [{"account_id": account_id}],
        "publish_now": True,
    }),
)
if resp.status_code == 429:
    wait = int(resp.headers.get("Retry-After", "60"))
```

- Each endpoint is a module under `socialapi.api.<tag>` (`accounts`, `brands`, `posts`, `media`, `inbox`, `inbox_comments`, `inbox_reviews`, `webhooks`, `analytics`, `usage`, ...) with four functions: `sync` and `asyncio` return the parsed body (the model or an `ErrorResponse`), `sync_detailed` and `asyncio_detailed` return a `Response` with `status_code`, `headers`, `content` and `parsed`. Use the detailed form when you need `Retry-After` or the status.
- Module names are the operation ids in snake case, the same names as the TypeScript functions.
- `AuthenticatedClient` is the client for every authenticated endpoint. `httpx_args` passes options to the underlying HTTP client, and `set_httpx_client` replaces it, which is how tests answer requests without a network.

Webhook verification:

```python
import os

from flask import Flask, abort, request
from socialapi.webhooks import verify_webhook

app = Flask(__name__)

@app.post("/webhooks/socialapi")
def socialapi_webhook():
    raw = request.get_data()
    if not verify_webhook(os.environ["SOCAPI_WEBHOOK_SECRET"], raw, request.headers):
        abort(401)
    save_for_processing(request.headers.get("X-SocialAPI-Delivery"), request.get_json())
    return "", 200
```

Header lookup is case-insensitive, and the default tolerance is 300 seconds (`tolerance_seconds` changes it).

## Go

```bash
go get github.com/SocialAPI-AI/socialapi-go
```

```go
client, err := socialapi.NewClientWithResponses(
	socialapi.DefaultServer,
	socialapi.WithAPIKey(os.Getenv("SOCAPI_KEY")),
)
if err != nil {
	log.Fatal(err)
}

resp, err := client.ListAccountsWithResponse(ctx, &socialapi.ListAccountsParams{})
if err != nil {
	return err // transport error
}
if resp.JSON200 == nil {
	// resp.StatusCode(), resp.Body, and typed error bodies such as resp.JSON401
	return fmt.Errorf("list accounts: HTTP %d", resp.StatusCode())
}
```

- Each endpoint has a `<OperationId>WithResponse` method (`CreatePostWithResponse`, `ListPostsWithResponse`, `GetMediaUploadUrlWithResponse`, `VerifyMediaUploadWithResponse`, ...). Endpoints with a body also have `<OperationId>WithBodyWithResponse` for a raw body, which is how `UploadMediaWithBodyWithResponse` sends multipart.
- The result has a typed field per status (`JSON201`, `JSON400`, `JSON429`, ...), `StatusCode()`, `Body` and `HTTPResponse` (for `HTTPResponse.Header.Get("Retry-After")`).
- `socialapi.WithHTTPClient` swaps the HTTP client, for tests or timeouts.

Webhook verification:

```go
func socialapiWebhook(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "bad body", http.StatusBadRequest)
		return
	}
	if err := socialapi.VerifyWebhook(os.Getenv("SOCAPI_WEBHOOK_SECRET"), body, r.Header, 0); err != nil {
		http.Error(w, "invalid signature", http.StatusUnauthorized)
		return
	}
	saveForProcessing(r.Header.Get("X-SocialAPI-Delivery"), body)
	w.WriteHeader(http.StatusOK)
}
```

A tolerance of `0` uses the default of 5 minutes. A failed check returns `socialapi.ErrInvalidWebhookSignature`.

## Java and .NET

There is no Java or .NET SDK yet: the SocialAPI-AI/socialapi-java and SocialAPI-AI/socialapi-dotnet repositories hold no code. Either:

- call the REST API with the platform's HTTP client (`java.net.http.HttpClient`, `System.Net.Http.HttpClient`), sending `Authorization: Bearer <key>` and JSON bodies, or
- generate a client from the OpenAPI spec (`api-reference/openapi.json` in the public SocialAPI-AI/docs repository) with the generator the project already uses.

Write the webhook check by hand from [webhooks.md](webhooks.md): HMAC-SHA256 keyed with the secret's UTF-8 bytes over `timestamp + "." + raw body`, hex digest prefixed with `sha256=`, compared in constant time (`MessageDigest.isEqual` in Java, `CryptographicOperations.FixedTimeEquals` in .NET), and the timestamp within 300 seconds.

## Versions

SDK versions follow semver from changes in the API spec, and every release is regenerated from the spec. Pin a version range in the project's manifest and read the package's changelog before a major upgrade. The API ignores request fields it does not know, so a misspelled field is silently dropped: prefer the SDK's typed request objects over hand-built JSON.
