import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, '..', 'data', 'departments.json');

const rawData = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
export const DEPARTMENTS = rawData.departments;
export const UNIVERSITY_NAME = rawData.university;
export const DEPT_BY_ID = new Map(DEPARTMENTS.map((d) => [d.id, d]));

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'am', 'be', 'been', 'being',
  'i', 'me', 'my', 'myself', 'we', 'our', 'you', 'your', 'it', 'its', 'they',
  'to', 'of', 'in', 'on', 'at', 'for', 'with', 'about', 'from', 'by', 'as',
  'and', 'or', 'but', 'if', 'can', 'could', 'would', 'should', 'do', 'does',
  'did', 'have', 'has', 'had', 'will', 'what', 'how', 'when', 'where', 'who',
  'which', 'this', 'that', 'these', 'those', 'there', 'here', 'so', 'not',
  'no', 'yes', 'any', 'some', 'get', 'got', 'make', 'need', 'want', 'help',
  'campus', 'university', 'student', 'students', 'please', 'tell', 'know'
]);

const SYNONYMS = {
  fees: 'fee',
  tuition: 'fee',
  installment: 'instalment',
  installments: 'instalment',
  instalments: 'instalment',
  exams: 'exam',
  tests: 'exam',
  test: 'exam',
  assessments: 'assessment',
  extensions: 'extension',
  extend: 'extension',
  deadline: 'extension',
  deadlines: 'extension',
  adjustments: 'adjustment',
  accommodations: 'adjustment',
  counseling: 'counselling',
  counsellor: 'counselling',
  counselor: 'counselling',
  therapist: 'counselling',
  confidential: 'confidentiality',
  private: 'confidentiality',
  privacy: 'confidentiality',
  secret: 'confidentiality',
  roommate: 'room',
  flatmate: 'room',
  dorm: 'room',
  halls: 'room',
  housing: 'accommodation',
  loans: 'loan',
  grants: 'hardship',
  bursary: 'hardship',
  money: 'fee',
  appeals: 'appeal',
  visas: 'visa',
  laptops: 'laptop',
  sick: 'illness',
  doctor: 'health',
  medical: 'health',
  concentrate: 'focus',
  concentration: 'focus'
};

function tokenize(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map((w) => SYNONYMS[w] || w);
}

// Build indexed policy and FAQ chunks from departments.json
export const KNOWLEDGE_CHUNKS = [];
for (const dept of DEPARTMENTS) {
  for (const policy of dept.policies) {
    const combinedText = `${policy.title}. ${policy.summary} ${policy.fullText}`;
    KNOWLEDGE_CHUNKS.push({
      id: `${dept.id}::policy::${policy.id}`,
      type: 'policy',
      departmentId: dept.id,
      departmentName: dept.name,
      policyTitle: policy.title,
      text: combinedText,
      tokens: new Set(tokenize(`${dept.name} ${combinedText} ${dept.keywords.join(' ')}`))
    });
  }
  for (let i = 0; i < (dept.faqs || []).length; i++) {
    const faq = dept.faqs[i];
    const combinedText = `FAQ: ${faq.q} Answer: ${faq.a}`;
    KNOWLEDGE_CHUNKS.push({
      id: `${dept.id}::faq::${i}`,
      type: 'faq',
      departmentId: dept.id,
      departmentName: dept.name,
      policyTitle: dept.policies[0]?.title || `${dept.name} FAQ`,
      text: combinedText,
      tokens: new Set(tokenize(`${dept.name} ${combinedText}`))
    });
  }
}

/**
 * Retrieve top K relevant policy/FAQ chunks via deterministic keyword search.
 */
