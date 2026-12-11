import React, { useState } from 'react';
import { Send, BookOpen, AlertCircle } from 'lucide-react';
import { MAX_INPUT_CHARS, postAsk } from '../api.js';

const EXAMPLE_QUESTIONS = [
  'How do I apply for an exam extension or mitigating circumstances?',
  'Can I split my tuition fees into instalments or get hardship support?',
  'Is what I tell a campus counsellor kept confidential?',
  'How do I request disability or exam adjustments?'
];

export default function AskTab({
  messages,
  setMessages,
  onOpenDepartment,
  onCrisisDetected,
  onDebugAsk
}) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submitQuestion(textToAsk) {
    const clean = textToAsk.trim();
    if (!clean || loading) return;

    setError('');
    setLoading(true);
    try {
      const data = await postAsk({ question: clean });
      onDebugAsk(data);
      if (data.crisis) {
        onCrisisDetected();
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          question: clean,
          answer: data.answer,
          source: data.source
        }
      ]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Unable to check policies right now.');
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  return (
    <section className="stack-lg" aria-labelledby="ask-heading">
      <div className="stack-sm">
        <h1 id="ask-heading" className="page-title">
          Ask about policies
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          Looking for something specific? Ask here—answers come strictly from the 12 departments&apos; published policies.
        </p>
      </div>

      <div className="card stack-md">
        <div className="stack-sm">
          <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Try a quick question:</span>
          <div className="row-wrap">
            {EXAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                className="btn btn-soft"
                style={{ textAlign: 'left', justifyContent: 'flex-start' }}
                disabled={loading}
                onClick={() => submitQuestion(q)}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <form className="stack-sm" onSubmit={handleFormSubmit}>
          <label htmlFor="ask-input" className="field-label">
            Looking for something specific? Ask here
          </label>
          <textarea
            id="ask-input"
            className="text-area"
            style={{ minHeight: '80px' }}
            maxLength={MAX_INPUT_CHARS}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about extensions, fee instalments, confidentiality, room transfers, or exam adjustments..."
          />
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span className="char-counter" style={{ marginTop: 0 }}>
              {question.length} / {MAX_INPUT_CHARS}
            </span>
            <button type="submit" className="btn btn-primary" disabled={loading || !question.trim()}>
              <Send size={18} aria-hidden="true" />
              {loading ? 'Checking policies...' : 'Ask'}
            </button>
          </div>
        </form>

        {error && (
          <div className="card-soft row-wrap" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {messages.length > 0 && (
        <div className="stack-md" aria-live="polite" aria-label="Policy answers">
          {messages.map((item) => (
            <article key={item.id} className="card stack-sm">
              <div className="muted" style={{ fontSize: '0.92rem', fontWeight: 700 }}>
                You asked: &ldquo;{item.question}&rdquo;
              </div>
              <p style={{ margin: 0 }}>{item.answer}</p>
              {item.source && (
                <div>
                  <button
                    type="button"
                    className="source-chip"
                    onClick={() =>
                      item.source.departmentId && onOpenDepartment(item.source.departmentId)
                    }
                  >
                    <BookOpen size={16} aria-hidden="true" />
                    Source: {item.source.policy}, {item.source.department}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
