# SocialAPI from a shell: the socialapi CLI

Use this guide when no SocialAPI MCP tool is available but a shell is. The `socialapi` command calls the same SocialAPI REST API the MCP tools call, so every rule of the socialapi skill still applies: `list-accounts` first, never guess an id, confirm first, check the result of a publish. Only the way of calling changes.

## Install and sign in

```sh
npm install -g socialapi-cli     # needs Node.js 20 or later
socialapi whoami                 # which SocialAPI account the credential belongs to
```

The `--api-key` flag wins over the key stored by `socialapi login`.

- A person at the computer: `socialapi login` opens the SocialAPI sign-in page and stores a new API key for this computer. `socialapi login --no-browser` only prints the sign-in URL (on stderr), to hand to the person; it must be opened on the same computer, within 5 minutes.
- No browser (CI, a sandbox, a remote agent): ask the user to run `socialapi login --with-api-key` themselves with a key from the SocialAPI dashboard, or pass `--api-key YOUR_API_KEY`.
- Without a credential, every command exits with code 2 and `no_credential`: ask the user to sign in or give a key. Never print, log or commit a key.
- `socialapi logout` removes the stored key.

## Commands

There is one command per API operation, named after its `operationId` in kebab case: `listAccounts` is `socialapi list-accounts`, `replyToComment` is `socialapi reply-to-comment`.

```sh
socialapi commands comment --json   # find commands by name, tag or summary
socialapi reply-to-comment --help   # arguments, flags, allowed values of one command
```

Arguments:
- Path parameters are positional, in path order: `socialapi list-messages <conversation_id>`.
- Query parameters and top-level body fields are `--kebab-case` flags: `account_id` is `--account-id`.
- Booleans: `--publish-now` for true, `--publish-now=false` for false.
- Arrays of strings: `--account-ids a,b` or repeat the flag. Objects and arrays of objects: JSON, `--targets '[{"account_id":"acc_1"}]'`.
- The whole JSON body: `--data '{...}'`, `--data @body.json` or `--data -` (stdin). Flags override the same top-level fields.
- Paginated lists accept `--all` to fetch every page into one document, or `--cursor <next_cursor>` for one more page.

## Output and exit codes

On success, stdout holds only the response JSON; parse it (for example `socialapi list-accounts | jq -r '.data[].id'`). Errors are one JSON document on stderr.

| Exit | Meaning | Next step |
|---|---|---|
| 0 | Success | Use stdout. |
| 1 | The API returned an error | stderr holds `{"error":{"code":"...","message":"...","meta":{...}},"request_id":"..."}`. Read `error.code` with the socialapi skill's error table; quote `request_id` to support. |
| 2 | Invalid usage (`invalid_usage`), no credential (`no_credential`), a base URL that is not https (`insecure_base_url`), or a browser sign-in not finished in time (`login_timeout`) | Fix the command with `--help`, or sign in. |
| 3 | The API could not be reached (`network_error`, `timeout`) | Check the network, retry later, or raise `--timeout`. |

The CLI already retries a 429 up to 3 times, waiting for `Retry-After` (at most 60 seconds each). A 429 that remains, and every `validation.*` or `billing.*` code, means stop: do not loop.

## The same jobs

```sh
# Accounts, brands
socialapi list-accounts --brand-id <brand_id>
socialapi list-brands

# Comments that came in, and replying (after the user approved the text)
socialapi list-commented-posts --min-comments 1 --limit 100
socialapi list-comments <post_id> --account-id <account_id> --all
socialapi reply-to-comment <post_id> --account-id <account_id> --comment-id <comment_id> --text "Thanks for the kind words!"

# DMs
socialapi list-conversations --limit 100
socialapi list-messages <conversation_id>
socialapi send-message <conversation_id> --account-id <account_id> --text "Your order ships today."
socialapi send-message <conversation_id> --account-id <account_id> --attachments '[{"source_type":"url","source":"https://example.com/photo.jpg"}]'

# Reviews
socialapi list-review-accounts
socialapi list-reviews <account_id> --order newest
socialapi reply-to-review <review_id> --account-id <account_id> --text "Thank you for the kind words."

# Check, draft, schedule, publish
socialapi validate-post --text "..." --account-ids acc_1,acc_2 --platform-data '{"instagram":{"content_type":"feed"}}'
socialapi create-post --text "..." --targets '[{"account_id":"acc_1"}]'                                  # draft
socialapi create-post --text "..." --targets '[{"account_id":"acc_1"}]' --scheduled-at 2026-10-20T09:00:00+02:00
socialapi create-post --text "..." --targets '[{"account_id":"acc_1"}]' --queue-id default
socialapi get-post <post_id>                                                                               # until published, partial or failed

# Media: the CLI can upload a local file directly
socialapi upload-media --file ./photo.jpg
```

