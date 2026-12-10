#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const PACKAGE_ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(PACKAGE_ROOT, 'plugin.json');
const PACKAGE_JSON_PATH = path.join(PACKAGE_ROOT, 'package.json');

const PLUGIN_NAME = 'salesforce-apex-agent';

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function getGlobalPluginsDir() {
  return path.join(os.homedir(), '.gemini', 'config', 'plugins');
}

function getWorkspacePluginsDir(cwd = process.cwd()) {
  return path.join(cwd, '.agents', 'plugins');
}

function resolveTargetDir(options) {
  if (options.dir) {
    return path.resolve(options.dir, PLUGIN_NAME);
  }
  if (options.workspace) {
    return path.resolve(options.cwd || process.cwd());
  }
  return path.join(getGlobalPluginsDir(), PLUGIN_NAME);
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function createLink(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const type = fs.statSync(src).isDirectory() ? 'dir' : 'file';
  fs.symlinkSync(src, dest, type);
}

function removePath(targetPath) {
  if (fs.existsSync(targetPath) || isSymlink(targetPath)) {
    fs.rmSync(targetPath, { recursive: true, force: true });
    return true;
  }
  return false;
}

function isSymlink(targetPath) {
  try {
    return fs.lstatSync(targetPath).isSymbolicLink();
  } catch {
    return false;
  }
}

const WORKSPACE_SUBDIRS = ['agents', 'skills', 'references', 'rules'];

/**
 * Install directly into a project workspace root:
 *   <root>/AGENTS.md
 *   <root>/.agents/{agents,skills,references,rules}
 */
function installWorkspace(rootDir, useSymlink) {
  const linkOrCopy = useSymlink ? createLink : copyRecursive;
  fs.mkdirSync(rootDir, { recursive: true });

  const rootAgentsSrc = path.join(PACKAGE_ROOT, 'AGENTS.md');
  const rootAgentsDest = path.join(rootDir, 'AGENTS.md');
  if (fs.existsSync(rootAgentsSrc)) {
    removePath(rootAgentsDest);
    linkOrCopy(rootAgentsSrc, rootAgentsDest);
  }

  const agentsDestRoot = path.join(rootDir, '.agents');
  fs.mkdirSync(agentsDestRoot, { recursive: true });

  for (const dirName of WORKSPACE_SUBDIRS) {
    const srcDir = path.join(PACKAGE_ROOT, '.agents', dirName);
    const destDir = path.join(agentsDestRoot, dirName);
    if (fs.existsSync(srcDir)) {
      removePath(destDir);
      linkOrCopy(srcDir, destDir);
    }
  }

  return rootDir;
}

/**
 * Assemble the Antigravity plugin bundle into `targetDir` (for global or --dir installs).
 * Maps repo layout (.agents/* + AGENTS.md + plugin.json) into standard plugin layout:
 *   plugin.json, README.md, LICENSE,
 *   rules/AGENTS.md, rules/*.md, agents/*.md, skills/*, references/*
 */
function installPlugin(options = {}) {
  const useSymlink = Boolean(options.symlink);

  if (options.workspace && !options.dir) {
    return installWorkspace(resolveTargetDir(options), useSymlink);
  }

  const targetDir = resolveTargetDir(options);
  removePath(targetDir);
  fs.mkdirSync(targetDir, { recursive: true });

  const linkOrCopy = useSymlink ? createLink : copyRecursive;

  // Root metadata files
  for (const fileName of ['plugin.json', 'README.md', 'LICENSE']) {
    const src = path.join(PACKAGE_ROOT, fileName);
    if (fs.existsSync(src)) {
      linkOrCopy(src, path.join(targetDir, fileName));
    }
  }

  // Rules: .agents/rules/* -> rules/* and AGENTS.md -> rules/AGENTS.md
  const rulesDest = path.join(targetDir, 'rules');
  fs.mkdirSync(rulesDest, { recursive: true });

  const agentsRulesSrc = path.join(PACKAGE_ROOT, '.agents', 'rules');
  if (fs.existsSync(agentsRulesSrc)) {
    for (const entry of fs.readdirSync(agentsRulesSrc)) {
      linkOrCopy(path.join(agentsRulesSrc, entry), path.join(rulesDest, entry));
    }
  }

  const rootAgentsMd = path.join(PACKAGE_ROOT, 'AGENTS.md');
  if (fs.existsSync(rootAgentsMd)) {
    linkOrCopy(rootAgentsMd, path.join(rulesDest, 'AGENTS.md'));
  }

  // Subdirectories: agents/, skills/, references/
  for (const dirName of ['agents', 'skills', 'references']) {
    const srcDir = path.join(PACKAGE_ROOT, '.agents', dirName);
    if (fs.existsSync(srcDir)) {
      linkOrCopy(srcDir, path.join(targetDir, dirName));
    }
  }

  return targetDir;
}

function uninstallPlugin(options = {}) {
  const targetDir = resolveTargetDir(options);

  if (options.workspace && !options.dir) {
    let removed = false;
    removed = removePath(path.join(targetDir, 'AGENTS.md')) || removed;

    const agentsDir = path.join(targetDir, '.agents');
    for (const dirName of WORKSPACE_SUBDIRS) {
      removed = removePath(path.join(agentsDir, dirName)) || removed;
    }
    if (fs.existsSync(agentsDir) && fs.readdirSync(agentsDir).length === 0) {
      fs.rmdirSync(agentsDir);
    }
    return { targetDir, removed };
  }

  const removed = removePath(targetDir);
  return { targetDir, removed };
}

function countEntries(dirPath, predicate) {
  if (!fs.existsSync(dirPath)) return 0;
  return fs.readdirSync(dirPath).filter((name) => predicate(path.join(dirPath, name), name)).length;
}

function inspectWorkspaceDir(rootDir) {
  const agentsMdPath = path.join(rootDir, 'AGENTS.md');
  const agentsDir = path.join(rootDir, '.agents');
  if (!fs.existsSync(agentsMdPath) && !fs.existsSync(agentsDir)) {
    return { installed: false, path: rootDir };
  }

  const pkg = readJson(PACKAGE_JSON_PATH);
  const isDir = (fullPath) => fs.statSync(fullPath).isDirectory();
  const isMarkdown = (fullPath, name) => fs.statSync(fullPath).isFile() && name.endsWith('.md');

  return {
    installed: true,
    path: rootDir,
    name: PLUGIN_NAME,
    version: pkg.version || 'unknown',
    skills: countEntries(path.join(agentsDir, 'skills'), isDir),
    agents: countEntries(path.join(agentsDir, 'agents'), isMarkdown),
    rules: countEntries(path.join(agentsDir, 'rules'), isMarkdown) + (fs.existsSync(agentsMdPath) ? 1 : 0),
    references: countEntries(path.join(agentsDir, 'references'), isMarkdown)
  };
}

function inspectPluginDir(targetDir) {
  const manifestFile = path.join(targetDir, 'plugin.json');
  if (!fs.existsSync(manifestFile)) {
    return { installed: false, path: targetDir };
  }

  let manifest = {};
  try {
    manifest = readJson(manifestFile);
  } catch {
    manifest = {};
  }

  const isDir = (fullPath) => fs.statSync(fullPath).isDirectory();
  const isMarkdown = (fullPath, name) => fs.statSync(fullPath).isFile() && name.endsWith('.md');

  return {
    installed: true,
    path: targetDir,
    name: manifest.name || PLUGIN_NAME,
    version: manifest.version || 'unknown',
    skills: countEntries(path.join(targetDir, 'skills'), isDir),
    agents: countEntries(path.join(targetDir, 'agents'), isMarkdown),
    rules: countEntries(path.join(targetDir, 'rules'), isMarkdown),
    references: countEntries(path.join(targetDir, 'references'), isMarkdown)
  };
}

function runPostinstall() {
  if (process.env.CI === 'true' || process.env.CI === '1' || process.env.SKIP_PLUGIN_INSTALL === '1') {
    return;
  }

  const isGlobal = process.env.npm_config_global === 'true';
  const initCwd = process.env.INIT_CWD ? path.resolve(process.env.INIT_CWD) : null;

  if (!isGlobal) {
    if (!initCwd || initCwd === PACKAGE_ROOT || initCwd.includes(`${path.sep}node_modules${path.sep}`)) {
      return;
    }
  }

  try {
    const installedPath = installPlugin({
      workspace: !isGlobal,
      cwd: initCwd || process.cwd()
    });
    const scope = isGlobal ? 'global' : 'workspace';
    console.log(`[${PLUGIN_NAME}] Installed Antigravity plugin (${scope}) at: ${installedPath}`);
  } catch (err) {
    console.warn(`[${PLUGIN_NAME}] Could not auto-install plugin: ${err.message}`);
    console.warn(`[${PLUGIN_NAME}] Run "npx ${PLUGIN_NAME} install" manually to install.`);
  }
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const options = {
    command: null,
    global: false,
    workspace: false,
    symlink: false,
    force: false,
    dir: null,
    help: false,
    version: false
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '-v' || arg === '--version') {
      options.version = true;
    } else if (arg === '-g' || arg === '--global') {
      options.global = true;
    } else if (arg === '-w' || arg === '--workspace' || arg === '-l' || arg === '--local') {
      options.workspace = true;
    } else if (arg === '--symlink') {
      options.symlink = true;
    } else if (arg === '-f' || arg === '--force') {
      options.force = true;
    } else if (arg === '--dir') {
      i += 1;
      if (!args[i]) {
        throw new Error('--dir requires a path argument');
      }
      options.dir = args[i];
    } else if (!arg.startsWith('-') && !options.command) {
      options.command = arg;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}

function printHelp() {
  const pkg = readJson(PACKAGE_JSON_PATH);
  console.log(`${pkg.name} v${pkg.version}

Install or manage the Salesforce Apex & Multi-Agent Antigravity plugin.

Usage:
  salesforce-apex-agent <command> [options]

Commands:
  install       Install the plugin into Antigravity (default: global)
  uninstall     Remove the installed plugin
  status        Show installation status for global and workspace scopes

Options:
  -g, --global      Target ~/.gemini/config/plugins/${PLUGIN_NAME} (default)
  -w, --workspace   Install AGENTS.md and .agents/ at current workspace root
  --dir <path>      Target custom plugins parent directory (<path>/${PLUGIN_NAME})
  --symlink         Symlink files instead of copying (for local development)
  -h, --help        Show this help message
  -v, --version     Show package version

Examples:
  npx salesforce-apex-agent install
  npx salesforce-apex-agent install --workspace
  npx salesforce-apex-agent status
  npx salesforce-apex-agent uninstall --global`);
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }

  if (options.help || (!options.command && !options.version)) {
    printHelp();
    return;
  }

  if (options.version) {
    const pkg = readJson(PACKAGE_JSON_PATH);
    console.log(pkg.version);
    return;
  }

  switch (options.command) {
    case 'install': {
      const targetDir = installPlugin(options);
      const info =
        options.workspace && !options.dir ? inspectWorkspaceDir(targetDir) : inspectPluginDir(targetDir);
      console.log(`Installed ${info.name} v${info.version} -> ${targetDir}`);
      console.log(
        `Components: ${info.skills} skills, ${info.agents} agents, ${info.rules} rules, ${info.references} references`
      );
      break;
    }
    case 'uninstall': {
      const { targetDir, removed } = uninstallPlugin(options);
      if (removed) {
        console.log(`Uninstalled ${PLUGIN_NAME} from ${targetDir}`);
      } else {
        console.log(`${PLUGIN_NAME} is not installed at ${targetDir}`);
      }
      break;
    }
    case 'status': {
      const targets = options.dir
        ? [['custom', resolveTargetDir(options), inspectPluginDir]]
        : [
            ['global', resolveTargetDir({ global: true }), inspectPluginDir],
            ['workspace', resolveTargetDir({ workspace: true }), inspectWorkspaceDir]
          ];
      for (const [scope, dir, inspect] of targets) {
        const info = inspect(dir);
        if (info.installed) {
          console.log(
            `[${scope}] installed (v${info.version}) at ${info.path} ` +
              `(${info.skills} skills, ${info.agents} agents, ${info.rules} rules, ${info.references} references)`
          );
        } else {
          console.log(`[${scope}] not installed (${info.path})`);
        }
      }
      break;
    }
    case 'postinstall': {
      runPostinstall();
      break;
    }
    default: {
      console.error(`Unknown command: ${options.command}`);
      printHelp();
      process.exit(1);
    }
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  PLUGIN_NAME,
  installPlugin,
  uninstallPlugin,
  inspectPluginDir,
  inspectWorkspaceDir,
  resolveTargetDir,
  parseArgs
};
