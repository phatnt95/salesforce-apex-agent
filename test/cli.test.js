'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const {
  PLUGIN_NAME,
  installPlugin,
  uninstallPlugin,
  inspectPluginDir
} = require('../bin/cli');

const CLI_PATH = path.resolve(__dirname, '..', 'bin', 'cli.js');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('installPlugin copies full Antigravity plugin structure', () => {
  const tempRoot = makeTempDir('sfdc-plugin-copy-');
  try {
    const installedDir = installPlugin({ dir: tempRoot });
    assert.equal(installedDir, path.join(tempRoot, PLUGIN_NAME));

    assert.ok(fs.existsSync(path.join(installedDir, 'plugin.json')));
    assert.ok(fs.existsSync(path.join(installedDir, 'rules', 'AGENTS.md')));
    assert.ok(fs.existsSync(path.join(installedDir, 'rules', 'apex-architecture.md')));
    assert.ok(fs.existsSync(path.join(installedDir, 'agents', 'sfdc-architect.md')));
    assert.ok(fs.existsSync(path.join(installedDir, 'agents', 'sfdc-dev.md')));
    assert.ok(fs.existsSync(path.join(installedDir, 'skills', 'apex-core', 'SKILL.md')));
    assert.ok(fs.existsSync(path.join(installedDir, 'references', 'enterprise-patterns-reference.md')));

    const info = inspectPluginDir(installedDir);
    assert.equal(info.installed, true);
    assert.equal(info.name, PLUGIN_NAME);
    assert.equal(info.skills, 11);
    assert.equal(info.agents, 2);
    assert.equal(info.rules, 9);
    assert.equal(info.references, 2);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('installPlugin supports --symlink mode and uninstallPlugin removes it', () => {
  const tempRoot = makeTempDir('sfdc-plugin-link-');
  try {
    const installedDir = installPlugin({ dir: tempRoot, symlink: true });
    const manifestStat = fs.lstatSync(path.join(installedDir, 'plugin.json'));
    assert.equal(manifestStat.isSymbolicLink(), true);

    const { removed } = uninstallPlugin({ dir: tempRoot });
    assert.equal(removed, true);
    assert.equal(fs.existsSync(installedDir), false);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('CLI install, status, and uninstall work end-to-end', () => {
  const tempRoot = makeTempDir('sfdc-plugin-cli-');
  try {
    const installOut = execFileSync('node', [CLI_PATH, 'install', '--dir', tempRoot], {
      encoding: 'utf8'
    });
    assert.match(installOut, /Installed salesforce-apex-agent/);
    assert.match(installOut, /11 skills, 2 agents, 9 rules, 2 references/);

    const statusOut = execFileSync('node', [CLI_PATH, 'status', '--dir', tempRoot], {
      encoding: 'utf8'
    });
    assert.match(statusOut, /\[custom\] installed/);

    const uninstallOut = execFileSync('node', [CLI_PATH, 'uninstall', '--dir', tempRoot], {
      encoding: 'utf8'
    });
    assert.match(uninstallOut, /Uninstalled salesforce-apex-agent/);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('postinstall installs AGENTS.md and .agents/ at INIT_CWD root when not in CI', () => {
  const fakeProject = makeTempDir('sfdc-plugin-initcwd-');
  try {
    const env = {
      ...process.env,
      INIT_CWD: fakeProject,
      npm_config_global: 'false',
      CI: '',
      SKIP_PLUGIN_INSTALL: ''
    };
    execFileSync('node', [CLI_PATH, 'postinstall'], { env, encoding: 'utf8' });

    assert.ok(fs.existsSync(path.join(fakeProject, 'AGENTS.md')));
    assert.ok(fs.existsSync(path.join(fakeProject, '.agents', 'agents', 'sfdc-architect.md')));
    assert.ok(fs.existsSync(path.join(fakeProject, '.agents', 'skills', 'apex-core', 'SKILL.md')));
    assert.ok(fs.existsSync(path.join(fakeProject, '.agents', 'rules', 'apex-architecture.md')));
    assert.ok(fs.existsSync(path.join(fakeProject, '.agents', 'references', 'enterprise-patterns-reference.md')));

    const uninstallOut = execFileSync('node', [CLI_PATH, 'uninstall', '--workspace'], {
      cwd: fakeProject,
      encoding: 'utf8'
    });
    assert.match(uninstallOut, /Uninstalled salesforce-apex-agent/);
    assert.equal(fs.existsSync(path.join(fakeProject, 'AGENTS.md')), false);
    assert.equal(fs.existsSync(path.join(fakeProject, '.agents')), false);
  } finally {
    fs.rmSync(fakeProject, { recursive: true, force: true });
  }
});