A shell can also send a file to an upload URL: `get-media-upload-url`, then `curl -X PUT -H 'Content-Type: image/jpeg' --data-binary @photo.jpg '<upload_url>'`, then `verify-media-upload <media_id>`.

The CLI covers the whole REST API, including operations no MCP tool offers (uploading a file directly, WhatsApp templates, platform insights, Pinterest board management). Find them with `socialapi commands <word>`.

## MCP tool to CLI command

Field names match the tool's, in kebab case, except where a value moves to a positional argument. DM tools take `thread_id`; the command takes it as `<conversation_id>`.

| MCP tool | CLI command |
|---|---|
| `list_accounts` | `socialapi list-accounts` |
| `connect_account` | `socialapi connect-account` |
| `list_pending_profiles` | `socialapi get-pending-connection <connection_id>` |
| `select_pending_profile` | `socialapi select-pending-connection <connection_id>` |
| `update_account_permissions` | `socialapi update-account-permissions <account_id>` |
| `disconnect_account` | `socialapi disconnect-account <account_id>` |
| `get_creator_info` | `socialapi get-creator-info <account_id>` |
| `create_invite` | `socialapi create-invite` |
| `list_invites` | `socialapi list-invites` |
| `revoke_invite` | `socialapi revoke-invite <invite_id>` |
| `list_brands` | `socialapi list-brands` |
| `create_brand` | `socialapi create-brand` |
| `update_brand` | `socialapi update-brand <brand_id>` |
| `delete_brand` | `socialapi delete-brand <brand_id>` |
| `list_account_pages` | `socialapi list-account-pages <account_id>` |
| `update_account_page` | `socialapi update-account-page <account_id> <page_id>` |
| `list_pinterest_boards` | `socialapi list-pinterest-boards <account_id>` |
| `get_me` | `socialapi get-current-user` |
| `patch_me` | `socialapi update-current-user` |
| `get_usage` | `socialapi get-usage` |
| `get_account_limits` | `socialapi get-account-limits <account_id>` |
| `list_keys` | `socialapi list-api-keys` |
| `revoke_key` | `socialapi revoke-api-key <key_id>` |
| `send_feedback` | none: MCP only. From a shell, tell the user to write to contact@social-api.ai |
| `report_missing_capability` | none: MCP only. Check `socialapi commands <word>` first: the CLI covers more than the tools |
| `list_inbox_posts` | `socialapi list-commented-posts` |
| `list_post_comments` | `socialapi list-comments <post_id>` |
| `get_comment_replies` | `socialapi list-comment-replies <post_id> <comment_id>` |
| `reply_to_comment` | `socialapi reply-to-comment <post_id>` |
| `private_reply_to_comment` | `socialapi send-private-reply <post_id> <comment_id>` |
| `hide_comment` | `socialapi hide-comment <post_id> <comment_id>` |
| `unhide_comment` | `socialapi unhide-comment <post_id> <comment_id>` |
| `like_comment` | `socialapi like-comment <post_id> <comment_id>` |
| `unlike_comment` | `socialapi unlike-comment <post_id> <comment_id>` |
| `delete_comment` | `socialapi delete-comment <post_id> <comment_id>` |
| `moderate_comment` | `socialapi hide-comment`, `socialapi unhide-comment` or `socialapi delete-comment`, each `<post_id> <comment_id>` |
| `list_conversations` | `socialapi list-conversations` |
| `get_conversation` | `socialapi get-conversation <conversation_id>` |
| `list_messages` | `socialapi list-messages <conversation_id>` |
| `send_dm` | `socialapi send-message <conversation_id>` |
| `update_conversation` | `socialapi update-conversation <conversation_id>` |
| `mark_conversation_read` | `socialapi mark-conversation-read <conversation_id>` |
| `send_sender_action` | `socialapi send-sender-action <conversation_id>` |
| `list_review_accounts` | `socialapi list-review-accounts` |
| `get_reviews` | `socialapi list-reviews <account_id>` |
| `reply_to_review` | `socialapi reply-to-review <review_id>` |
| `get_mentions` | `socialapi list-mentions <account_id>` |
| `reply_to_mention` | `socialapi reply-to-mention <account_id>` |
| `list_instagram_stories` | `socialapi list-instagram-stories <account_id>` |
| `list_posts` | `socialapi list-posts` |
| `get_post` | `socialapi get-post <post_id>` |
| `create_post` | `socialapi create-post` |
| `update_post` | `socialapi update-post <post_id>` |
| `publish_post` | `socialapi publish-post <post_id>` |
| `retry_post` | `socialapi retry-post <post_id>` |
| `unpublish_post` | `socialapi unpublish-post <post_id>` |
| `delete_post` | `socialapi delete-post <post_id>` |
| `validate_post` | `socialapi validate-post` |
| `get_constraints` | `socialapi get-platform-constraints` |
| `get_post_metrics` | `socialapi get-post-metrics <post_id>` |
| `get_posts_metrics` | `socialapi get-batch-post-metrics` |
| `list_queues` | `socialapi list-queues` |
| `get_queue` | `socialapi get-queue <queue_id>` |
| `create_queue` | `socialapi create-queue` |
| `update_queue` | `socialapi update-queue <queue_id>` |
| `delete_queue` | `socialapi delete-queue <queue_id>` |
| `preview_queue` | `socialapi preview-queue <queue_id>` |
| `get_media_upload_url` | `socialapi get-media-upload-url` |
| `verify_media_upload` | `socialapi verify-media-upload <media_id>` |
| `list_media` | `socialapi list-media` |
| `delete_media` | `socialapi delete-media <media_id>` |
| `get_storage_usage` | `socialapi get-media-storage` |
| `get_analytics_overview` | `socialapi get-analytics-overview` |
| `get_account_analytics` | `socialapi get-account-analytics <account_id>` |
| `get_brand_analytics` | `socialapi get-brand-analytics <brand_id>` |
| `get_post_analytics` | `socialapi get-post-analytics <post_id>` |
| `get_followers_analytics` | `socialapi get-followers-analytics` |
| `create_export` | `socialapi create-export <account_id>` |
| `get_export` | `socialapi get-export <export_id>` |
| `list_exports` | `socialapi list-exports` |
| `get_export_videos` | `socialapi list-export-videos <export_id>` |
| `list_automations` | `socialapi list-automations` |
| `get_automation` | `socialapi get-automation <automation_id>` |
| `create_automation` | `socialapi create-automation` |
| `update_automation` | `socialapi update-automation <automation_id>` |
| `delete_automation` | `socialapi delete-automation <automation_id>` |
| `list_automation_firings` | `socialapi list-automation-firings <automation_id>` |
| `list_webhooks` | `socialapi list-webhooks` |
| `get_webhook` | `socialapi get-webhook <webhook_id>` |
| `create_webhook` | `socialapi create-webhook` |
| `update_webhook` | `socialapi update-webhook <webhook_id>` |
| `delete_webhook` | `socialapi delete-webhook <webhook_id>` |
| `test_webhook` | `socialapi test-webhook <webhook_id>` |
| `list_webhook_deliveries` | `socialapi list-webhook-deliveries <webhook_id>` |
| `get_webhook_delivery` | `socialapi get-webhook-delivery <webhook_id> <delivery_id>` |
| `retry_webhook_delivery` | `socialapi retry-webhook-delivery <webhook_id> <delivery_id>` |
| `list_events` | `socialapi list-events` |
| `events_summary` | `socialapi get-events-summary` |

Differences from the tools:
- `reply-to-review` also needs `--account-id`, like `reply_to_review`.
- `delete-comment`, `hide-comment` and the other comment actions need `--account-id`.
- Each action of an X tool is a command of its own: `search` of `list_x_posts` is `socialapi search-twitter-posts <account_id>`. Find them with `socialapi commands twitter`.
- The confirm-first rules apply to the matching commands exactly as to the tools.
