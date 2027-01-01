#!/usr/bin/env node
// Checks the package before release: skill rules, eval files, links, JSON, manifests and tool names.
// Usage: node scripts/check.mjs [package folder]. Prints each problem and exits 1 when there is one.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONFIRM_FIRST } from '../hooks/confirm.mjs';

export const VERSION_MANIFESTS = [
  'package.json', 'plugin.json', 'plugins/socialapi/.claude-plugin/plugin.json', '.cursor-plugin/plugin.json',
  '.antigravity-plugin/plugin.json', 'gemini-extension.json',
];
export const PLUGIN_MANIFESTS = VERSION_MANIFESTS.slice(1);
export const MARKETPLACES = ['.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json'];
export const MCP_FILES = ['mcp.json', 'plugins/socialapi/.mcp.json', 'mcp_config.json', 'gemini-extension.json'];
export const MCP_URL = 'https://api.social-api.ai/mcp';
import { VERB } from './snapshot-tools.mjs';
const TOOL_VERBS = new RegExp(`^${VERB}`);
const SKIPPED_DIRS = new Set(['.git', 'node_modules', 'dist']);

const posix = (p) => p.split(sep).join('/');

function walk(dir, root = dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIPPED_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, root, out);
    else out.push(posix(relative(root, p)));
  }
  return out;
}

