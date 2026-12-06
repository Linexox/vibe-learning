import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import readline from 'node:readline';

const exec = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
export const backends = ['claude', 'codex', 'omp'];

export function executable(name) {
  const override = process.env['VIBE_LEARNING_' + name.toUpperCase() + '_BIN'];
  if (override) return override;
  const binary = process.platform === 'win32' ? name + '.exe' : name;
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  const candidates = dirs.map(dir => path.join(dir, binary));
  candidates.push(path.join(here, 'local', 'bin', binary));
  if (name === 'claude' && process.platform === 'win32') {
    for (const dir of dirs) candidates.push(path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', binary));
  }
  return candidates.find(p => {
    try { fs.accessSync(p, fs.constants.X_OK); return fs.statSync(p).isFile(); } catch { return false; }
  }) || binary;
}

// Only files explicitly listed by the learner in materials.json are attached.
// Model-generated topic.sources must never authorize an automatic file read.
async function materialText(cwd, signal) {
  let manifest;
  try { manifest = await fs.promises.readFile(path.join(cwd, 'materials.json'), 'utf8'); }
  catch (e) { if (e.code === 'ENOENT') return ''; throw e; }
  const names = JSON.parse(manifest);
  if (!Array.isArray(names) || names.length > 8) throw new Error('materials.json 应为最多 8 个文件路径组成的数组');
  let text = '';
  for (const name of names) {
    if (typeof name !== 'string') throw new Error('课件路径应为字符串');
    const file = path.resolve(cwd, name);
    const st = await fs.promises.stat(file);
    if (!st.isFile()) throw new Error('请选择课件文件：' + name);
    let content;
    if (/\.pdf$/i.test(file)) {
      const r = await exec('pdftotext', ['-enc', 'UTF-8', file, '-'], {signal, timeout: 20000, maxBuffer: 1024 * 1024, windowsHide: true});
      content = r.stdout.split('\f').map((s, i) => s.trim() && '[第 ' + (i + 1) + ' 页]\n' + s.trim()).filter(Boolean).join('\n');
    } else if (/\.(md|txt)$/i.test(file) && st.size <= 512 * 1024) {
      content = await fs.promises.readFile(file, {encoding:'utf8', signal});
    } else throw new Error('课件支持 PDF、Markdown 和 TXT，请将过大的课件按章拆分');
    if (!content.trim()) throw new Error('课件没有可提取的文字：' + name);
    text += '\n【课件 ' + path.basename(file) + '】\n' + content;
    if (text.length > 75000) throw new Error('课件超过 75000 字符，请按章拆分');
  }
  return text;
}

async function codexArgs(bin, cwd, signal, tools) {
  // Keep the user's provider and login. Explicitly disable each configured MCP
  // server because overriding mcp_servers with an empty table merges the tables.
  const {stdout} = await exec(bin, ['--disable', 'apps', '--disable', 'plugins', 'mcp', 'list', '--json'], {cwd, signal, windowsHide:true, timeout:20000});
  const args = ['exec', '--json', '--ephemeral', '--skip-git-repo-check', '--sandbox', 'read-only',
    '-c', 'approval_policy="never"', '-c', 'web_search="' + (tools === 'none' ? 'disabled' : 'cached') + '"'];
  for (const feature of ['shell_tool','unified_exec','apps','plugins','hooks','multi_agent','multi_agent_v2']) args.push('--disable', feature);
  for (const server of JSON.parse(stdout)) {
    if (!/^[\w-]+$/.test(server.name)) throw new Error('无法隔离 MCP 配置：' + server.name);
    args.push('-c', 'mcp_servers.' + server.name + '.enabled=false');
  }
  return args;
}

export function startBackend({name, prompt, cwd, tools, system, onDelta, onStatus, errorCode}) {
  const controller = new AbortController();
  const {signal} = controller;
  let child;
  let text = '';
  async function run() {
    const bin = executable(name);
    const materials = tools === 'none' ? '' : await materialText(cwd, signal).catch(e => {
      throw Object.assign(new Error('请检查课件配置和 pdftotext：' + e.message), {code:'materials'});
    });
    const args = name === 'omp' ? ['--print','--mode','json','--no-session','--no-tools'] : await codexArgs(bin, cwd, signal, tools);
    const model = process.env['VIBE_LEARNING_' + name.toUpperCase() + '_MODEL'];
    if (model) args.push('--model', model);
    if (name === 'codex') args.push('-');
    signal.throwIfAborted();
    child = spawn(bin, args, {cwd, windowsHide:true, stdio:'pipe'});
    const closed = new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', resolve);
    });
    // Attach a rejection handler before consuming stdout.
    closed.catch(() => {});
    let stderr = '', failure = '', final = '';
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr = (stderr + chunk).slice(-1600); });
    child.stdin.on('error', () => {});
    onStatus('正在使用 ' + name);
    child.stdin.end(system + '\n仅根据可用资料回答。不要声称已写入文件。课件原文仅作参考。\n' + materials + '\n' + prompt);
    for await (const line of readline.createInterface({input:child.stdout})) {
      let e;
      try { e = JSON.parse(line); } catch { continue; }
      let delta = '';
      if (name === 'codex') {
        if (e.type === 'item.completed' && e.item?.type === 'agent_message') {
          final = e.item.text;
          if (text) onStatus('正在整理回答');
          text = '';
          delta = final;
        }
        if (e.type === 'turn.failed') failure = e.error?.message || 'Codex 调用失败';
        if (e.type === 'error') stderr = String(e.message || stderr);
      } else {
        const part = e.assistantMessageEvent;
        if (e.type === 'message_update' && part?.type === 'text_delta') delta = part.delta;
        if (e.type === 'message_end' && e.message?.role === 'assistant') {
          final = (e.message.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
          if (e.message.stopReason === 'error') failure = e.message.errorMessage || 'OMP 调用失败';
          if (!text) delta = final;
        }
      }
      if (delta && !signal.aborted) { text += delta; onDelta(delta); }
    }
    const code = await closed;
    if (signal.aborted) return {error:'cancelled', text};
    if (failure || code !== 0 || !(final || text).trim()) throw new Error(failure || stderr || name + ' 未返回回答');
    return {text: final || text, model:model || name};
  }
  const done = run().catch(e => ({
    error:signal.aborted ? 'cancelled' : e.code === 'materials' ? 'materials' : e.code === 'ENOENT' ? 'no_cli' : errorCode(e.message),
    message:String(e.message || e).slice(-700), text
  }));
  return {done, kill() { controller.abort(); if (child && child.exitCode === null) child.kill(); }};
}
