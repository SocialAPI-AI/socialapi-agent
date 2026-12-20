#!/usr/bin/env node
// Builds the two release zips into dist/:
//   socialapi-claude-<version>.zip       the Claude Code plugin (plugins/socialapi), for upload to claude.ai and Claude Desktop
//   socialapi-chatgpt-app-<version>.zip  the ChatGPT app, laid out like the 1.0.7 upload
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeZip } from './zip.mjs';

export const CHATGPT_APP_NAME = 'app-69bdb48834e88191bd584cf922fee98f';
const MCP_URL = 'https://api.social-api.ai/mcp';

function files(root, rel) {
  const p = join(root, rel);
  if (!existsSync(p)) return [];
  if (!statSync(p).isDirectory()) return [rel];
  return readdirSync(p).sort().flatMap((n) => files(root, `${rel}/${n}`));
}

const json = (root, rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));

// The latest CHANGELOG entry as one line: its bullets joined into sentences.
export function latestReleaseNotes(changelog) {
  const m = /^## .*\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(changelog);
  if (!m) throw new Error('CHANGELOG.md has no "## " entry');
  return m[1].split(/\r?\n/).map((l) => l.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean).join(' ');
}

// C5: evals/<skill>.json cases become the app review's positive and negative test cases.
export function testCases(root) {
  const dir = join(root, 'evals');
  const positive = [];
  const negative = [];
  for (const f of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')).sort() : []) {
    for (const c of json(root, `evals/${f}`).cases) {
      // A true case with no expected tools (a refusal) is left out: a positive review case
      // exists to show the app calling its tools, and tools_triggered "" would tell the reviewer nothing.
      if (c.should_trigger && c.expected_tools.length) {
        positive.push({
          description: c.description,
          prompt: c.prompt,
          tools_triggered: c.expected_tools.map((t) => `social_api_${t}`).join(', '),
          expected_behavior: c.expected_behavior,
        });
      } else if (!c.should_trigger) {
        negative.push({ description: c.description, prompt: c.prompt });
      }
    }
  }
  return { positive, negative };
}

function chatgptManifest(root) {
  const p = json(root, 'plugin.json');
  const openai = p.extensions['com.openai'];
  // Key order and shape of .codex-plugin/plugin.json in the 1.0.7 zip.
  return {
    author: { name: p.author.name },
    description: p.description,
    keywords: p.keywords,
    interface: openai.interface,
    mcpServers: './.mcp.json',
    name: CHATGPT_APP_NAME,
    skills: './skills',
    version: p.version,
    extensions: {
      'com.openai': {
        review: { demo_recording_url: openai.review.demo_recording_url, test_cases: testCases(root) },
        publication: { release_notes: latestReleaseNotes(readFileSync(join(root, 'CHANGELOG.md'), 'utf8')) },
      },
    },
  };
}

const entry = (name, data) => ({ name, data: Buffer.isBuffer(data) ? data : Buffer.from(data) });
const fileEntries = (root, rels) => rels.flatMap((r) => files(root, r)).map((f) => entry(f, readFileSync(join(root, f))));
const pretty = (o) => JSON.stringify(o, null, 2) + '\n';

export function build(root = process.cwd(), outDir = join(root, 'dist')) {
  const version = json(root, 'package.json').version;
  mkdirSync(outDir, { recursive: true });

  const chatgpt = join(outDir, `socialapi-chatgpt-app-${version}.zip`);
  writeFileSync(chatgpt, writeZip([
    entry('.mcp.json', pretty({ mcpServers: { socialapi: { url: MCP_URL } } })),
    entry('.codex-plugin/plugin.json', pretty(chatgptManifest(root))),
    ...fileEntries(root, ['assets', 'skills']),
  ]));

  const claude = join(outDir, `socialapi-claude-${version}.zip`);
  // The Claude plugin lives in plugins/socialapi, apart from the root's scripts and other hosts' files.
  // skills/ at the root is a symlink to plugins/socialapi/skills, read here so tests can use a plain folder.
  writeFileSync(claude, writeZip([
    ...fileEntries(join(root, 'plugins/socialapi'), ['.claude-plugin', '.mcp.json', 'LICENSE', 'README.md']),
    ...fileEntries(root, ['skills']),
  ]));

  return { claude, chatgpt };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = build(resolve('.'));
  console.log(`wrote ${out.claude}\nwrote ${out.chatgpt}`);
}
