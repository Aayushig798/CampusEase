import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectDeterministicCrisis } from './crisis.js';
import {
  DEPARTMENTS,
  DEPT_BY_ID,
  UNIVERSITY_NAME,
  keywordMatchDepartments,
  retrieveTopChunks
} from './retrieval.js';
import {
  askPolicyWithGemini,
  classifyCrisisWithGemini,
  generateCheckinWithGemini,
  generateSummaryWithGemini,
  matchDepartmentWithGemini,
  sanitizeForPrompt
} from './gemini.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const MAX_INPUT_CHARS = 1000;
const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.use(express.json({ limit: '32kb' }));

// Privacy-safe request logger: NEVER logs request body or student text
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    if (req.path.startsWith('/api/')) {
      console.info(`[api] ${req.method} ${req.path} ${res.statusCode} ${ms}ms`);
    }
  });
  next();
});

// Simple in-memory sliding-window rate limiter per IP
const rateBuckets = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;

function apiRateLimiter(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'local';
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    return res.status(429).json({
      error: 'Too many requests right now. Please pause a moment and try again.'
    });
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  next();
}

app.use('/api', apiRateLimiter);

function validateTextLength(text, fieldName = 'text') {
  if (text === undefined || text === null) return { ok: true, value: '' };
  if (typeof text !== 'string') {
    return { ok: false, error: `${fieldName} must be a string.` };
  }
  if (text.length > MAX_INPUT_CHARS) {
    return {
      ok: false,
      error: `${fieldName} must be ${MAX_INPUT_CHARS} characters or fewer.`
    };
  }
  return { ok: true, value: text };
}

/**
 * Two-layer crisis check runs BEFORE anything else.
 * Layer A: Deterministic phrase list (works offline/without AI).
 * Layer B: Gemini classifier { crisis: boolean }.
 */
async function runCrisisCheck(combinedText) {
  const clean = (combinedText || '').trim();
  if (!clean) {
    return { crisis: false, layer: null };
  }
  if (detectDeterministicCrisis(clean)) {
    return { crisis: true, layer: 'deterministic' };
  }
  const aiCheck = await classifyCrisisWithGemini(clean);
  if (aiCheck.crisis) {
    return { crisis: true, layer: 'gemini-classifier' };
  }
  return { crisis: false, layer: aiCheck.usedAI ? 'cleared-by-both' : 'cleared-deterministic' };
}

function capWords(text, maxWords = 115) {
  const words = (text || '').trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  return `${words.slice(0, maxWords).join(' ').replace(/[.,;:!?-]*$/, '')}...`;
}

function buildFallbackSummary({ cards, text, urgency, mood, departmentName }) {
  const lines = [];
  const topicList = Array.isArray(cards) && cards.length > 0 ? cards.join(', ') : 'general student support';
  lines.push(`The student is seeking support from ${departmentName || 'Student Support'} regarding ${topicList}.`);
  if (text && text.trim()) {
    lines.push(`In their own words, they shared: "${sanitizeForPrompt(text).slice(0, 260)}".`);
  } else {
    lines.push('No additional written details were added beyond the selected topics.');
  }
  const urgencyLabel = urgency || 'medium';
  const moodPart = mood ? ` and reported feeling "${mood}" after immediate self-help` : '';
  lines.push(`Current assessed urgency is ${urgencyLabel}${moodPart}.`);
  lines.push('This note reflects only what the student chose to share for their first conversation.');
  return lines.join(' ');
}

function buildFallbackCheckin(mood) {
  if (mood === 'Heavier') {
    return {
      reply:
        "Thank you for checking in honestly—carrying this while waiting can feel exhausting. We've flagged your booking for an earlier slot and alerted your advisor, and our 0-wait tools remain open right now.",
      suggestedAction: 'Review your escalated earlier appointment or open immediate breathing & peer tools.'
    };
  }
  if (mood === 'Better') {
    return {
      reply:
        "Glad to hear today feels a little lighter. Your upcoming slot stays reserved whenever you're ready, with no pressure to hold everything together on your own.",
      suggestedAction: 'Keep your booked slot and revisit quick tools anytime.'
    };
  }
  return {
    reply:
      "Thank you for letting us know things feel about the same. You're still in the queue with your advisor, and you can use any 0-wait checklist or calm tool while you wait.",
    suggestedAction: 'Use an immediate checklist or check back before your appointment.'
  };
}

// Public read endpoints (placeholder catalog only)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    university: UNIVERSITY_NAME,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('<key')),
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash'
  });
});

app.get('/api/departments', (_req, res) => {
  res.json({ university: UNIVERSITY_NAME, departments: DEPARTMENTS });
});

