# Examples

| Folder or file | What it holds |
|---|---|
| `posts/` | `create_post` request bodies, one per platform and format |
| `cli/` | Shell scripts doing everyday jobs with the `socialapi` CLI |
| `prompts.md` | Prompts to try with each skill |
| `check.mjs` | Checks every body in `posts/` against the API's current OpenAPI spec |

## Post bodies

| File | Platform and option |
|---|---|
| `instagram-reel.json` | Instagram Reel with a cover image, shared to the feed, with a first comment |
| `instagram-carousel.json` | Instagram carousel of 3 images with alt text |
| `facebook-page-link.json` | Facebook Page post with a link preview and a Learn more button |
| `linkedin-page.json` | LinkedIn Page link post with a title, description and Download button |
| `youtube-video.json` | YouTube video with a title, category, tags and a first comment |
| `tiktok-video.json` | TikTok video, public, with a cover frame |
| `pinterest-pin.json` | Pinterest Pin on a board, with a title, link and alt text |
| `google-business-update.json` | Google Business Profile update with a Book button |
| `x-thread.json` | X post continued as a 4-post thread |
| `threads-post.json` | Threads text post with a topic tag |
| `bluesky-post.json` | Bluesky post with an image |
| `scheduled-multi-platform.json` | One post scheduled to Instagram, Facebook, LinkedIn and X, with its own text on 3 of them and its own time on X |

Every body except `scheduled-multi-platform.json` saves a draft: nothing goes public until it is published. Replace each `acc_YOUR_..._ACCOUNT_ID` with an id from `cli/list-accounts.sh` (`YOUR_BOARD_ID` with a board id from `socialapi list-pinterest-boards <account_id>`), and the `example.com` media URLs with public URLs of your own files.

## Keeping them true to the API

```sh
node examples/check.mjs                      # against https://raw.githubusercontent.com/SocialAPI-AI/socialapi-cli/main/openapi.json
node examples/check.mjs ./openapi.json       # against a local copy of the spec
node --test examples/check.test.mjs          # tests of the check itself
```

`check.mjs` uses Node.js built-ins only. It reads the `createPost` request schema from the spec and checks each body: required fields, types, enum values, RFC 3339 dates, and no field the API does not know. It exits with code 1 and names the file and the field when a body does not match.

## CLI scripts

Install the CLI with `npm install -g socialapi-cli`, then:

```sh
examples/cli/login.sh                                         # sign in (skipped when SOCIALAPI_API_KEY is set)
examples/cli/list-accounts.sh [brand_id]                      # account ids for targets
examples/cli/validate.sh examples/posts/instagram-reel.json   # check against each platform's rules, free
examples/cli/draft.sh examples/posts/linkedin-page.json       # save a draft, prints its post id
examples/cli/schedule.sh examples/posts/x-thread.json 2027-01-05T10:00:00Z   # asks before scheduling
examples/cli/check-status.sh <post_id>                        # status per target, with errors
examples/cli/inbox.sh [account_id]                            # latest conversations and commented posts
```
