# Changelog

All notable changes to the SocialAPI agent package. Versions match every manifest.

## [1.1.0] - 2027-01-02

- Ten skills: socialapi, inbox-triage, review-replies, comment-automations, post-scheduling, repurpose-content, brand-voice, failed-post-troubleshooting, performance-report and socialapi-integration.
- A per-platform writing guide and a brand voice profile that replies and posts follow.
- The writing guide has a "Sound like a person" section with before and after examples. The skills that write posts, replies and Automation texts follow it.
- The performance report gives followers and follower growth per account from the new follower analytics tool, with the platform's own gained and lost figures and the reason when an account has no figure. On X, follower history is an account switch: X bills each daily reading to your own X app, so the agent turns it on only after you agree.
- Every skill asks for your yes before it sends a message, publishes, schedules or deletes something, and before it creates or changes ads.
- One package for Claude Code, claude.ai, Codex, ChatGPT, Cursor, Grok Build, Copilot, VS Code, Gemini CLI, Antigravity, OpenClaw, DeepSeek Harness and any host that installs skills.
- In Claude Code, the normal permission prompt for MCP tools also applies to each of those tool calls.
- Works through the socialapi CLI when no MCP connection is available.
- Examples: post bodies for each platform, checked against the API, CLI scripts and prompts to try.

## [1.0.7]

- Renamed to Post Schedule DMs by SocialAPI. Added App Store and LinkedIn Page search keywords. No change to tools.
