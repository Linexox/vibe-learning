import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import net from 'node:net';

const exec = promisify(execFile);
test('Ubuntu: install, Wayland opener, live backend switch, course material and shutdown',
  {skip:process.platform !== 'linux', timeout:35000}, async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'vibe-linux-'));
  const socket = net.createServer();
  await new Promise(r=>socket.listen(0,'127.0.0.1',r));
  const port = socket.address().port;
  await new Promise(r=>socket.close(r));
  const base = 'http://127.0.0.1:'+port;
  const env = {...process.env, PATH:root+':'+process.env.PATH, VIBE_LEARNING_HOME:root,
    XDG_DATA_HOME:root, VIBE_LEARNING_PORT:String(port), VIBE_LEARNING_NO_OPEN:'1',
    VIBE_LEARNING_CODEX_BIN:path.join(root,'codex'), VIBE_LEARNING_OMP_BIN:path.join(root,'omp'),
    WAYLAND_DISPLAY:'wayland-test', DISPLAY:'', OPEN_LOG:path.join(root,'opened')};
  delete env.VIBE_LEARNING_BACKEND;
  const cli=(...args)=>exec(process.execPath,['serve.mjs',...args],{env});
  const post=(route,body)=>fetch(base+route,{method:'POST', headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)});
  try {
    await exec('bash',['install.sh'],{env});
    assert.match(await fs.readFile(path.join(root,'applications/vibe-learning.desktop'),'utf8'),/Exec=.*serve\.mjs/);
    await fs.writeFile(path.join(root,'xdg-open'),'#!/bin/sh\nprintf "%s" "$1" > "$OPEN_LOG"\n',{mode:0o755});
    const fixture = function fixture() {
      const args=process.argv.slice(2);
      if(args.includes('list')) { console.log('[]'); return; }
      let input='';
      process.stdin.setEncoding('utf8').on('data',s=>input+=s).on('end',()=>{
        if (input.includes('TEST_ASK') && args[args.indexOf('--model')+1] !== 'test-selected') process.exit(7);
        const out=input.includes('TEST_ASK') ? (input.includes('LECTURE_123')?'grounded':'missing')
          : JSON.stringify({title:'准备好了',brief:'底稿'});
        if(args.includes('exec')) console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:out}}));
        else {
          console.log(JSON.stringify({type:'message_update',assistantMessageEvent:{type:'text_delta',delta:out}}));
          console.log(JSON.stringify({type:'message_end',message:{role:'assistant',content:[{type:'text',text:out}]}}));
        }
      });
    };
    for(const name of ['codex','omp']) await fs.writeFile(path.join(root,name),'#!/usr/bin/env node\n('+fixture.toString()+')();\n',{mode:0o755});
    delete env.VIBE_LEARNING_NO_OPEN;
    await cli('backend','codex');
    await cli();
    assert.equal(await fs.readFile(env.OPEN_LOG,'utf8'),base+'/');
    const {slug}=await(await post('/api/new',{q:'测试'})).json();
    const dir=path.join(root,slug);
    await fs.writeFile(path.join(dir,'材料.txt'),'LECTURE_123');
    await fs.writeFile(path.join(dir,'materials.json'),JSON.stringify(['材料.txt']));
    for(const name of ['codex','omp']) {
      const choice = await post('/api/model-settings',{backend:name,model:'test-selected'});
      assert.equal(choice.status,200);
      assert.equal((await choice.json()).models[name],'test-selected');
      assert.equal((await post('/api/model-settings',{backend:name,model:'--invalid'})).status,400);
      assert.equal((await(await fetch(base+'/__vl')).json()).backend,name);
      const r=await post('/'+slug+'/api/ask',{turns:[{content:'TEST_ASK'}]});
      const events=(await r.text()).trim().split('\n').map(s=>JSON.parse(s));
      assert.equal(events.filter(e=>e.delta).map(e=>e.delta).join(''),'grounded');
      assert.equal(events.at(-1).text,'grounded');
      assert.equal(events.at(-1).done,true);
    }
  } finally {
    await cli('stop');
    await fs.rm(root,{recursive:true,force:true});
  }
});
