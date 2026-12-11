import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { detectDeterministicCrisis } from './crisis.js';
import { DEPARTMENTS, retrieveTopChunks } from './retrieval.js';
import app from './index.js';

async function withServer(fn) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('departments.json has 12 departments with at least 2 policies each', () => {
  assert.equal(DEPARTMENTS.length, 12);
  for (const dept of DEPARTMENTS) {
    assert.ok(dept.id && dept.name && dept.shortDescription);
    assert.ok(Array.isArray(dept.policies) && dept.policies.length >= 2, `${dept.id} needs >= 2 policies`);
    assert.ok(Array.isArray(dept.advisors) && dept.advisors.length >= 1, `${dept.id} needs >= 1 advisor`);
    assert.ok(dept.slots?.today?.length >= 2, `${dept.id} needs today slots`);
    assert.ok(dept.slots?.within48h?.length >= 2, `${dept.id} needs 48h slots`);
  }
});

test('deterministic crisis detection fires on self-harm phrases and ignores normal exam stress', () => {
  assert.equal(detectDeterministicCrisis("I can't go on anymore"), true);
  assert.equal(detectDeterministicCrisis('I want to hurt myself tonight'), true);
  assert.equal(detectDeterministicCrisis('Thinking about suicide'), true);
  assert.equal(detectDeterministicCrisis("There's no point living"), true);
  assert.equal(detectDeterministicCrisis('I am stressed about exams and tuition fees'), false);
  assert.equal(detectDeterministicCrisis('Will I attend it tomorrow?'), false);
});

test('retrieval returns top 3 relevant policy/FAQ chunks', () => {
  const feeChunks = retrieveTopChunks('Can I split my tuition fees into instalments?', 3);
  assert.equal(feeChunks.length, 3);
  assert.equal(feeChunks[0].departmentId, 'financial-aid');

  const examChunks = retrieveTopChunks('How do I get an exam extension or mitigating circumstances?', 3);
  assert.equal(examChunks.length, 3);
  assert.equal(examChunks[0].departmentId, 'academic-advising');
});

test('API endpoints enforce 1000 char cap, crisis gate, and clean fallbacks', async () => {
  await withServer(async (baseUrl) => {
    // 1. Over-limit input rejected with 400
    const longText = 'a'.repeat(1001);
    const overLimit = await fetch(`${baseUrl}/api/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cards: [], text: longText })
    });
    assert.equal(overLimit.status, 400);

    // 2. Crisis phrase bypasses matching on /api/match
    const crisisMatch = await fetch(`${baseUrl}/api/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cards: ['Exam stress'], text: 'I feel like I want to end it all' })
    });
    const crisisData = await crisisMatch.json();
    assert.equal(crisisData.crisis, true);
    assert.equal(crisisData.primary, undefined);

    // 3. Normal /api/match returns valid structured result
    const matchRes = await fetch(`${baseUrl}/api/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cards: ['Exam stress', 'Money worries'],
        text: 'Worried about exams next week and paying tuition fees'
      })
    });
    assert.equal(matchRes.status, 200);
    const matchJson = await matchRes.json();
    assert.equal(matchJson.crisis, false);
    assert.ok(matchJson.primary);
    assert.ok(['low', 'medium', 'high'].includes(matchJson.urgency));
    assert.equal(typeof matchJson.confidence, 'number');

    // 4. /api/ask returns answer + source + 3 retrieved chunks
    const askRes = await fetch(`${baseUrl}/api/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Can I split my tuition fees into instalments?' })
    });
    assert.equal(askRes.status, 200);
    const askJson = await askRes.json();
    assert.equal(askJson.crisis, false);
    assert.ok(askJson.answer.length > 0);
    assert.equal(askJson.retrievedChunks.length, 3);
    assert.ok(askJson.source?.department);

    // 5. /api/summary returns third-person summary
    const sumRes = await fetch(`${baseUrl}/api/summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cards: ['Exam stress', 'Money worries'],
        text: 'Struggling with two exams next week and tuition fees.',
        urgency: 'high',
        mood: 'Same',
        departmentName: 'Academic Advising'
      })
    });
    assert.equal(sumRes.status, 200);
    const sumJson = await sumRes.json();
    assert.equal(sumJson.crisis, false);
    assert.ok(sumJson.summary.length > 20);

    // 6. /api/checkin handles Heavier escalation
    const checkRes = await fetch(`${baseUrl}/api/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mood: 'Heavier', departmentName: 'Academic Advising' })
    });
    assert.equal(checkRes.status, 200);
    const checkJson = await checkRes.json();
    assert.equal(checkJson.crisis, false);
    assert.equal(checkJson.escalated, true);
    assert.ok(checkJson.reply.length > 10);
  });
});
