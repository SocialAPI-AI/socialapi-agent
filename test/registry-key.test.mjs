// Runs the real command with a fake `gh` first on the PATH. The fake logs what it was given.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const command = fileURLToPath(new URL('../scripts/registry-key.mjs', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'registry-key-'));
const log = join(dir, 'gh.log');
after(() => rmSync(dir, { recursive: true, force: true }));

const FAKE = `#!/usr/bin/env node
const { appendFileSync, readFileSync } = require('node:fs');
const verb = process.argv.includes('set') ? 'set' : 'list';
const stdin = verb === 'set' ? readFileSync(0, 'utf8') : '';
appendFileSync(process.env.FAKE_GH_LOG, JSON.stringify({ verb, args: process.argv, env: process.env, stdin }) + '\\n');
if (process.env.FAKE_GH_FAILS === verb) { console.error('HTTP 403'); process.exit(1); }
if (verb === 'list') console.log(process.env.FAKE_GH_SECRETS);
`;
if (process.platform === 'win32') {
  // Windows only starts an .exe by its bare name: gh.exe is Node, which runs the file "secret" from "gh secret ...".
  copyFileSync(process.execPath, join(dir, 'gh.exe'));
  writeFileSync(join(dir, 'secret'), FAKE);
} else {
  writeFileSync(join(dir, 'gh'), FAKE, { mode: 0o755 });
}

function run({ secrets = [], answer = '', fails = '' } = {}) {
  rmSync(log, { force: true });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH'));
  const r = spawnSync(process.execPath, [command], {
    cwd: dir,
    input: answer,
    encoding: 'utf8',
    env: {
      ...env,
      PATH: `${dir}${delimiter}${process.env.PATH}`,
      FAKE_GH_LOG: log,
      FAKE_GH_FAILS: fails,
      FAKE_GH_SECRETS: JSON.stringify(secrets.map((name) => ({ name }))),
    },
  });
  const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  return { ...r, set: calls.filter((c) => c.verb === 'set'), calls };
}

const RECORD = /^social-api\.ai\. IN TXT "v=MCPv1; k=ed25519; p=([A-Za-z0-9+/]{43}=)"\n$/;

test('the seed goes to gh on standard input only, and the printed record matches it', () => {
  const files = readdirSync(dir).sort();
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.set.length, 1);
  const [{ stdin: seed, args, env }] = r.set;
  assert.match(seed, /^[0-9a-f]{64}$/);
  assert.ok(args.includes('MCP_REGISTRY_PRIVATE_KEY'));

  const [, publicKey] = RECORD.exec(r.stdout) ?? assert.fail(`not one TXT record: ${r.stdout}`);
  // The fixed DER headers of a raw ed25519 seed (RFC 8410, PKCS #8) and public key (SPKI).
  const priv = createPrivateKey({ key: Buffer.from(`302e020100300506032b657004220420${seed}`, 'hex'), format: 'der', type: 'pkcs8' });
  const pub = createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(publicKey, 'base64')]), format: 'der', type: 'spki' });
  assert.ok(verify(null, Buffer.from('message'), pub, sign(null, Buffer.from('message'), priv)));

  for (const form of [seed, Buffer.from(seed, 'hex').toString('base64'), Buffer.from(seed, 'hex').toString('base64url')]) {
    for (const [where, text] of Object.entries({ stdout: r.stdout, stderr: r.stderr, args: args.join(' '), env: JSON.stringify(env) })) {
      assert.ok(!text.toLowerCase().includes(form.toLowerCase()), `the seed shows in ${where}`);
    }
  }
  assert.deepEqual(readdirSync(dir).sort(), [...files, 'gh.log'].sort());
});

test('every run makes a new key', () => {
  assert.notEqual(run().set[0].stdin, run().set[0].stdin);
});

test('an existing secret is kept on no, on a bare Enter and when nobody can answer', () => {
  for (const answer of ['n\n', '\n', '']) {
    const r = run({ secrets: ['OTHER', 'MCP_REGISTRY_PRIVATE_KEY'], answer });
    assert.match(r.stderr, /MCP_REGISTRY_PRIVATE_KEY already exists/);
    assert.equal(r.set.length, 0);
    assert.equal(r.stdout, '');
    assert.equal(r.status, 0, r.stderr);
  }
});

test('an existing secret is replaced on yes', () => {
  const r = run({ secrets: ['MCP_REGISTRY_PRIVATE_KEY'], answer: 'y\n' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.set.length, 1);
  assert.match(r.stdout, RECORD);
});

test('other secrets do not raise the question', () => {
  const r = run({ secrets: ['MCP_REGISTRY_PRIVATE_KEY_OLD'] });
  assert.equal(r.set.length, 1);
  assert.doesNotMatch(r.stderr, /already exists/);
});

test('when gh fails, the command fails and prints no record', () => {
  for (const fails of ['list', 'set']) {
    const r = run({ fails });
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /HTTP 403/);
    assert.equal(r.set.length, fails === 'set' ? 1 : 0);
  }
});
