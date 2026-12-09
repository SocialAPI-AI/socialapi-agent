# SocialAPI agent

SocialAPI skills and plugin for AI agents. Your agent schedules and publishes posts, answers comments, DMs, reviews and mentions, sets up comment automations, and reports on results across Instagram, Facebook, Threads, TikTok, YouTube, X, LinkedIn, Google Business Profile, Pinterest, WhatsApp, Telegram, Zalo, Bluesky and App Store reviews. It works in Claude Code, claude.ai, Codex, ChatGPT, Cursor, Copilot, VS Code, Gemini CLI, Antigravity, OpenClaw and any host that reads `SKILL.md` files.

The package connects your agent to one MCP server, `https://api.social-api.ai/mcp`, and adds ten skills that tell the agent how to do the work well: what to read first, how to write for each platform, and when to stop and ask you.

## Skills

| Skill | What it does |
| --- | --- |
| `socialapi` | The core skill: accounts, tools, platform support, the writing guide, the CLI guide and the confirm-first rules the other skills follow. |
| `inbox-triage` | Sorts new comments and DMs by what needs a reply and drafts the replies. |
| `review-replies` | Reads Google Business Profile and App Store reviews and drafts on-brand responses. |
| `comment-automations` | Sets up keyword automations that reply to comments or send a DM. |
| `post-scheduling` | Drafts, validates and schedules posts for each platform. |
| `repurpose-content` | Turns one piece of content into posts sized for each network. |
| `brand-voice` | Learns your brand's voice from your own posts and replies and saves it as a profile. |
| `failed-post-troubleshooting` | Finds why a post failed and fixes or retries it. |
| `performance-report` | Reports on account and post performance over a period. |
| `socialapi-integration` | Helps developers call the SocialAPI REST API, SDKs and webhooks from their own code. |

## Install

Every command below installs from this repository, `SocialAPI-AI/socialapi-agent`. Release zips are on the [releases page](https://github.com/SocialAPI-AI/socialapi-agent/releases).

| Host | Install |
| --- | --- |
| Claude Code | `/plugin install socialapi --marketplace SocialAPI-AI/socialapi-agent` (or `/plugin marketplace add SocialAPI-AI/socialapi-agent`, then `/plugin install socialapi@socialapi`) |
| claude.ai and Claude Desktop | Download `socialapi-claude-<version>.zip` from the releases page, open **Plugins** (claude.ai/plugins), choose **Add**, then **Upload plugin**, and pick the zip. |
| Codex | `codex plugin marketplace add SocialAPI-AI/socialapi-agent`, then `codex plugin add socialapi@socialapi` (or `/plugins` in the Codex TUI) |
| ChatGPT | Open **Settings > Plugins**, select **Post Schedule DMs by SocialAPI**, then **Connect**. |
| Cursor / Grok Build | `git clone https://github.com/SocialAPI-AI/socialapi-agent ~/.cursor/plugins/local/socialapi`, then run **Developer: Reload Window** (or install it from your team marketplace). |
| GitHub Copilot CLI | `copilot plugin install SocialAPI-AI/socialapi-agent` |
| VS Code | Run **Chat: Install Plugin from Source** from the Command Palette and enter `https://github.com/SocialAPI-AI/socialapi-agent`. |
| Gemini CLI | `gemini extensions install https://github.com/SocialAPI-AI/socialapi-agent` |
| Antigravity | `agy plugin install https://github.com/SocialAPI-AI/socialapi-agent` |
| OpenClaw | `openclaw plugins install git:github.com/SocialAPI-AI/socialapi-agent` |
| DeepSeek Harness | `dsh plugin --profile <name> add github:SocialAPI-AI/socialapi-agent` (works once the repo is public, or with GitHub access). The skills work at once. The tools need `SOCIALAPI_API_KEY`, because dsh's MCP client runs no OAuth. Details in [plugins/dsh-socialapi/README.md](https://github.com/SocialAPI-AI/socialapi-agent/blob/main/plugins/dsh-socialapi/README.md). |
| Any skills host (`npx skills`) | `npx skills add SocialAPI-AI/socialapi-agent` |
| GitHub CLI | `gh skill install SocialAPI-AI/socialapi-agent --all` |

`npx skills` and `gh skill` install the skills only. Add the MCP server `https://api.social-api.ai/mcp` (streamable HTTP) to your host, or install the CLI below, so the skills have tools to call.

## Sign in

The first time the agent calls a SocialAPI tool, your host opens a browser window to sign in to SocialAPI with OAuth. No key is stored in this package or in any manifest.

For headless use (CI, servers, scripts) use the SocialAPI CLI with an API key from the dashboard:

```sh
npm install -g socialapi-cli
export SOCIALAPI_API_KEY=...   # or run: socialapi login
```

Without MCP tools but with a shell, the skills follow the socialapi skill's CLI guide and run the same jobs through `socialapi` commands.

## Safety model

- The agent reads, drafts and validates freely. Drafts reach nobody.
- Before anything that reaches people or goes public (a reply, a DM, a published, scheduled or queued post, an edit to a post, a retry, an automation) the agent shows you the exact text, the target and the time and waits for your yes.
- Before anything that cannot be undone (deleting a post, comment, media file, brand, automation, webhook, queue or key, unpublishing a post, disconnecting an account, revoking an invite, removing an account permission, which deletes the data it covered) the agent names what disappears and waits for your yes.
- In Claude Code the plugin also enforces this with a hook: `hooks/confirm.mjs` makes Claude Code ask you before each of those tool calls, naming the action and its target. It needs Node.js. Without Node the hook cannot run, and Claude Code's normal permission prompt for MCP tools still applies.
- The agent never invents accounts, posts, comments, reviews or numbers. It only reaches accounts you connected.

## Already added the SocialAPI connector by hand?

If you added `https://api.social-api.ai/mcp` to your host yourself before installing this plugin, you now have two copies of the same server and every tool shows up twice. Remove your hand-added connector (for example `claude mcp remove socialapi` in Claude Code, or delete it from your host's connector settings) and keep the plugin's, which signs in with the same SocialAPI account. The skills and the confirm hook work with either copy, whatever prefix your host gives the tools.

## Develop

```sh
npm ci
npm test         # skill rules, eval files, links, JSON, manifests, tool names, then unit tests
npm run build    # dist/socialapi-claude-<version>.zip and dist/socialapi-chatgpt-app-<version>.zip
```

See [RELEASING.md](RELEASING.md) to cut a release and [CHANGELOG.md](CHANGELOG.md) for what changed. Privacy policy: https://social-api.ai/privacy. Support: https://social-api.ai/contact.

## License

[MIT](LICENSE) © SocialAPI
