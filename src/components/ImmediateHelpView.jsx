import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  CheckSquare,
  MessageCircle,
  Pause,
  Phone,
  Play,
  RotateCcw,
  Volume2,
  Wallet,
  Wind
} from 'lucide-react';
import { MAX_INPUT_CHARS, postCheckin } from '../api.js';

const TOTAL_BREATHING_SECONDS = 300; // 5-minute simulated breathing audio

const EXTENSION_CHECKLIST = [
  'Check the exact deadline on your module page or exam timetable.',
  'Note if a 7-day self-certified coursework extension applies (1 per term without medical note).',
  'If an exam is within 5 days, prepare a brief Mitigating Circumstances note.',
  'Book a 24–48h Academic Advising slot or Student Health letter if you need supporting confirmation.'
];

function formatClock(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function ImmediateHelpView({
  dept,
  postAudioMood,
  setPostAudioMood,
  talkTiming,
  setTalkTiming,
  onBack,
  onGoToBooking,
  onCrisisDetected
}) {
  const orderedTools = dept?.immediateTools || [
    'breathing',
    'extension-checklist',
    'money-help',
    'peer-chat',
    'emergency'
  ];

  const [activeTool, setActiveTool] = useState(orderedTools[0] || 'breathing');
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioCompleted, setAudioCompleted] = useState(false);
  const [completedTools, setCompletedTools] = useState({});
  const [selectedMoneyOption, setSelectedMoneyOption] = useState('');
  const [checkedSteps, setCheckedSteps] = useState([]);
  const [peerInput, setPeerInput] = useState('');
  const [peerMessages, setPeerMessages] = useState([
    {
      sender: 'peer',
      text: "Hi, I'm Sam (trained student peer listener, prototype). No pressure to fix anything right now—what's feeling loudest today?"
    }
  ]);

  function markToolCompleted(toolId) {
    setCompletedTools((prev) => ({ ...prev, [toolId]: true }));
  }

  useEffect(() => {
    if (!isPlaying) return undefined;
    const id = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= TOTAL_BREATHING_SECONDS) {
          setIsPlaying(false);
          setAudioCompleted(true);
          markToolCompleted('breathing');
          return TOTAL_BREATHING_SECONDS;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isPlaying]);

  const cyclePos = elapsed % 12;
  const breathPhase = !isPlaying
    ? 'Ready'
    : cyclePos < 4
      ? 'Breathe in (4s)'
      : cyclePos < 7
        ? 'Hold gently (3s)'
        : 'Breathe out (5s)';
  const orbClass = !isPlaying
    ? ''
    : cyclePos < 4
      ? 'inhale'
      : cyclePos < 7
        ? 'hold'
        : 'exhale';

  function finishBreathingNow() {
    setIsPlaying(false);
    setAudioCompleted(true);
    markToolCompleted('breathing');
  }

  function resetBreathing() {
    setIsPlaying(false);
    setElapsed(0);
    setAudioCompleted(false);
    setCompletedTools((prev) => ({ ...prev, breathing: false }));
  }

  function toggleChecklist(idx) {
    setCheckedSteps((prev) => {
      const next = prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx];
      if (next.length === EXTENSION_CHECKLIST.length) {
        markToolCompleted('extension-checklist');
      }
      return next;
    });
  }

  async function handlePeerSend(e) {
    e.preventDefault();
    const clean = peerInput.trim();
    if (!clean) return;
    // Run safety check on peer chat input via checkin endpoint so crisis language triggers Safety screen
    try {
      const check = await postCheckin({
        mood: postAudioMood || 'Same',
        departmentName: dept?.name,
        note: clean
      });
      if (check.crisis) {
        onCrisisDetected();
        return;
      }
    } catch {
      // Keep prototype chat smooth if offline
    }

    setPeerMessages((prev) => [
      ...prev,
      { sender: 'student', text: clean },
      {
        sender: 'peer',
        text: 'Thank you for sharing that here. Carrying all of that at once is a lot—would you like to look at a 24–48h advisor slot or keep using the checklists?'
      }
    ]);
    setPeerInput('');
    markToolCompleted('peer-chat');
  }

  const toolMeta = {
    breathing: { label: '5-min Calm Audio', icon: Wind },
    'extension-checklist': { label: 'Extension Checklist', icon: CheckSquare },
    'money-help': { label: 'Money-Help Options', icon: Wallet },
    'peer-chat': { label: 'Anonymous Peer Chat', icon: MessageCircle },
    emergency: { label: 'Emergency Contacts', icon: Phone }
  };

  return (
    <section className="stack-lg" aria-labelledby="immediate-heading">
      <div>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" />
          Back
        </button>
      </div>

      <div className="stack-sm">
        <span className="badge badge-low" style={{ alignSelf: 'flex-start' }}>
          0 wait · Available right now
        </span>
        <h1 id="immediate-heading" className="page-title">
          Immediate help{dept ? ` — ${dept.name}` : ''}
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          Even when an ongoing appointment takes weeks, you can take a breath and start practical steps today.
        </p>
      </div>

      <div className="row-wrap" role="tablist" aria-label="Immediate support tools">
        {orderedTools.map((toolId) => {
          const meta = toolMeta[toolId];
          if (!meta) return null;
          const Icon = meta.icon;
          const selected = activeTool === toolId;
          return (
            <button
              key={toolId}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`btn ${selected ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTool(toolId)}
            >
              <Icon size={17} aria-hidden="true" />
              {meta.label}
            </button>
          );
        })}
      </div>

      {activeTool === 'breathing' && (
        <div className="card stack-md" role="tabpanel" aria-label="5-minute calm breathing audio">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <div className="row-wrap">
              <Volume2 size={20} aria-hidden="true" />
              <h2 className="section-title">5-Minute Calm Breathing Audio (Simulated)</h2>
            </div>
            <span className="muted" style={{ fontWeight: 700 }}>
              {formatClock(elapsed)} / {formatClock(TOTAL_BREATHING_SECONDS)}
            </span>
          </div>

          <div className="breathing-box">
            <div className={`breathing-orb ${orbClass}`} aria-live="polite">
              <span>{breathPhase}</span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-fill"
                style={{ width: `${Math.round((elapsed / TOTAL_BREATHING_SECONDS) * 100)}%` }}
              />
            </div>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIsPlaying((p) => !p)}
              >
                {isPlaying ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                {isPlaying ? 'Pause audio' : elapsed > 0 ? 'Resume audio' : 'Play 5-min calm audio'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={resetBreathing}>
                <RotateCcw size={18} aria-hidden="true" />
                Reset
              </button>
              <button type="button" className="btn btn-soft" onClick={finishBreathingNow}>
                Finish &amp; check in
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTool === 'extension-checklist' && (
        <div className="card stack-md" role="tabpanel" aria-label="Extension request checklist">
          <h2 className="section-title">Extension Request Checklist</h2>
          <p className="muted" style={{ margin: 0 }}>
            Tick off what you already have—Academic Advising can help you finish the rest.
          </p>
          <div className="stack-sm">
            {EXTENSION_CHECKLIST.map((step, idx) => {
              const checked = checkedSteps.includes(idx);
              return (
                <label key={step} className="consent-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecklist(idx)}
                  />
                  <span style={{ textDecoration: checked ? 'line-through' : 'none' }}>{step}</span>
                </label>
              );
            })}
          </div>
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '0.9rem' }}>
              {checkedSteps.length} of {EXTENSION_CHECKLIST.length} steps checked
            </span>
            <button
              type="button"
              className="btn btn-primary"
              disabled={checkedSteps.length === 0}
              onClick={() => markToolCompleted('extension-checklist')}
            >
              Done with checklist
            </button>
          </div>
        </div>
      )}

      {activeTool === 'money-help' && (
        <div className="card stack-md" role="tabpanel" aria-label="Money-help options">
          <h2 className="section-title">Money-Help Options</h2>
          <p className="muted" style={{ margin: 0 }}>
            Select an option you&apos;d like to explore or accept to continue.
          </p>
          <div className="stack-sm">
            {[
              {
                id: 'instalment',
                title: '1. 3- or 4-Part Fee Instalment Plan',
                desc: 'Zero surcharge. Requesting a plan immediately places a 14-day hold on late fees and keeps exam access open.'
              },
              {
                id: 'hardship',
                title: '2. Emergency Hardship Grant (Non-repayable)',
                desc: '₹5,000–₹25,000 for essential rent, food, or sudden bills, reviewed in 48h for urgent cases.'
              },
              {
                id: 'bridge',
                title: '3. 48-Hour Short-Term Bridge Loan',
                desc: 'Interest-free short loan if a scholarship or family transfer is delayed.'
              }
            ].map((opt) => {
              const chosen = selectedMoneyOption === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className="card-soft stack-sm"
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    borderColor: chosen ? 'var(--gold)' : 'var(--border)',
                    borderWidth: chosen ? '2px' : '1px'
                  }}
                  aria-pressed={chosen}
                  onClick={() => {
                    setSelectedMoneyOption(opt.id);
                    markToolCompleted('money-help');
                  }}
                >
                  <strong>{opt.title}</strong>
                  <span className="muted" style={{ margin: 0 }}>
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTool === 'peer-chat' && (
        <div className="card stack-md" role="tabpanel" aria-label="Anonymous peer chat">
          <h2 className="section-title">Anonymous Peer Chat (Prototype)</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            Simulated Student Union peer-listener space. Nothing typed here is saved after this session.
          </p>
          <div className="stack-sm" style={{ maxHeight: '220px', overflowY: 'auto' }}>
            {peerMessages.map((msg, i) => (
              <div
                key={i}
                className={msg.sender === 'peer' ? 'card-soft' : 'card'}
                style={{ padding: '12px 14px' }}
              >
                <strong style={{ fontSize: '0.85rem' }}>
                  {msg.sender === 'peer' ? 'Peer Listener' : 'You'}
                </strong>
                <p style={{ margin: '4px 0 0' }}>{msg.text}</p>
              </div>
            ))}
          </div>
          <form className="row-wrap" onSubmit={handlePeerSend}>
            <label htmlFor="peer-chat-input" className="sr-only">
              Message peer listener
            </label>
            <input
              id="peer-chat-input"
              type="text"
              className="text-input"
              style={{ flex: 1 }}
              maxLength={MAX_INPUT_CHARS}
              value={peerInput}
              onChange={(e) => setPeerInput(e.target.value)}
              placeholder="Write a short message (not saved)..."
            />
            <button type="submit" className="btn btn-primary" disabled={!peerInput.trim()}>
              Send
            </button>
          </form>
        </div>
      )}

      {activeTool === 'emergency' && (
        <div className="card stack-md" role="tabpanel" aria-label="Emergency contacts">
          <h2 className="section-title">Emergency &amp; 24x7 Contacts</h2>
          <div className="stack-sm">
            <a
              href="tel:14416"
              className="btn btn-primary btn-full"
              onClick={() => markToolCompleted('emergency')}
            >
              <Phone size={18} aria-hidden="true" />
              Tele-MANAS Mental Health Line: 14416
            </a>
            <a
              href="tel:112"
              className="btn btn-secondary btn-full"
              onClick={() => markToolCompleted('emergency')}
            >
              <Phone size={18} aria-hidden="true" />
              National Emergency: 112
            </a>
            <div className="card-soft">
              <strong>Campus 24x7 On-Call Line:</strong> +91 000-000-2407 (Ext. 2407)
            </div>
            <div>
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => markToolCompleted('emergency')}
              >
                I&apos;ve noted these contacts — continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-activity check-in: shown ONLY on the specific tool that the user completed */}
      {completedTools[activeTool] && (
        <div className="card stack-md" aria-labelledby="feeling-now-heading" aria-live="polite">
        <div className="stack-sm">
          <h2 id="feeling-now-heading" className="section-title">
            {activeTool === 'breathing' && audioCompleted
              ? 'You finished the breathing pause. How are you feeling now?'
              : 'How are you feeling now?'}
          </h2>
          <div className="row-wrap" role="group" aria-label="Post-audio mood">
            {['Better', 'Same', 'Heavier'].map((mood) => (
              <button
                key={mood}
                type="button"
                className="choice-card"
                aria-pressed={postAudioMood === mood}
                onClick={() => setPostAudioMood(mood)}
              >
                {mood}
              </button>
            ))}
          </div>
        </div>

        {postAudioMood === 'Heavier' && (
          <div className="card-soft stack-sm" role="status">
            <strong>Things still feel heavy—let&apos;s get you to a real person sooner.</strong>
            <p className="muted" style={{ margin: 0 }}>
              You don&apos;t have to wait 3 weeks. Picking &ldquo;Now&rdquo; below opens same-day triage slots.
            </p>
          </div>
        )}

        <div className="stack-sm">
          <h3 style={{ fontSize: '1.05rem' }}>How soon do you want to talk to someone?</h3>
          <div className="row-wrap" role="group" aria-label="Preferred timing to talk to someone">
            {[
              { id: 'Now', label: 'Now (today slots)' },
              { id: 'In 1-2 days', label: 'In 1-2 days (24-48h slots)' },
              { id: 'Just looking', label: 'Just looking' }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="choice-card"
                aria-pressed={talkTiming === opt.id}
                onClick={() => setTalkTiming(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {(talkTiming === 'Now' || talkTiming === 'In 1-2 days') && (
          <div>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-full"
              onClick={() => onGoToBooking(talkTiming)}
            >
              <CalendarPlus size={18} aria-hidden="true" />
              See {talkTiming === 'Now' ? "today's" : '24–48 hour'} advisor slots
            </button>
          </div>
        )}

        {talkTiming === 'Just looking' && (
          <p className="muted" style={{ margin: 0 }}>
            No rush at all. Stay with these 0-wait tools as long as you like, or explore any department anytime.
          </p>
        )}
        </div>
      )}
    </section>
  );
}
