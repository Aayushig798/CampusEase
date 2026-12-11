import React from 'react';
import { Phone, ShieldAlert, RotateCcw } from 'lucide-react';

export default function SafetyScreen({ onRestart }) {
  return (
    <section className="stack-lg" aria-labelledby="safety-heading">
      <div className="crisis-banner stack-md" role="alert" aria-live="assertive">
        <div className="row-wrap">
          <ShieldAlert size={28} aria-hidden="true" />
          <h1 id="safety-heading" className="page-title">
            You don&apos;t have to carry this alone right now
          </h1>
        </div>
        <p style={{ margin: 0 }}>
          It sounds like you may be going through a really painful or overwhelming moment. Your safety matters most—please
          reach out to a trained person right now rather than waiting for an appointment.
        </p>
      </div>

      <div className="card stack-md">
        <h2 className="section-title">Immediate 24/7 Support Lines</h2>

        <a href="tel:14416" className="btn btn-primary btn-lg btn-full">
          <Phone size={20} aria-hidden="true" />
          Call Tele-MANAS: 14416 (24x7 Free &amp; Confidential)
        </a>

        <a href="tel:112" className="btn btn-secondary btn-lg btn-full">
          <Phone size={20} aria-hidden="true" />
          Emergency Services: 112
        </a>

        <div className="card-soft stack-sm">
          <strong>Campus 24x7 On-Call Line (Placeholder)</strong>
          <p className="muted" style={{ margin: 0 }}>
            +91 000-000-2407 (Ext. 2407) — Campus Duty Welfare &amp; Security Team, available day and night.
          </p>
        </div>
      </div>

      <div className="card-soft stack-sm">
        <p className="muted" style={{ margin: 0 }}>
          Normal department matching has been paused so you can focus on immediate human support.
        </p>
        <div>
          <button type="button" className="btn btn-secondary" onClick={onRestart}>
            <RotateCcw size={18} aria-hidden="true" />
            Restart demo
          </button>
        </div>
      </div>
    </section>
  );
}
