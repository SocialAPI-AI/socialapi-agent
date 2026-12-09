# SocialAPI for DeepSeek Harness

This plugin bundle connects a DeepSeek Harness profile to [SocialAPI](https://social-api.ai): the agent can schedule and publish posts, read and answer comments, DMs, mentions and reviews, and report on accounts across Instagram, Facebook, LinkedIn, YouTube, TikTok, Pinterest, Google Business Profile, X, Threads, Bluesky and more.

It adds one row, `socialapi`, which does two things:

- It connects the SocialAPI MCP server at `https://api.social-api.ai/mcp` over Streamable HTTP, through the harness's own MCP client plugin (`@deepseek-ai/dsh-mcp-client`). Its tools appear as `mcp__socialapi__social_api_<tool>`, for example `mcp__socialapi__social_api_list_accounts`.
- It registers the `socialapi` skill: how to use those tools safely (what needs your confirmation first), platform rules and a writing guide per platform.

## Install

The package is not published on npm. Install it from a checkout of this repository:

```sh
git clone https://github.com/SocialAPI-AI/socialapi-agent.git
cd socialapi-agent
dsh plugin --profile <name> add -w ./plugins/dsh-socialapi
```

The profile needs the harness's MCP client and skill plugins (`@deepseek-ai/dsh-mcp-client` and `@deepseek-ai/dsh-skill`), which the shipped profiles include.

## API key

Create an API key in the SocialAPI dashboard, then make it available as `SOCIALAPI_API_KEY`, either in the environment that launches the harness or in the harness's local credentials store (`$DSH_HOME/.env`):

```sh
export SOCIALAPI_API_KEY=<your key>
```

The key is never written in any configuration. The row sends `Authorization: Bearer ${credential:SOCIALAPI_API_KEY}`, and the MCP client resolves that reference through the harness's credentials provider each time it connects, and removes the value from its logs and error messages. Without the key, the server waits for it and no SocialAPI tools appear.

## Configuration

| Field | Default | Meaning |
|---|---|---|
| `apiKeyEnv` | `SOCIALAPI_API_KEY` | Name of the environment variable (or credentials entry) holding the API key |
| `url` | `https://api.social-api.ai/mcp` | MCP endpoint. Must be `https`, or `http` on `localhost`, `127.0.0.1` or `[::1]` |

To change them, restate the row in your profile's `cordis.patch.yml`:

```yaml
- id: socialapi
  name: dsh-socialapi
  config:
    apiKeyEnv: ACME_SOCIALAPI_KEY
    url: https://api.social-api.ai/mcp
```

## The skill

The packed plugin carries a copy of the repository's `skills/socialapi` folder, made by the `prepack` script: the same skill every other agent host uses, with its `references/` folder. Nothing in git holds a second copy. Running from a checkout without packing, the plugin reads `../../skills/socialapi` directly.

A project or user skill named `socialapi` takes precedence over the bundled one.

## Try it

After installing and setting the key, start a session in that profile and ask:

- "Which social accounts do I have connected?"
- "Draft a LinkedIn post announcing our new pricing page, but don't publish it."
- "What came in overnight? Show me comments and DMs that need a reply."

The agent publishes, schedules, replies or deletes only after you confirm the exact text, account and time.

## Development

```sh
cd plugins/dsh-socialapi
npm test     # node:test, with a fake harness context; also packs the plugin (dry run) and checks the copied skill
npm pack     # builds dsh-socialapi-1.1.0.tgz with skills/socialapi inside
```

The plugin logic is in `plugin.js` and has no harness imports, so the tests pass it a fake MCP client and a fake context. `index.js` binds it to the real `@deepseek-ai/dsh-mcp-client`.

## License

MIT
