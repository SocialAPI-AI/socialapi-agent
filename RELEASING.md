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

## The MCP Registry entry

`server.json` is the server's entry in the [MCP Registry](https://registry.modelcontextprotocol.io). Other directories copy it. It has its own version, apart from the package version in the steps above.

### Make the key

The Registry lets us publish under `ai.social-api` when we log in with a key whose public part is in the DNS of `social-api.ai`. Make a key the first time, and again if it is lost or leaked:

1. Sign in to the GitHub CLI (`gh auth login`) with an account that can change this repository's secrets.
2. Run `npm run registry-key`. It saves the private part as the GitHub Actions secret `MCP_REGISTRY_PRIVATE_KEY` and prints the DNS record that holds the public part. If the secret already exists, the command asks before replacing it.
3. Add the record to `social-api.ai` as a TXT record on the domain itself, and keep the TXT records already there. In a form that asks for the value alone, enter the text between the quotes. The Registry accepts a key that matches any of the records, and it can take a few minutes to see a new one.
4. If the new key replaces a lost or leaked one, delete the DNS record of the old key. The old key can log in until its record is gone.

### Raise the version

Raise `version` in `server.json` each time you change the file, for example from 2.0.0 to 2.0.1. The Registry takes each version once, and a published version cannot be changed. A package release that leaves `server.json` alone needs no new entry.

### Publish

Merge the change into `main`, then start the **Publish registry entry** workflow from the repository's **Actions** tab, or run:

```sh
gh workflow run publish-registry.yml --ref main
```

The workflow validates `server.json`, logs in and publishes. When it is done, the [latest entry](https://registry.modelcontextprotocol.io/v0/servers?search=ai.social-api/socialapi&version=latest) shows the new version.

## Repository topics

Set these topics on the repository so people find it: `agent-skills`, `claude-code-plugin`, `codex-plugin`, `chatgpt-app`, `gemini-cli-extension`, `dsh-plugin`, `mcp`, `mcp-server`, `social-media`, `social-media-automation`, `social-media-scheduler`, `instagram`, `tiktok`, `linkedin`. The [Gemini CLI extension gallery](https://geminicli.com/extensions/) finds new extensions by `gemini-cli-extension`.