export function retrieveTopChunks(question, topK = 3) {
  const qTokens = tokenize(question);
  const qLower = (question || '').toLowerCase();

  const scored = KNOWLEDGE_CHUNKS.map((chunk) => {
    let score = 0;
    const chunkLower = chunk.text.toLowerCase();
    const titleLower = chunk.policyTitle.toLowerCase();
    const deptLower = chunk.departmentName.toLowerCase();

    for (const token of qTokens) {
      if (chunk.tokens.has(token)) {
        score += 2;
      }
      if (titleLower.includes(token)) {
        score += 3;
      }
      if (deptLower.includes(token)) {
        score += 2;
      }
      if (chunkLower.includes(token)) {
        score += 1;
      }
    }

    if (qLower.includes(deptLower)) score += 5;
    if (qLower.includes(titleLower)) score += 5;

    return {
      id: chunk.id,
      type: chunk.type,
      departmentId: chunk.departmentId,
      departmentName: chunk.departmentName,
      policyTitle: chunk.policyTitle,
      text: chunk.text,
      score
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

const CARD_WEIGHTS = {
  'Exam stress': { 'academic-advising': 4, 'counselling-wellbeing': 3, 'library-study': 2 },
  'Money worries': { 'financial-aid': 5, 'student-union-peer': 1 },
  'Feeling lonely': { 'student-union-peer': 4, 'counselling-wellbeing': 3 },
  "Can't sleep": { 'counselling-wellbeing': 4, 'student-health': 3, 'accommodation': 1 },
  "Can't focus on studies": { 'library-study': 4, 'academic-advising': 3, 'disability-inclusion': 2 },
  'Homesick/adjusting': { 'student-union-peer': 3, 'international-services': 3, 'counselling-wellbeing': 2 },
  'Accommodation problems': { 'accommodation': 5, 'financial-aid': 1 },
  'Health issue': { 'student-health': 5, 'disability-inclusion': 2, 'academic-advising': 1 },
  'Visa/admin problem': { 'international-services': 4, 'registry-admin': 4 },
  'Career worries': { 'careers': 5, 'academic-advising': 1 }
};

/**
 * Deterministic keyword fallback matcher when Gemini fails, times out, or confidence < 0.5.
 */
export function keywordMatchDepartments(cards = [], freeText = '') {
  const scores = new Map(DEPARTMENTS.map((d) => [d.id, 0]));

  for (const card of cards) {
    const weights = CARD_WEIGHTS[card];
    if (weights) {
      for (const [deptId, pts] of Object.entries(weights)) {
        scores.set(deptId, (scores.get(deptId) || 0) + pts);
      }
    }
  }

  const tokens = tokenize(freeText);
  const lowerText = (freeText || '').toLowerCase();

  for (const dept of DEPARTMENTS) {
    let textPts = 0;
    for (const kw of dept.keywords) {
      if (lowerText.includes(kw)) {
        textPts += 3;
      } else if (tokens.includes(SYNONYMS[kw] || kw)) {
        textPts += 2;
      }
    }
    if (lowerText.includes(dept.name.toLowerCase())) {
      textPts += 5;
    }
    scores.set(dept.id, (scores.get(dept.id) || 0) + textPts);
  }

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const topScore = ranked[0]?.[1] || 0;

  // Sensible default if nothing matched at all
  const primary = topScore > 0 ? ranked[0][0] : 'counselling-wellbeing';
  const alsoRelevant = ranked
    .slice(1)
    .filter(([, s]) => s > 0)
    .slice(0, 2)
    .map(([id]) => id);

  let urgency = 'low';
  if (
    lowerText.includes('tomorrow') ||
    lowerText.includes('today') ||
    lowerText.includes('urgent') ||
    lowerText.includes('panic') ||
    lowerText.includes('cannot cope') ||
    lowerText.includes("can't cope") ||
    cards.length >= 3
  ) {
    urgency = 'high';
  } else if (cards.length >= 1 || tokens.length >= 3) {
    urgency = 'medium';
  }

  const primaryDept = DEPT_BY_ID.get(primary);
  const selectedText = cards.length > 0 ? cards.join(', ').toLowerCase() : 'what you shared';

  return {
    primary,
    also_relevant: alsoRelevant,
    reason: `${primaryDept.name} is a helpful starting point for ${selectedText}, and can coordinate with other teams if needed.`,
    urgency,
    confidence: topScore >= 5 ? 0.65 : 0.42
  };
}