// Enough YAML for skill frontmatter: key: value, quoted values and folded (>, |) blocks.
export function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return null;
  const data = {};
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (kv) {
      key = kv[1];
      const v = kv[2].trim();
      data[key] = /^[>|][-+]?$/.test(v) ? '' : v.replace(/^(['"])([\s\S]*)\1$/, '$2');
    } else if (key && /^\s+\S/.test(line)) {
      data[key] = (data[key] ? data[key] + ' ' : '') + line.trim();
    }
  }
  return { data, body: text.slice(m[0].length) };
}

const stripFences = (md) => md.replace(/^(```|~~~)[\s\S]*?^\1/gm, '');

function checkSkills(root, errors, tools) {
  const skillsDir = join(root, 'skills');
  const names = existsSync(skillsDir) ? readdirSync(skillsDir).filter((n) => statSync(join(skillsDir, n)).isDirectory()) : [];
  for (const name of names) {
    const rel = `skills/${name}/SKILL.md`;
    if (!existsSync(join(root, rel))) { errors.push(`${rel}: missing`); continue; }
    const fm = frontmatter(readFileSync(join(root, rel), 'utf8'));
    if (!fm) { errors.push(`${rel}: no frontmatter`); continue; }
    const { data, body } = fm;
    if (data.name !== name) errors.push(`${rel}: name "${data.name}" must equal the folder name "${name}"`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.name || '') || data.name.length > 64) errors.push(`${rel}: name must be a-z, 0-9 and single hyphens, at most 64 characters`);
    if (!data.description) errors.push(`${rel}: description missing`);
    else {
      if (data.description.length > 1024) errors.push(`${rel}: description is ${data.description.length} characters, at most 1024`);
      if (!/Use when/.test(data.description)) errors.push(`${rel}: description must say "Use when ..."`);
    }
    if (data.license !== 'MIT') errors.push(`${rel}: license must be MIT`);
    const lines = body.split(/\r?\n/).length;
    if (lines > 500) errors.push(`${rel}: body has ${lines} lines, at most 500 lines`);
    for (const f of walk(join(skillsDir, name))) {
      if (f !== 'SKILL.md' && !/^references\/[^/]+\.md$/.test(f)) errors.push(`skills/${name}/${f}: only SKILL.md and references/*.md (one level deep) belong in a skill`);
    }
    checkEvals(root, name, errors, tools);
  }
  if (existsSync(join(root, 'evals'))) {
    for (const f of readdirSync(join(root, 'evals'))) {
      if (f.endsWith('.json') && !names.includes(f.slice(0, -5))) errors.push(`evals/${f}: no skill named ${f.slice(0, -5)}`);
    }
  }
  return names;
}

function checkEvals(root, name, errors, tools) {
  const rel = `evals/${name}.json`;
  if (!existsSync(join(root, rel))) { errors.push(`${rel}: missing (every skill needs an eval file)`); return; }
  let e;
  try { e = JSON.parse(readFileSync(join(root, rel), 'utf8')); } catch { return; } // reported by the JSON check
  if (e.skill !== name) errors.push(`${rel}: skill must be "${name}"`);
  if (!Array.isArray(e.cases)) { errors.push(`${rel}: cases must be an array`); return; }
  const ids = new Set();
  e.cases.forEach((c, i) => {
    const at = `${rel} case ${c?.id ?? i}`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c?.id ?? '')) errors.push(`${at}: id must be kebab-case`);
    else if (ids.has(c.id)) errors.push(`${at}: duplicate id`);
    ids.add(c?.id);
    for (const k of ['description', 'prompt']) if (typeof c?.[k] !== 'string' || !c[k].trim()) errors.push(`${at}: ${k} must be a non-empty string`);
    if (typeof c?.should_trigger !== 'boolean') errors.push(`${at}: should_trigger must be true or false`);
    for (const k of ['expected_tools', 'must_not_call']) {
      if (c?.[k] === undefined) continue;
      if (!Array.isArray(c[k]) || c[k].some((t) => typeof t !== 'string')) { errors.push(`${at}: ${k} must be an array of tool names`); continue; }
      for (const t of c[k]) if (tools && !tools.has(`social_api_${t}`)) errors.push(`${at}: ${k} names unknown tool "${t}"`);
    }
    if (c?.should_trigger === true) {
      // expected_tools may be empty: a refusal case triggers the skill and then calls no tool.
      if (!Array.isArray(c.expected_tools)) errors.push(`${at}: expected_tools must be an array (empty when a correct answer calls no tool)`);
      if (typeof c.expected_behavior !== 'string' || !c.expected_behavior.trim()) errors.push(`${at}: expected_behavior must be a non-empty string`);
    }
  });
  const yes = e.cases.filter((c) => c?.should_trigger === true).length;
  const no = e.cases.filter((c) => c?.should_trigger === false).length;
  if (yes < 4) errors.push(`${rel}: needs at least 4 cases with should_trigger true, has ${yes}`);
  if (no < 2) errors.push(`${rel}: needs at least 2 cases with should_trigger false, has ${no}`);
}

function checkLinks(root, files, errors) {
  for (const rel of files.filter((f) => f.endsWith('.md'))) {
    const text = stripFences(readFileSync(join(root, rel), 'utf8'));
    for (const [, href] of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#')) continue;
      const path = decodeURI(href.split('#')[0]);
      const target = path.startsWith('/') ? join(root, path) : resolve(root, dirname(rel), path);
      if (!existsSync(target)) { errors.push(`${rel}: broken link ${href}`); continue; }
      const skill = /^skills\/([^/]+)\//.exec(rel);
      if (skill && relative(join(root, 'skills', skill[1]), target).startsWith('..')) {
        errors.push(`${rel}: link ${href} leaves the skill; cite other skills by name`);
      }
    }
  }
}

function readJsonFiles(root, files, errors) {
  const json = {};
  for (const rel of files.filter((f) => f.endsWith('.json'))) {
    try { json[rel] = JSON.parse(readFileSync(join(root, rel), 'utf8')); } catch (err) { errors.push(`${rel}: does not parse (${err.message})`); }
  }
  return json;
}

const SECRET_KEY = /^(headers|authorization|api[-_]?key|x-api-key|token|access_token|secret|client_secret|password|env)$/i;
const SECRET_VALUE = /\bbearer\s|\bsk_(live|test)_|\bsapi_(key|sk)_/i;

function findCredentials(value, path = '') {
  if (Array.isArray(value)) return value.flatMap((v, i) => findCredentials(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => (SECRET_KEY.test(k) ? [`${path}.${k}`] : findCredentials(v, `${path}.${k}`)));
  }
  return typeof value === 'string' && SECRET_VALUE.test(value) ? [path] : [];
}

function checkManifests(json, errors) {
  const version = json['package.json']?.version;
  for (const rel of VERSION_MANIFESTS) {
    if (!json[rel]) { errors.push(`${rel}: missing`); continue; }
    if (json[rel].version !== version) errors.push(`${rel}: version ${json[rel].version} differs from package.json version ${version}`);
  }
  for (const rel of PLUGIN_MANIFESTS) if (json[rel] && json[rel].name !== 'socialapi') errors.push(`${rel}: name must be socialapi`);
  for (const rel of MARKETPLACES) {
    const m = json[rel];
    if (!m) { errors.push(`${rel}: missing`); continue; }
    if (m.name !== 'socialapi' || m.plugins?.[0]?.name !== 'socialapi') errors.push(`${rel}: marketplace and plugin name must be socialapi`);
    for (const p of m.plugins || []) if (p.version !== undefined && p.version !== version) errors.push(`${rel}: plugin version ${p.version} differs from ${version}`);
    if (m.metadata?.version !== undefined && m.metadata.version !== version) errors.push(`${rel}: metadata version ${m.metadata.version} differs from ${version}`);
  }
  for (const rel of MCP_FILES) {
    const servers = json[rel]?.mcpServers;
    if (!servers) { errors.push(`${rel}: no mcpServers`); continue; }
    if (Object.keys(servers).join() !== 'socialapi') errors.push(`${rel}: must declare exactly one MCP server, socialapi`);
    const url = servers.socialapi?.url ?? servers.socialapi?.httpUrl;
    if (url !== MCP_URL) errors.push(`${rel}: MCP url must be ${MCP_URL}`);
  }
  for (const rel of [...new Set([...PLUGIN_MANIFESTS, ...MARKETPLACES, ...MCP_FILES])]) {
    for (const where of json[rel] ? findCredentials(json[rel]) : []) errors.push(`${rel}: ${where} looks like a credential or headers; manifests carry none (OAuth signs in)`);
  }
}

// server.json is the MCP Registry entry. Its version is its own: the Registry takes each version once.
function checkRegistryEntry(server, errors) {
  if (!server) { errors.push('server.json: missing'); return; }
  const { name, remotes, packages, description, version } = server;
  if (name !== 'ai.social-api/socialapi') errors.push('server.json: name must be ai.social-api/socialapi');
  if (remotes?.length !== 1 || remotes[0].type !== 'streamable-http' || remotes[0].url !== MCP_URL) errors.push(`server.json: remotes must hold one streamable-http address, ${MCP_URL}`);
  if (packages !== undefined) errors.push('server.json: packages must be left out, the server is remote only');
  if (!description || description.length > 100) errors.push(`server.json: description must have 1 to 100 characters, has ${description?.length ?? 0}`);
  if (!/^\d+\.\d+\.\d+$/.test(version)) errors.push(`server.json: version ${version} must be three numbers, such as 2.0.1`);
}

function checkToolNames(root, files, errors, tools, fields) {
  for (const rel of files.filter((f) => f.startsWith('skills/') && f.endsWith('.md'))) {
    const text = stripFences(readFileSync(join(root, rel), 'utf8'));
    for (const [, code] of text.matchAll(/`([^`\n]+)`/g)) {
      const token = code.trim().replace(/^social_api_/, '');
      if (!TOOL_VERBS.test(token)) continue;
      const name = /^[a-z0-9_]+/.exec(token)[0];
      if (!tools.has(`social_api_${name}`) && !fields.has(name)) errors.push(`${rel}: \`${code}\` is not a tool in tools.json`);
    }
  }
}

// Skills and evals are public text: no em dashes.
function checkPublicText(root, files, errors) {
  for (const rel of files.filter((f) => (f.startsWith('skills/') && f.endsWith('.md')) || (f.startsWith('evals/') && f.endsWith('.json')))) {
    readFileSync(join(root, rel), 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (line.includes('\u2014')) errors.push(`${rel}:${i + 1}: em dash; public text uses none`);
    });
  }
}

function checkConfirmFirst(root, errors) {
  const rel = 'skills/socialapi/SKILL.md';
  if (!existsSync(join(root, rel))) return;
  const text = readFileSync(join(root, rel), 'utf8');
  const m = /^#{2,}\s+Confirm first.*$([\s\S]*?)(?=^#{1,2}\s)/im.exec(text + '\n## end');
  if (!m) { errors.push(`${rel}: no "Confirm first" section (hooks/confirm.mjs must match it)`); return; }
  const listed = new Set([...m[1].matchAll(/`([a-z_]+)`/g)].map((x) => x[1]));
  const missing = Object.keys(CONFIRM_FIRST).filter((t) => !listed.has(t));
  if (missing.length) errors.push(`${rel}: Confirm first section lacks ${missing.join(', ')} which hooks/confirm.mjs confirms`);
}

export function check(root = process.cwd()) {
  const errors = [];
  const files = walk(root);
  const json = readJsonFiles(root, files, errors);
  const tools = json['tools.json']?.tools ? new Set(json['tools.json'].tools) : null;
  if (!tools) errors.push('tools.json: missing or has no tools; run npm run snapshot-tools');
  else for (const t of Object.keys(CONFIRM_FIRST)) if (!tools.has(`social_api_${t}`)) errors.push(`hooks/confirm.mjs: ${t} is not a tool in tools.json`);
  checkSkills(root, errors, tools);
  checkLinks(root, files, errors);
  checkManifests(json, errors);
  checkRegistryEntry(json['server.json'], errors);
  if (tools) checkToolNames(root, files, errors, tools, new Set(json['tools.json'].fields || []));
  checkConfirmFirst(root, errors);
  checkPublicText(root, files, errors);
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = check(resolve(process.argv[2] || '.'));
  for (const e of errors) console.error(`✗ ${e}`);
  console.log(errors.length ? `${errors.length} problem(s)` : 'check passed');
  process.exitCode = errors.length ? 1 : 0;
}
