import test from 'node:test';
import assert from 'node:assert/strict';
import { readApiJson } from '../src/lib/api.ts';

test('readApiJson parses successful JSON responses', async () => {
  const response = new Response(JSON.stringify({ ok: true, value: 42 }), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
  const result = await readApiJson(response, 'test request');
  assert.deepEqual(result, { ok: true, value: 42 });
});

test('readApiJson explains HTML responses instead of throwing JSON syntax errors', async () => {
  const response = new Response('<!doctype html><html><body>Not found</body></html>', {
    status: 404,
    headers: { 'content-type': 'text/html' },
  });
  await assert.rejects(
    () => readApiJson(response, 'AI Director request'),
    /expected JSON.*HTTP 404.*backend route and proxy configuration/i
  );
});

test('readApiJson surfaces JSON API error messages', async () => {
  const response = new Response(JSON.stringify({ ok: false, error: 'GEMINI_API_KEY is missing' }), {
    status: 500,
    headers: { 'content-type': 'application/json' },
  });
  await assert.rejects(() => readApiJson(response, 'AI Director request'), /GEMINI_API_KEY is missing/);
});