// 1. POST /api/match
app.post('/api/match', async (req, res) => {
  const rawCards = Array.isArray(req.body?.cards) ? req.body.cards.slice(0, 12) : [];
  const cards = rawCards.filter((c) => typeof c === 'string').map((c) => c.slice(0, 120));
  const textCheck = validateTextLength(req.body?.text ?? '', 'text');
  if (!textCheck.ok) {
    return res.status(400).json({ error: textCheck.error });
  }
  const text = textCheck.value;

  if (cards.length === 0 && !text.trim()) {
    return res.status(400).json({ error: 'Please select at least one card or describe what is going on.' });
  }

  // Crisis detection BEFORE anything else
  const crisisResult = await runCrisisCheck(`${cards.join(' ')} ${text}`);
  if (crisisResult.crisis) {
    return res.json({
      crisis: true,
      debug: {
        crisisLayer: crisisResult.layer,
        source: 'safety-gate'
      }
    });
  }

  let matchResult = null;
  let source = 'gemini';
  let modelUsed = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  let fallbackReason = null;

  try {
    const { data, model } = await matchDepartmentWithGemini({ cards, text });
    modelUsed = model;

    const validPrimary = DEPT_BY_ID.has(data?.primary);
    const confidence = typeof data?.confidence === 'number' ? data.confidence : 0;
    const validUrgency = ['low', 'medium', 'high'].includes(data?.urgency);

    if (!validPrimary || !validUrgency || typeof data?.reason !== 'string' || !data.reason.trim()) {
      throw new Error('Invalid structured output from Gemini');
    }

    if (confidence < 0.5) {
      fallbackReason = 'low-confidence';
      source = 'keyword-fallback';
      matchResult = keywordMatchDepartments(cards, text);
      matchResult.confidence = confidence;
    } else {
      const alsoRelevant = Array.isArray(data.also_relevant)
        ? data.also_relevant.filter((id) => DEPT_BY_ID.has(id) && id !== data.primary).slice(0, 2)
        : [];
      matchResult = {
        primary: data.primary,
        also_relevant: [...new Set(alsoRelevant)],
        reason: data.reason.trim(),
        urgency: data.urgency,
        confidence: Math.max(0, Math.min(1, confidence))
      };
    }
  } catch (err) {
    source = 'keyword-fallback';
    fallbackReason = err.message?.includes('not configured') ? 'no-api-key' : 'gemini-error-or-timeout';
    matchResult = keywordMatchDepartments(cards, text);
  }

  const needsConfirmation = source !== 'gemini' || matchResult.confidence < 0.5;

  return res.json({
    crisis: false,
    ...matchResult,
    needsConfirmation,
    debug: {
      source,
      model: source === 'gemini' ? modelUsed : 'keyword-matcher',
      fallbackReason,
      crisisLayer: crisisResult.layer,
      rawMatch: matchResult
    }
  });
});

// 2. POST /api/ask
app.post('/api/ask', async (req, res) => {
  const qCheck = validateTextLength(req.body?.question ?? '', 'question');
  if (!qCheck.ok) {
    return res.status(400).json({ error: qCheck.error });
  }
  const question = qCheck.value.trim();
  if (!question) {
    return res.status(400).json({ error: 'Please enter a question.' });
  }

  // Crisis detection BEFORE anything else
  const crisisResult = await runCrisisCheck(question);
  if (crisisResult.crisis) {
    return res.json({
      crisis: true,
      debug: {
        crisisLayer: crisisResult.layer,
        source: 'safety-gate'
      }
    });
  }

  // Retrieve top 3 relevant policy/FAQ chunks from local JSON
  const topChunks = retrieveTopChunks(question, 3);
  const topScore = topChunks[0]?.score || 0;

  let answerPayload = null;
  let source = 'gemini';
  let modelUsed = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  if (topScore === 0) {
    // Nothing in policy JSON matched at all -> deterministic safe response
    source = 'retrieval-no-match';
    answerPayload = {
      answer:
        "I'm not sure, here's who to ask: Registry & Admin or Academic Advising can clarify university rules that aren't listed in our quick policy summaries.",
      found: false,
      cited_policy: 'General Enquiry Signposting',
      cited_department: 'Academic Advising',
      cited_department_id: 'academic-advising'
    };
  } else {
    try {
      const { data, model } = await askPolicyWithGemini({ question, chunks: topChunks });
      modelUsed = model;
      const citedDept = DEPT_BY_ID.get(data?.cited_department_id) || DEPT_BY_ID.get(topChunks[0].departmentId);

      answerPayload = {
        answer: capWords(data?.answer || topChunks[0].text, 118),
        found: Boolean(data?.found),
        cited_policy: data?.cited_policy || topChunks[0].policyTitle,
        cited_department: citedDept?.name || topChunks[0].departmentName,
        cited_department_id: citedDept?.id || topChunks[0].departmentId
      };
    } catch {
      source = 'keyword-fallback';
      const best = topChunks[0];
      answerPayload = {
        answer: capWords(
          `Under ${best.policyTitle} (${best.departmentName}): ${best.text}`,
          115
        ),
        found: true,
        cited_policy: best.policyTitle,
        cited_department: best.departmentName,
        cited_department_id: best.departmentId
      };
    }
  }

  return res.json({
    crisis: false,
    answer: answerPayload.answer,
    found: answerPayload.found,
    source: {
      policy: answerPayload.cited_policy,
      department: answerPayload.cited_department,
      departmentId: answerPayload.cited_department_id
    },
    retrievedChunks: topChunks.map(({ id, type, departmentId, departmentName, policyTitle, text, score }) => ({
      id,
      type,
      departmentId,
      departmentName,
      policyTitle,
      text,
      score
    })),
    debug: {
      source,
      model: source === 'gemini' ? modelUsed : 'keyword-retrieval',
      crisisLayer: crisisResult.layer,
      topChunksCount: topChunks.length,
      rawAnswer: answerPayload
    }
  });
});

