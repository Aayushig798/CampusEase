import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Clock,
  HeartHandshake,
  Mail,
  MapPin,
  Phone,
  Search
} from 'lucide-react';

function DepartmentDetail({ dept, onBack, onImmediateHelp, onBookAdvisor }) {
  const [openPolicyId, setOpenPolicyId] = useState(dept.policies[0]?.id || null);

  function togglePolicy(id) {
    setOpenPolicyId((prev) => (prev === id ? null : id));
  }

  return (
    <section className="stack-lg" aria-labelledby="dept-detail-heading">
      <div>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" />
          All 12 departments
        </button>
      </div>

      <div className="card stack-md">
        <div className="stack-sm">
          <span className="badge badge-low" style={{ alignSelf: 'flex-start' }}>
            <Clock size={14} aria-hidden="true" />
            {dept.waitTime}
          </span>
          <h1 id="dept-detail-heading" className="page-title">
            {dept.name}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            {dept.shortDescription}
          </p>
        </div>

        <div className="row-wrap">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => onImmediateHelp(dept.id)}>
            <HeartHandshake size={18} aria-hidden="true" />
            Immediate help (0 wait)
          </button>
          <button type="button" className="btn btn-soft btn-lg" onClick={() => onBookAdvisor(dept.id)}>
            <CalendarPlus size={18} aria-hidden="true" />
            Book an advisor
          </button>
        </div>
      </div>

      <div className="card stack-sm">
        <h2 className="section-title">What we help with</h2>
        <ul style={{ margin: 0, paddingLeft: '20px' }} className="stack-sm">
          {dept.whatWeHelpWith.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="card stack-md">
        <h2 className="section-title">Key policies</h2>
        <div className="stack-sm">
          {dept.policies.map((policy) => {
            const expanded = openPolicyId === policy.id;
            return (
              <div key={policy.id} className="accordion-item">
                <button
                  type="button"
                  className="accordion-trigger"
                  aria-expanded={expanded}
                  aria-controls={`policy-panel-${policy.id}`}
                  onClick={() => togglePolicy(policy.id)}
                >
                  <span>{policy.title}</span>
                  {expanded ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
                </button>
                {expanded && (
                  <div id={`policy-panel-${policy.id}`} className="accordion-panel stack-sm">
                    <p style={{ margin: '12px 0 0', fontWeight: 700 }}>{policy.summary}</p>
                    <p className="muted" style={{ margin: 0 }}>
                      {policy.fullText}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="card stack-sm">
        <h2 className="section-title">What to expect at the first session</h2>
        <p style={{ margin: 0 }}>{dept.whatToExpect}</p>
      </div>

      <div className="card stack-sm">
        <h2 className="section-title">Opening hours &amp; contacts</h2>
        <div className="stack-sm">
          <div className="row-wrap">
            <Clock size={18} aria-hidden="true" />
            <span>
              <strong>Hours:</strong> {dept.openingHours}
            </span>
          </div>
          <div className="row-wrap">
            <MapPin size={18} aria-hidden="true" />
            <span>
              <strong>Location:</strong> {dept.contacts.location} · Walk-ins: {dept.contacts.walkInHours}
            </span>
          </div>
          <div className="row-wrap">
            <Mail size={18} aria-hidden="true" />
            <span>{dept.contacts.email}</span>
          </div>
          <div className="row-wrap">
            <Phone size={18} aria-hidden="true" />
            <span>{dept.contacts.phone}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function DepartmentsTab({
  departments,
  selectedDeptId,
  highlightedIds = [],
  onSelectDept,
  onClearSelectedDept,
  onImmediateHelp,
  onBookAdvisor
}) {
  const [query, setQuery] = useState('');
  const [previewId, setPreviewId] = useState(null);

  const selectedDept = selectedDeptId ? departments.find((d) => d.id === selectedDeptId) : null;
  if (selectedDept) {
    return (
      <DepartmentDetail
        dept={selectedDept}
        onBack={onClearSelectedDept}
        onImmediateHelp={onImmediateHelp}
        onBookAdvisor={onBookAdvisor}
      />
    );
  }

  const q = query.trim().toLowerCase();
  const filtered = departments.filter((dept) => {
    if (!q) return true;
    const haystack = [
      dept.name,
      dept.shortDescription,
      ...dept.whatWeHelpWith,
      ...dept.policies.map((p) => `${p.title} ${p.summary}`),
      ...dept.keywords
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  // Sort highlighted (also_relevant) departments gently to top when no search query
  const sorted = [...filtered].sort((a, b) => {
    if (q) return 0;
    const aHi = highlightedIds.includes(a.id) ? 0 : 1;
    const bHi = highlightedIds.includes(b.id) ? 0 : 1;
    return aHi - bHi;
  });

  const previewDept = sorted.find((d) => d.id === previewId) || sorted[0] || null;

  return (
    <section className="stack-lg" aria-labelledby="depts-heading">
      <div className="card stack-md">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <div className="eyebrow">Directory</div>
            <h1 id="depts-heading" className="page-title">
              Results ({sorted.length})
            </h1>
          </div>
          <span className="badge badge-low">All 12 support teams</span>
        </div>

        <div>
          <label htmlFor="dept-search" className="sr-only">
            Search departments or support topics
          </label>
          <div style={{ position: 'relative' }}>
            <Search
              size={18}
              aria-hidden="true"
              style={{ position: 'absolute', left: '16px', top: '14px', opacity: 0.65 }}
            />
            <input
              id="dept-search"
              type="search"
              className="text-input"
              style={{ paddingLeft: '44px' }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search: extension, fee instalment, sleep, visa, laptop..."
            />
          </div>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="card-soft">
          <p style={{ margin: 0 }}>
            No departments matched &ldquo;{query}&rdquo;. Try clearing your search or using &ldquo;Find my department&rdquo;.
          </p>
        </div>
      ) : (
        <div className="split-grid">
          <div className="ticket-list">
            {sorted.map((dept) => {
              const isSuggested = highlightedIds.includes(dept.id);
              const isPreview = previewDept?.id === dept.id;
              return (
                <article
                  key={dept.id}
                  className={`ticket-card ${isPreview ? 'active-ticket' : ''}`}
                  onMouseEnter={() => setPreviewId(dept.id)}
                >
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <h2 className="section-title">{dept.name}</h2>
                    {isSuggested ? (
                      <span className="badge badge-gold">Also relevant</span>
                    ) : (
                      <span className="badge badge-low">{dept.policies.length} policies</span>
                    )}
                  </div>
                  <p className="muted" style={{ margin: 0, fontSize: '0.94rem' }}>
                    {dept.shortDescription}
                  </p>
                  <hr className="ticket-divider" />
                  <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                    <span className="muted" style={{ fontSize: '0.86rem' }}>
                      <strong>Wait:</strong> {dept.waitTime}
                    </span>
                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => onSelectDept(dept.id)}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => onBookAdvisor(dept.id)}
                      >
                        Book now
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {previewDept && (
            <aside className="panel-dark stack-md" style={{ position: 'sticky', top: '20px' }} aria-label="Department quick preview">
              <div className="stack-sm">
                <span className="badge badge-gold" style={{ alignSelf: 'flex-start' }}>
                  Quick Overview
                </span>
                <h2 className="section-title" style={{ fontSize: '1.3rem' }}>
                  {previewDept.name}
                </h2>
                <p className="muted" style={{ margin: 0 }}>
                  {previewDept.whatToExpect}
                </p>
              </div>

              <div className="stack-sm" style={{ fontSize: '0.92rem' }}>
                <div>
                  <strong>Hours:</strong> {previewDept.openingHours}
                </div>
                <div>
                  <strong>Location:</strong> {previewDept.contacts.location}
                </div>
                <div>
                  <strong>Walk-ins:</strong> {previewDept.contacts.walkInHours}
                </div>
                <div>
                  <strong>Advisor:</strong> {previewDept.advisors[0]?.name}
                </div>
              </div>

              <div className="stack-sm">
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  onClick={() => onSelectDept(previewDept.id)}
                >
                  Open full policies &amp; details
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-full"
                  onClick={() => onImmediateHelp(previewDept.id)}
                >
                  Immediate help (0 wait)
                </button>
              </div>
            </aside>
          )}
        </div>
      )}
    </section>
  );
}
