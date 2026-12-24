import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer, request as httpRequest } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

let child;
let base;
let port;
let logs = '';

before(async () => {
  const temporary = createServer();
  await new Promise(resolve => temporary.listen(0, '127.0.0.1', resolve));
  port = temporary.address().port;
  await new Promise(resolve => temporary.close(resolve));
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['server/index.js'], {
    env: { ...process.env, PORT: String(port), OUTFYT_ENABLE_GEMINI: 'false',
      OUTFYT_ENABLE_WEATHER: 'false', GEMINI_API_KEY: 'not-a-real-key',
      WEATHER_API_KEY: 'not-a-real-key', SUPABASE_URL: 'https://invalid.invalid',
      SUPABASE_KEY: 'not-a-real-key' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', chunk => { logs += chunk; });
  child.stderr.on('data', chunk => { logs += chunk; });
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw new Error('Demo API exited before readiness');
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* wait for listen */ }
    await delay(100);
  }
  throw new Error('Demo API failed to become ready');
});

after(async () => {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = new Promise(resolve => child.once('exit', resolve));
    child.kill();
    await exited;
  }
});

async function call(path, body, method) {
  const response = await fetch(`${base}/api${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json() };
}

test('starts offline on loopback with ambient cloud key settings ignored', async () => {
  assert.deepEqual((await call('/health')).data, { status: 'ok', service: 'OUTFYT API', mode: 'local-demo' });
  assert.match(logs, /listening on 127\.0\.0\.1:/);
  assert.doesNotMatch(logs, /not-a-real-key|invalid\.invalid/);
});

test('rejects untrusted browser origins, cross-site requests and Host headers', async () => {
  for (const headers of [{ Origin: 'https://untrusted.example' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await fetch(`${base}/api/health`, { headers })).status, 403);
  }
  const status = await new Promise((resolve, reject) => {
    const req = httpRequest({ hostname: '127.0.0.1', port, path: '/api/health', headers: { Host: 'rebind.example' } }, res => {res.resume(); resolve(res.statusCode);});
    req.on('error', reject); req.end();
  });
  assert.equal(status, 403);
  assert.equal((await fetch(`${base}/api/health`, { headers: { Origin: 'http://127.0.0.1:5173' } })).status, 200);
});

test('local profile, sample generation, save and history use disposable data', async () => {
  const { data: profile } = await call('/user/profile');
  assert.equal(profile.user.id, 'demo_user');
  assert.equal(profile.user.email, 'demo@example.invalid');
  assert.equal((await call('/user/profile', { name: 'Synthetic Test' }, 'PATCH')).status, 200);
  assert.equal((await call('/user/profile')).data.user.name, 'Synthetic Test');
  const generated = await call('/outfits/generate', { count: 2, occasion: 'Casual' });
  assert.equal(generated.status, 200);
  assert.equal(generated.data.outfits.length, 2);
  assert.match(generated.data.outfits[0].reasoning, /Sample outfit/);
  const saved = await call('/outfits/save', { outfit: { ...generated.data.outfits[0], id: 'forged', user_id: 'forged' } });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.saved.user_id, 'demo_user');
  assert.notEqual(saved.data.saved.id, 'forged');
  assert.equal((await call('/saved')).data.looks.length, 1);
  assert.ok((await call('/history')).data.history.length >= 2);
  assert.equal((await call(`/saved/${saved.data.saved.id}`, undefined, 'DELETE')).status, 200);
  assert.equal((await call('/saved')).data.looks.length, 0);
  assert.equal((await call('/outfits/save', {})).status, 400);
});

test('chat and weather return explicitly local demonstration output', async () => {
  const chat = await call('/chat/message', { message: 'Generate an outfit' });
  assert.equal(chat.status, 200);
  assert.match(chat.data.messages[1].content, /local demo/);
  assert.equal((await call('/chat/sessions')).data.sessions.length, 1);
  const weather = await call('/weather?city=Jaipur');
  assert.equal(weather.status, 200);
  assert.match(weather.data.weather.impact, /unavailable|sample|defaults/i);
});

test('frontend has no direct provider credential or network mic/camera flow', () => {
  const source = readdirSync('src', { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && /\.[jt]sx?$/.test(entry.name))
    .map(entry => readFileSync(join(entry.parentPath ?? entry.path, entry.name), 'utf8')).join('\n');
  assert.doesNotMatch(source, /VITE_GEMINI_API_KEY|generativelanguage\.googleapis\.com/);
  const mirror = readFileSync('src/app/pages/LiveMirror.tsx', 'utf8');
  assert.match(mirror, /getUserMedia\(\{ video: true, audio: false \}\)/);
  assert.match(mirror, /onClick=\{toggleCamera\}/);
  assert.doesNotMatch(mirror, /WebSocket|sendVideoFrame|fetch\(/);
});
