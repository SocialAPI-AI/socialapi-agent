# SocialAPI for DeepSeek Harness

This bundle connects a DeepSeek Harness (`dsh`) profile to [SocialAPI](https://social-api.ai): the agent can schedule and publish posts, read and answer comments, DMs, mentions and reviews, and report on accounts across Instagram, Facebook, LinkedIn, YouTube, TikTok, Pinterest, Google Business Profile, X, Threads, Bluesky and more.

## Install

```sh
dsh plugin --profile <name> add github:SocialAPI-AI/socialapi-agent
export SOCIALAPI_API_KEY=<your key>     # create one in the SocialAPI dashboard
dsh --profile <name>
```

dsh installs the repository from source: there is no build step and nothing to publish. The repository's root `package.json` declares the bundle (`dsh.bundle.patch`), which points at this folder's `cordis.patch.yml`.

## What it adds

The layer in `cordis.patch.yml` adds two rows.

| Row | What it does | When it is on |
|---|---|---|
| `socialapi-skills` | Serves every skill in the repository's `skills/` folder: socialapi, inbox-triage, review-replies, comment-automations, post-scheduling, repurpose-content, brand-voice, failed-post-troubleshooting, performance-report and socialapi-integration | Always |
| `socialapi-mcp` | Connects the SocialAPI MCP server at `https://api.social-api.ai/mcp` over Streamable HTTP. Its tools appear as `mcp__socialapi__social_api_<tool>`, for example `mcp__socialapi__social_api_list_accounts` | When `SOCIALAPI_API_KEY` is set |

dsh's MCP client sends fixed headers and runs no OAuth, so without a key every SocialAPI tool call would fail. The MCP row is therefore disabled until `SOCIALAPI_API_KEY` is set. The check runs when dsh starts: after setting the key, restart dsh. Without the key the skills still load, and the socialapi skill's CLI guide covers the same jobs with the `socialapi` command.

The key is never written in any file. The row reads it from the environment when dsh starts, with ``Authorization: !!js '`Bearer ${process.env.SOCIALAPI_API_KEY}`'``, the same `!!js` form the `disabled` check uses.

A project or user skill with the same name as one of these skills takes precedence over it.

## Another env var name or endpoint

Restate the `socialapi-mcp` row in your own profile patch. A row's config is replaced as a whole, so restate every field, and change the variable name in both `disabled` and `Authorization`:

```yaml
- id: socialapi-mcp
  name: '@deepseek-ai/dsh-mcp-client'
  disabled: !!js (process.env.ACME_SOCIALAPI_KEY ?? '') === ''
  config:
    serverName: socialapi
    transport: streamable-http
    url: https://api.social-api.ai/mcp
    headers:
      Authorization: !!js '`Bearer ${process.env.ACME_SOCIALAPI_KEY}`'
```

The `disabled` expression must not begin with `!`: YAML would read it as a second tag and the whole layer would fail to parse.

## Try it

- "Which social accounts do I have connected?"
- "Draft a LinkedIn post announcing our new pricing page, but don't publish it."
- "What came in overnight? Show me the comments and DMs that need a reply."

The agent publishes, schedules, replies or deletes only after you confirm the exact text, account and time.

## Development

`index.js` is hand-written ESM with no dependency: it implements the skill provider `list`/`get` contract of `ctx.skills` directly, instead of importing a harness package that would install a second copy next to the host's. The tests use a fake harness context and the fixture skills in `fixtures/skills`, so they do not depend on the real skills.

```sh
node --test plugins/dsh-socialapi     # from the repository root
```

Node loads a folder passed to `node --test` as a module, which is `index.js`; in that test process only, `index.js` hands over to `plugin.test.mjs`. `node --test "plugins/dsh-socialapi/*.test.mjs"` runs the same tests.

## License

MIT
