#!/usr/bin/env node
// Makes the ed25519 key that signs in to the MCP Registry as social-api.ai. The private part goes to the
// GitHub Actions secret through gh's standard input and nowhere else; the DNS record to add is printed.
// Usage: npm run registry-key   (needs the GitHub CLI, signed in with access to the repository's secrets)
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { createInterface } from 'node:readline';

const SECRET = 'MCP_REGISTRY_PRIVATE_KEY';
const REPO = ['--repo', 'SocialAPI-AI/socialapi-agent'];

function gh(args, input = '') {
  const r = spawnSync('gh', args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] });
  if (r.error || r.status !== 0) {
    console.error(`gh ${args.slice(0, 2).join(' ')} failed${r.error ? `: ${r.error.message}` : ''}. No DNS record to add.`);
    process.exit(1);
  }
  return r.stdout;
}

// End of input counts as no.
async function confirm(question) {
  process.stderr.write(question);
  const lines = createInterface({ input: process.stdin });
  const { value = '' } = await lines[Symbol.asyncIterator]().next();
  lines.close();
  return /^y(es)?$/i.test(value.trim());
}

const secrets = JSON.parse(gh(['secret', 'list', ...REPO, '--json', 'name']));
if (secrets.some((s) => s.name === SECRET)
  && !(await confirm(`The secret ${SECRET} already exists. Replace it with a new key? [y/N] `))) {
  console.error('Nothing changed.');
  process.exit();
}

const { d: seed, x: publicKey } = generateKeyPairSync('ed25519').privateKey.export({ format: 'jwk' });
gh(['secret', 'set', SECRET, ...REPO], Buffer.from(seed, 'base64url').toString('hex'));
console.log(`social-api.ai. IN TXT "v=MCPv1; k=ed25519; p=${Buffer.from(publicKey, 'base64url').toString('base64')}"`);
