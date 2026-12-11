export const MAX_INPUT_CHARS = 1000;

export async function fetchDepartments() {
  const res = await fetch('/api/departments');
  if (!res.ok) throw new Error('Unable to load departments.');
  return res.json();
}

export async function postMatch({ cards, text }) {
  const res = await fetch('/api/match', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cards, text })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not match department.');
  return data;
}

export async function postAsk({ question }) {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not answer question.');
  return data;
}

export async function postSummary({ cards, text, urgency, mood, departmentName }) {
  const res = await fetch('/api/summary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cards, text, urgency, mood, departmentName })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not generate summary.');
  return data;
}

export async function postCheckin({ mood, departmentName, note }) {
  const res = await fetch('/api/checkin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mood, departmentName, note })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not submit check-in.');
  return data;
}
