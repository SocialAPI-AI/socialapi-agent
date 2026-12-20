# Releasing

1. **Refresh the tool list.** Fetch the API and snapshot its MCP tools:

   ```sh
   git -C ../api fetch origin
   npm run snapshot-tools -- ../api
   ```

   `npm test` then fails on any skill that names a tool the API no longer has. Fix the skills, and if a tool that reaches people or deletes something was added or renamed, update both `hooks/confirm.mjs` (the list `npm test` checks the skill against) and the socialapi skill's "Confirm first" section.

   The Claude plugin is `plugins/socialapi/`; submit that folder to the plugin directory, not the repository root. `skills/` at the root is a symlink to `plugins/socialapi/skills`.

2. **Bump every manifest** to the new version, all to the same value: `package.json`, `plugin.json`, `plugins/socialapi/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` (`metadata.version` and the plugin entry), `.cursor-plugin/plugin.json`, `.antigravity-plugin/plugin.json` and `gemini-extension.json`. `npm test` fails while any of them differs.

3. **Write the CHANGELOG entry** at the top of `CHANGELOG.md`. Its bullets become the ChatGPT app's release notes.

4. **Check and build:** `npm test`, `npm run build`, and `claude plugin validate --strict .` when the claude CLI is installed.

5. **Tag and push:** `git tag v1.2.3 && git push origin v1.2.3`. The release workflow builds both zips and attaches them to a GitHub release.

6. **Upload the ChatGPT zip.** Download `socialapi-chatgpt-app-<version>.zip` from the release and upload it as the new version of the ChatGPT app (app-69bdb48834e88191bd584cf922fee98f) in the OpenAI developer dashboard, then submit it for review. Nothing is submitted automatically.

## Once the repository is public

Add these repository topics so people find it: `agent-skills`, `claude-code-plugin`, `codex-plugin`, `chatgpt-app`, `gemini-cli-extension`, `dsh-plugin`, `mcp`, `mcp-server`, `social-media`, `social-media-automation`, `social-media-scheduler`, `instagram`, `tiktok`, `linkedin`.