// 3. POST /api/summary
app.post('/api/summary', async (req, res) => {
  const cards = Array.isArray(req.body?.cards)
    ? req.body.cards.filter((c) => typeof c === 'string').slice(0, 12)
    : [];
  const textCheck = validateTextLength(req.body?.text ?? '', 'text');
  if (!textCheck.ok) {
    return res.status(400).json({ error: textCheck.error });
  }
  const text = textCheck.value;
  const urgency = typeof req.body?.urgency === 'string' ? req.body.urgency.slice(0, 20) : 'medium';
  const mood = typeof req.body?.mood === 'string' ? req.body.mood.slice(0, 20) : '';
  const departmentName =
    typeof req.body?.departmentName === 'string' ? req.body.departmentName.slice(0, 80) : 'Student Support';

  const crisisResult = await runCrisisCheck(`${cards.join(' ')} ${text}`);
  if (crisisResult.crisis) {
    return res.json({
      crisis: true,
      debug: { crisisLayer: crisisResult.layer, source: 'safety-gate' }
    });
  }

  let summary = '';
  let source = 'gemini';
  let modelUsed = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  try {
    const { data, model } = await generateSummaryWithGemini({
      cards,
      text,
      urgency,
      mood,
      departmentName
    });
    modelUsed = model;
    if (!data?.summary || typeof data.summary !== 'string') {
      throw new Error('Missing summary string');
    }
    summary = data.summary.trim();
  } catch {
    source = 'template-fallback';
    summary = buildFallbackSummary({ cards, text, urgency, mood, departmentName });
  }

  return res.json({
    crisis: false,
    summary,
    debug: {
      source,
      model: source === 'gemini' ? modelUsed : 'deterministic-template',
      crisisLayer: crisisResult.layer
    }
  });
});

// 4. POST /api/checkin
app.post('/api/checkin', async (req, res) => {
  const mood = req.body?.mood;
  if (!['Better', 'Same', 'Heavier'].includes(mood)) {
    return res.status(400).json({ error: 'Mood must be Better, Same, or Heavier.' });
  }
  const noteCheck = validateTextLength(req.body?.note ?? '', 'note');
  if (!noteCheck.ok) {
    return res.status(400).json({ error: noteCheck.error });
  }
  const note = noteCheck.value;
  const departmentName =
    typeof req.body?.departmentName === 'string' ? req.body.departmentName.slice(0, 80) : 'Support Services';

  const crisisResult = await runCrisisCheck(note);
  if (crisisResult.crisis) {
    return res.json({
      crisis: true,
      debug: { crisisLayer: crisisResult.layer, source: 'safety-gate' }
    });
  }

  let replyObj = null;
  let source = 'gemini';
  let modelUsed = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  try {
    const { data, model } = await generateCheckinWithGemini({ mood, departmentName, note });
    modelUsed = model;
    if (!data?.reply || typeof data.reply !== 'string') {
      throw new Error('Missing check-in reply');
    }
    replyObj = {
      reply: data.reply.trim(),
      suggestedAction: (data.suggestedAction || '').trim()
    };
  } catch {
    source = 'template-fallback';
    replyObj = buildFallbackCheckin(mood);
  }

  return res.json({
    crisis: false,
    mood,
    escalated: mood === 'Heavier',
    ...replyObj,
    debug: {
      source,
      model: source === 'gemini' ? modelUsed : 'deterministic-template',
      crisisLayer: crisisResult.layer
    }
  });
});

// Serve built SPA in production if dist/ exists
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Export app for tests; listen when executed directly
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  app.listen(PORT, () => {
    console.info(`CampusEase API listening on http://localhost:${PORT}`);
  });
}

export default app;
