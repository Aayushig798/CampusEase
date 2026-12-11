import React, { useState } from 'react';
import { CheckCircle2, Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import { MAX_INPUT_CHARS, postMatch } from '../api.js';

export const CONDITION_CARDS = [
  'Exam stress',
  'Money worries',
  'Feeling lonely',
  "Can't sleep",
  "Can't focus on studies",
  'Homesick/adjusting',
  'Accommodation problems',
  'Health issue',
  'Visa/admin problem',
  'Career worries'
];

export default function FindDepartmentTab({
  departmentsById,
  selectedCards,
  setSelectedCards,
  freeText,
  setFreeText,
  matchResult,
  setMatchResult,
  onConfirmDepartment,
  onShowOtherDepartments,
  onCrisisDetected,
  onDebugMatch
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function toggleCard(card) {
    setSelectedCards((prev) =>
      prev.includes(card) ? prev.filter((item) => item !== card) : [...prev, card]
    );
  }

  function fillRiyaExample() {
    setSelectedCards(['Exam stress', 'Money worries', "Can't sleep"]);
    setFreeText(
      "I'm in 2nd year with two exams next week and I'm really worried about paying the rest of my tuition fees on time."
    );
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (selectedCards.length === 0 && !freeText.trim()) {
      setError('Pick at least one card or write a few words so we can point you to the right team.');
      return;
    }

    setLoading(true);
    try {
      const data = await postMatch({ cards: selectedCards, text: freeText });
      onDebugMatch(data);
      if (data.crisis) {
        onCrisisDetected();
        return;
      }
      setMatchResult(data);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const primaryDept = matchResult ? departmentsById.get(matchResult.primary) : null;
  const alsoDepts = (matchResult?.also_relevant || [])
    .map((id) => departmentsById.get(id))
    .filter(Boolean);

  return (
    <section className="stack-lg" aria-labelledby="find-heading">
      <div className="stack-sm">
        <h1 id="find-heading" className="page-title">
          Find my department
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          Pick anything that fits today—no university jargon needed.
        </p>
      </div>

      <form className="card stack-md" onSubmit={handleSubmit}>
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 700 }}>What&apos;s weighing on you? (Select all that apply)</span>
          <button type="button" className="btn btn-secondary" onClick={fillRiyaExample}>
            Use Riya&apos;s example
          </button>
        </div>

        <div className="chip-grid" role="group" aria-label="Common student situations">
          {CONDITION_CARDS.map((card) => {
            const pressed = selectedCards.includes(card);
            return (
              <button
                key={card}
                type="button"
                className="choice-card"
                aria-pressed={pressed}
                onClick={() => toggleCard(card)}
              >
                <CheckCircle2
                  size={18}
                  aria-hidden="true"
                  style={{ opacity: pressed ? 1 : 0.35, flexShrink: 0 }}
                />
                <span>{card}</span>
              </button>
            );
          })}
        </div>

        <div>
          <label htmlFor="match-free-text" className="field-label">
            Anything else in your own words? (optional)
          </label>
          <textarea
            id="match-free-text"
            className="text-area"
            maxLength={MAX_INPUT_CHARS}
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            placeholder="E.g., I have exams next week, can't focus, and I'm worried about my fee instalment..."
          />
          <div className="char-counter">
            {freeText.length} / {MAX_INPUT_CHARS} characters
          </div>
        </div>

        {error && (
          <div className="card-soft row-wrap" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={loading}>
          <Sparkles size={18} aria-hidden="true" />
          {loading ? 'Finding the right team...' : 'Match me with a department'}
        </button>
      </form>

      {matchResult && primaryDept && (
        <div className="card stack-md" aria-live="polite" aria-label="Matched department result">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span className={`badge badge-${matchResult.urgency || 'medium'}`}>
              Urgency: {matchResult.urgency || 'medium'}
            </span>
            {matchResult.needsConfirmation && (
              <span className="badge badge-medium">Please confirm this match</span>
            )}
          </div>

          <div className="stack-sm">
            <h2 className="section-title">
              Based on what you told us, start with: {primaryDept.name}
            </h2>
            <p style={{ margin: 0 }}>{matchResult.reason}</p>
            {matchResult.needsConfirmation && (
              <p className="muted" style={{ margin: 0, fontSize: '0.92rem' }}>
                We want to be sure this fits—confirm below or explore other teams if something else feels closer.
              </p>
            )}
          </div>

          {alsoDepts.length > 0 && (
            <div className="stack-sm">
              <span className="muted" style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                Also relevant (you don&apos;t have to figure this out alone):
              </span>
              <div className="row-wrap">
                {alsoDepts.map((dept) => (
                  <button
                    key={dept.id}
                    type="button"
                    className="btn btn-soft"
                    onClick={() => onConfirmDepartment(dept.id)}
                  >
                    {dept.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => onConfirmDepartment(primaryDept.id)}
            >
              Yes, that&apos;s right <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              onClick={() => onShowOtherDepartments(alsoDepts.map((d) => d.id))}
            >
              Not sure, show other departments
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
