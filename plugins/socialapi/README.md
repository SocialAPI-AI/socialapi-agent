# SocialAPI for Claude

Schedule and publish posts, answer comments, DMs, reviews and mentions, set up comment automations, and report on results across Instagram, Facebook, Threads, TikTok, YouTube, X, LinkedIn, Google Business Profile, Pinterest, WhatsApp, Telegram, Zalo, Bluesky and App Store reviews.

The plugin connects Claude to one MCP server, `https://api.social-api.ai/mcp`, and adds ten skills that tell Claude how to do the work well: what to read first, how to write for each platform, and when to stop and ask you.

## Skills

| Skill | What it does |
| --- | --- |
| `socialapi` | The core skill: accounts, tools, platform support, the writing guide, the CLI guide and the confirm-first rules the other skills follow. |
| `inbox-triage` | Sorts new comments and DMs by what needs a reply and drafts the replies. |
| `review-replies` | Reads Google Business Profile and App Store reviews and drafts on-brand responses. |
| `comment-automations` | Sets up automations that reply to, hide, delete or like comments, or answer DMs, on every platform that has them, and cleans up comments already on a post after your yes. |
| `post-scheduling` | Drafts, validates and schedules posts for each platform. |
| `repurpose-content` | Turns one piece of content into posts sized for each network. |
| `brand-voice` | Learns your brand's voice from your own posts and replies and saves it as a profile. |
| `failed-post-troubleshooting` | Finds why a post failed and fixes or retries it. |
| `performance-report` | Reports on account and post performance over a period. |
| `socialapi-integration` | Helps developers call the SocialAPI REST API, SDKs and webhooks from their own code. |

## Install

In Claude Code: `/plugin install socialapi --marketplace SocialAPI-AI/socialapi-agent`.

## Sign in

The first time Claude calls a SocialAPI tool, a browser window opens to sign in to SocialAPI with OAuth. No key is stored in this plugin.

## Safety model

- The agent reads, drafts and validates freely. Drafts reach nobody.
- Before anything that reaches people or goes public (a reply, a DM, a published, scheduled or queued post, an edit to a post, a retry, an automation, applying an automation to comments already on a post) the agent shows you the exact text, the target and the time and waits for your yes.
- Before anything that cannot be undone (deleting a post, comment, media file, brand, automation, webhook, queue or key, unpublishing a post, disconnecting an account, revoking an invite, removing an account permission, which deletes the data it covered) the agent names what disappears and waits for your yes.
- In Claude Code, the normal permission prompt for MCP tools also applies to each of those tool calls.
- The agent never invents accounts, posts, comments, reviews or numbers. It only reaches accounts you connected.

## Support

- Privacy policy: https://social-api.ai/privacy
- Terms: https://social-api.ai/terms
- Contact: https://social-api.ai/contact
