import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { executable } from './backends.mjs';

const exec = promisify(execFile);
const cache = new Map();
export const validModel = value => typeof value === 'string' && /^(?:[a-z0-9][a-z0-9_.:/@+-]{0,179})?$/i.test(value);

export function modelChoice(name, config) {
  const saved = config.models?.[name];
  if (validModel(saved)) return saved;
  return process.env['VIBE_LEARNING_' + name.toUpperCase() + '_MODEL'] || '';
}

export function catalog(name) {
  const old = cache.get(name);
  if (old && old.until > Date.now()) return old.promise;
  const promise = discover(name);
  cache.set(name, {promise, until:Date.now() + 60000});
  return promise;
}

async function discover(name) {
  const bin = executable(name);
  const list = new Set();
  let defaultModel = '';
  const available = path.isAbsolute(bin) && fs.existsSync(bin);
  if (name === 'claude') return { available, defaultModel:'opus', options:['opus','sonnet','haiku'] };
  const opts = { timeout:6000, maxBuffer:12*1024*1024, windowsHide:true };
  if (name === 'codex') {
    const home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
    try {
      const text = await fs.promises.readFile(path.join(home, 'config.toml'), 'utf8');
      const root = text.split(/^\s*\[/m)[0];
      defaultModel = root.match(/^\s*model\s*=\s*["']([^"'\r\n]+)["']/m)?.[1] || '';
    } catch { /* CLI chooses its own default */ }
    try {
      const r = await exec(bin, ['debug','models','--bundled'], opts);
      for (const m of JSON.parse(r.stdout).models) if (m.visibility !== 'hide') list.add(m.slug);
    } catch { /* custom providers and older CLIs can still accept a model ID */ }
  } else if (available) {
    try {
      const r = await exec(bin, ['config','get','modelRoles','--json'], opts);
      const roles = JSON.parse(r.stdout).value || {};
      defaultModel = roles.default || '';
      for (const m of Object.values(roles)) list.add(m);
    } catch { /* model can be specified manually */ }
  }
  if (!validModel(defaultModel)) defaultModel = '';
  return { available, defaultModel, options:[...new Set([defaultModel,...list])].filter(m => m && validModel(m)) };
}
