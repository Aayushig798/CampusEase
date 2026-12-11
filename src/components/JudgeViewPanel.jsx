import React from 'react';
import { Code2 } from 'lucide-react';

export default function JudgeViewPanel({ debugLog }) {
  if (!debugLog) return null;

  return (
    <aside className="judge-panel stack-md" aria-label="Judge view AI inspection">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <div className="row-wrap">
          <Code2 size={20} aria-hidden="true" />
          <strong>Judge View — Behind the Scenes</strong>
        </div>
        <span className="muted" style={{ fontSize: '0.85rem' }}>
          In-memory session inspection only (nothing logged to disk)
        </span>
      </div>

      {!debugLog.lastMatch && !debugLog.lastAsk && !debugLog.lastSummary && !debugLog.lastCheckin ? (
        <p className="muted" style={{ margin: 0 }}>
          Run &ldquo;Find my department&rdquo;, &ldquo;Ask&rdquo;, Booking summary, or Day 2 check-in to inspect raw JSON
          responses, retrieved policy chunks, and confidence scores here.
        </p>
      ) : null}

      {debugLog.lastMatch && (
        <div className="stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <strong>1. /api/match</strong>
            <span className="badge badge-low">
              Source: {debugLog.lastMatch.debug?.source} | Model: {debugLog.lastMatch.debug?.model} | Confidence:{' '}
              {typeof debugLog.lastMatch.confidence === 'number'
                ? debugLog.lastMatch.confidence.toFixed(2)
                : 'N/A'}
            </span>
          </div>
          <pre className="judge-pre">{JSON.stringify(debugLog.lastMatch, null, 2)}</pre>
        </div>
      )}

      {debugLog.lastAsk && (
        <div className="stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <strong>2. /api/ask (Retrieved Policy Chunks &amp; Answer)</strong>
            <span className="badge badge-low">
              Source: {debugLog.lastAsk.debug?.source} | Model: {debugLog.lastAsk.debug?.model}
            </span>
          </div>
          {debugLog.lastAsk.retrievedChunks?.length > 0 && (
            <div className="stack-sm">
              <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>Top 3 Retrieved Chunks Passed as Context:</span>
              {debugLog.lastAsk.retrievedChunks.map((chunk, idx) => (
                <div key={chunk.id} className="judge-pre">
                  <strong>
                    #{idx + 1} [{chunk.departmentName} — {chunk.policyTitle}] (score: {chunk.score})
                  </strong>
                  <div>{chunk.text}</div>
                </div>
              ))}
            </div>
          )}
          <pre className="judge-pre">{JSON.stringify(debugLog.lastAsk.debug?.rawAnswer || debugLog.lastAsk, null, 2)}</pre>
        </div>
      )}

      {debugLog.lastSummary && (
        <div className="stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <strong>3. /api/summary</strong>
            <span className="badge badge-low">
              Source: {debugLog.lastSummary.debug?.source} | Model: {debugLog.lastSummary.debug?.model}
            </span>
          </div>
          <pre className="judge-pre">{JSON.stringify(debugLog.lastSummary, null, 2)}</pre>
        </div>
      )}

      {debugLog.lastCheckin && (
        <div className="stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <strong>4. /api/checkin</strong>
            <span className="badge badge-low">
              Source: {debugLog.lastCheckin.debug?.source} | Model: {debugLog.lastCheckin.debug?.model}
            </span>
          </div>
          <pre className="judge-pre">{JSON.stringify(debugLog.lastCheckin, null, 2)}</pre>
        </div>
      )}
    </aside>
  );
}
