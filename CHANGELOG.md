# Changelog

All notable changes to the SocialAPI agent package. Versions match every manifest.

## [Unreleased]

- comment-automations covers Automations on every platform that has them: Instagram, Facebook, Threads, TikTok, X, YouTube, LinkedIn Pages, Bluesky, WhatsApp, Telegram and Zalo. The agent reads what the account can do before it proposes an Automation.
- New Filters (content, comment level, author, and negate on any Filter) and new Actions (delete, like, mark read, archive) in the skill and the tools reference.
- Before an Automation that hides or deletes, the agent previews the draft on recent comments and shows what it would match.
- Scans act on comments already on a post: the agent previews, shows you the counts, waits for your yes, applies with that count, and can stop or undo the hides. Deleting cannot be undone.
- The skill explains the new skip reasons, that hides and deletes wait their turn, and what happens on a post with very many comments.
- In Claude Code, the hook also asks before a Scan is applied.

## [1.1.0] - 2026-12-10

- Ten skills: socialapi, inbox-triage, review-replies, comment-automations, post-scheduling, repurpose-content, brand-voice, failed-post-troubleshooting, performance-report and socialapi-integration.
- A per-platform writing guide and a brand voice profile that replies and posts follow.
- The writing guide has a "Sound like a person" section with before and after examples. The skills that write posts, replies and Automation texts follow it.
- Every skill asks for your yes before it sends a message, publishes, schedules or deletes something.
- One package for Claude Code, claude.ai, Codex, ChatGPT, Cursor, Grok Build, Copilot, VS Code, Gemini CLI, Antigravity, OpenClaw, DeepSeek Harness and any host that installs skills.
- In Claude Code, a hook also asks before any of those tools runs.
- Works through the socialapi CLI when no MCP connection is available.
- Examples: post bodies for each platform, checked against the API, CLI scripts and prompts to try.

## [1.0.7]

- Renamed to Post Schedule DMs by SocialAPI. Added App Store and LinkedIn Page search keywords. No change to tools.
