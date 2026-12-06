import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const dir = path.dirname(fileURLToPath(import.meta.url));
const data = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
const applications = path.join(data, 'applications');
fs.mkdirSync(applications, {recursive:true});
// Exec follows the Desktop Entry specification. Launch without an interactive
// shell; niri's session might not inherit the Node version manager's PATH.
function quote(arg) {
  if (/[\r\n]/.test(arg)) throw new Error('启动路径不能含换行');
  return '"' + arg.replace(/[%]/g, '%%').replace(/["$\\\x60]/g, '\\$&').replace(/\\/g, '\\\\') + '"';
}
const command = ['/usr/bin/env', 'PATH=' + process.env.PATH, process.execPath, path.join(dir, 'serve.mjs')];
for (const key of ['VIBE_LEARNING_HOME','VIBE_LEARNING_PORT','VIBE_LEARNING_CODEX_BIN','VIBE_LEARNING_OMP_BIN','VIBE_LEARNING_CLAUDE_BIN']) {
  if (process.env[key]) command.splice(1, 0, key + '=' + process.env[key]);
}
const entry = ['[Desktop Entry]', 'Type=Application', 'Name=Vibe Learning', 'Terminal=false',
  'Categories=Education;', 'Exec=' + command.map(quote).join(' '), ''].join('\n');
const dest = path.join(applications, 'vibe-learning.desktop');
fs.writeFileSync(dest, entry);
console.log('已安装应用入口：' + dest);
if (!process.env.VIBE_LEARNING_NO_OPEN) {
  const r = spawnSync(process.execPath, [path.join(dir, 'serve.mjs')], {stdio:'inherit'});
  process.exitCode = r.status ?? 1;
}
