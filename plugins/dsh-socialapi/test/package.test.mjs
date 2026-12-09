import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const repoSkill = fileURLToPath(new URL('../../../skills/socialapi', import.meta.url))

function filesUnder(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)).split(sep).join('/'))
    .sort()
}

test('the packed plugin contains the socialapi skill copied from skills/socialapi', () => {
  // --dry-run still runs prepack, which copies the skill into the package folder.
  const [pack] = JSON.parse(execSync('npm pack --dry-run --json', { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
  const packed = pack.files.map((f) => f.path)
  const skillFiles = filesUnder(repoSkill)
  assert.ok(skillFiles.includes('SKILL.md'))
  for (const file of skillFiles) {
    assert.ok(packed.includes(`skills/socialapi/${file}`), `skills/socialapi/${file} is not in the package`)
    assert.equal(readFileSync(join(root, 'skills/socialapi', file), 'utf8'), readFileSync(join(repoSkill, file), 'utf8'))
  }
  for (const file of ['index.js', 'plugin.js', 'cordis.patch.yml', 'package.json', 'README.md', 'LICENSE']) {
    assert.ok(packed.includes(file), `${file} is not in the package`)
  }
})

test('the manifest is a private 1.1.0 bundle of SocialAPI under MIT', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.private, true)
  assert.equal(pkg.version, '1.1.0')
  assert.equal(pkg.author, 'SocialAPI')
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.homepage, 'https://social-api.ai')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.match(readFileSync(join(root, 'cordis.patch.yml'), 'utf8'), new RegExp(`name: ${pkg.name}\\s*$`, 'm'))
})

test('no API key is written in the plugin files', () => {
  for (const file of ['index.js', 'plugin.js', 'cordis.patch.yml', 'package.json', 'README.md']) {
    const text = readFileSync(join(root, file), 'utf8')
    assert.doesNotMatch(text, /sapi_key_\w/, `${file} holds what looks like a SocialAPI key`)
    // The only Authorization value allowed is a ${credential:...} reference.
    for (const [, value] of text.matchAll(/Authorization:?\s*[`'"]?Bearer\s+(\S+)/g)) assert.match(value, /^\\?\$\{credential:/, `${file}: Bearer ${value}`)
  }
})
