import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Code2,
  Compass,
  Home,
  Leaf,
  MessageSquareText,
  Moon,
  RotateCcw,
  Sun
} from 'lucide-react';
import { fetchDepartments } from './api.js';
import HomeTab from './components/HomeTab.jsx';
import FindDepartmentTab from './components/FindDepartmentTab.jsx';
import DepartmentsTab from './components/DepartmentsTab.jsx';
import AskTab from './components/AskTab.jsx';
import ImmediateHelpView from './components/ImmediateHelpView.jsx';
import BookingView from './components/BookingView.jsx';
import WhileYouWaitView from './components/WhileYouWaitView.jsx';
import SafetyScreen from './components/SafetyScreen.jsx';
import JudgeViewPanel from './components/JudgeViewPanel.jsx';

const TABS = [
  { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { id: 'find', label: 'Find my department', mobileLabel: 'Find', icon: Compass },
  { id: 'departments', label: 'Departments', mobileLabel: 'Depts', icon: Building2 },
  { id: 'ask', label: 'Ask', mobileLabel: 'Ask', icon: MessageSquareText }
];

export default function App() {
  const [departments, setDepartments] = useState([]);
  const [loadError, setLoadError] = useState('');

  // Navigation & sub-views ('tab' | 'immediate' | 'booking' | 'wait')
  const [activeTab, setActiveTab] = useState('home');
  const [journeyView, setJourneyView] = useState('tab');
  const [selectedDeptId, setSelectedDeptId] = useState(null);
  const [highlightedDeptIds, setHighlightedDeptIds] = useState([]);

  // Strictly in-memory session state (never persisted to localStorage/disk)
  const [selectedCards, setSelectedCards] = useState([]);
  const [freeText, setFreeText] = useState('');
  const [matchResult, setMatchResult] = useState(null);
  const [askMessages, setAskMessages] = useState([]);
  const [postAudioMood, setPostAudioMood] = useState('');
  const [talkTiming, setTalkTiming] = useState('');
  const [booking, setBooking] = useState(null);
  const [crisisActive, setCrisisActive] = useState(false);

  // Extras: Judge view, Light/Dark theme
  const [judgeView, setJudgeView] = useState(false);
  const [debugLog, setDebugLog] = useState({
    lastMatch: null,
    lastAsk: null,
    lastSummary: null,
    lastCheckin: null
  });
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    fetchDepartments()
      .then((data) => {
        if (mounted) {
          setDepartments(data.departments || []);
        }
      })
      .catch((err) => {
        if (mounted) {
          setLoadError(err.message || 'Unable to load support departments.');
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const departmentsById = useMemo(
    () => new Map(departments.map((d) => [d.id, d])),
    [departments]
  );

  const activeDept =
    departmentsById.get(selectedDeptId) ||
    departmentsById.get(matchResult?.primary) ||
    departmentsById.get('counselling-wellbeing') ||
    departments[0] ||
    null;

  function restartDemo() {
    setActiveTab('home');
    setJourneyView('tab');
    setSelectedDeptId(null);
    setHighlightedDeptIds([]);
    setSelectedCards([]);
    setFreeText('');
    setMatchResult(null);
    setAskMessages([]);
    setPostAudioMood('');
    setTalkTiming('');
    setBooking(null);
    setCrisisActive(false);
    setDebugLog({
      lastMatch: null,
      lastAsk: null,
      lastSummary: null,
      lastCheckin: null
    });
  }

  function switchTab(tabId) {
    setActiveTab(tabId);
    setJourneyView('tab');
    if (tabId !== 'departments') {
      setSelectedDeptId(null);
    }
  }

  function openDepartmentPage(deptId) {
    setSelectedDeptId(deptId);
    setActiveTab('departments');
    setJourneyView('tab');
  }

  function openImmediateHelp(deptId) {
    if (deptId) setSelectedDeptId(deptId);
    setJourneyView('immediate');
  }

  function openBooking(deptId, timingOverride) {
    if (deptId) setSelectedDeptId(deptId);
    if (timingOverride) setTalkTiming(timingOverride);
    setJourneyView('booking');
  }

  function openWhileWaiting() {
    setJourneyView('wait');
  }

  function renderMainContent() {
    if (crisisActive) {
      return <SafetyScreen onRestart={restartDemo} />;
    }

    if (loadError) {
      return (
        <div className="card" role="alert">
          <strong>Could not load CampusEase data</strong>
          <p className="muted">{loadError}</p>
        </div>
      );
    }

    if (journeyView === 'immediate') {
      return (
        <ImmediateHelpView
          dept={activeDept}
          postAudioMood={postAudioMood}
          setPostAudioMood={setPostAudioMood}
          talkTiming={talkTiming}
          setTalkTiming={setTalkTiming}
          onBack={() => setJourneyView('tab')}
          onGoToBooking={(timing) => openBooking(activeDept?.id, timing)}
          onCrisisDetected={() => setCrisisActive(true)}
        />
      );
    }

    if (journeyView === 'booking') {
      return (
        <BookingView
          dept={activeDept}
          talkTiming={talkTiming}
          selectedCards={selectedCards}
          freeText={freeText}
          urgency={matchResult?.urgency || (postAudioMood === 'Heavier' ? 'high' : 'medium')}
          postAudioMood={postAudioMood}
          booking={booking}
          onConfirmBooking={(newBooking) => setBooking(newBooking)}
          onOpenWhileWaiting={openWhileWaiting}
          onBack={() => setJourneyView('immediate')}
          onCrisisDetected={() => setCrisisActive(true)}
          onDebugSummary={(data) => setDebugLog((prev) => ({ ...prev, lastSummary: data }))}
        />
      );
    }

    if (journeyView === 'wait') {
      return (
        <WhileYouWaitView
          dept={activeDept}
          booking={booking}
          setBooking={setBooking}
          urgency={matchResult?.urgency || 'medium'}
          onBack={() => switchTab('home')}
          onOpenImmediateHelp={() => openImmediateHelp(activeDept?.id)}
          onCrisisDetected={() => setCrisisActive(true)}
          onDebugCheckin={(data) => setDebugLog((prev) => ({ ...prev, lastCheckin: data }))}
        />
      );
    }

    if (activeTab === 'home') {
      return (
        <HomeTab
          onGetHelpNow={() => openImmediateHelp(matchResult?.primary || 'counselling-wellbeing')}
          onFindDepartment={() => switchTab('find')}
          onOpenDepartments={() => switchTab('departments')}
          booking={booking}
          onOpenWhileWaiting={openWhileWaiting}
        />
      );
    }

    if (activeTab === 'find') {
      return (
        <FindDepartmentTab
          departmentsById={departmentsById}
          selectedCards={selectedCards}
          setSelectedCards={setSelectedCards}
          freeText={freeText}
          setFreeText={setFreeText}
          matchResult={matchResult}
          setMatchResult={setMatchResult}
          onConfirmDepartment={(deptId) => openDepartmentPage(deptId)}
          onShowOtherDepartments={(altIds) => {
            setHighlightedDeptIds(altIds);
            setSelectedDeptId(null);
            setActiveTab('departments');
            setJourneyView('tab');
          }}
          onCrisisDetected={() => setCrisisActive(true)}
          onDebugMatch={(data) => setDebugLog((prev) => ({ ...prev, lastMatch: data }))}
        />
      );
    }

    if (activeTab === 'departments') {
      return (
        <DepartmentsTab
          departments={departments}
          selectedDeptId={selectedDeptId}
          highlightedIds={highlightedDeptIds}
          onSelectDept={(deptId) => setSelectedDeptId(deptId)}
          onClearSelectedDept={() => setSelectedDeptId(null)}
          onImmediateHelp={(deptId) => openImmediateHelp(deptId)}
          onBookAdvisor={(deptId) => openBooking(deptId, talkTiming || 'In 1-2 days')}
        />
      );
    }

    return (
      <AskTab
        messages={askMessages}
        setMessages={setAskMessages}
        onOpenDepartment={(deptId) => openDepartmentPage(deptId)}
        onCrisisDetected={() => setCrisisActive(true)}
        onDebugAsk={(data) => setDebugLog((prev) => ({ ...prev, lastAsk: data }))}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* Desktop Left Sidebar */}
      <aside className="desktop-sidebar" aria-label="Primary navigation">
        <div>
          <div className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">
              <Leaf size={20} />
            </span>
            <div>
              <p className="brand-title">CampusEase</p>
              <p className="brand-tagline">Support made easy, even while you wait.</p>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label="Main tabs">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isCurrent = !crisisActive && journeyView === 'tab' && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className="sidebar-tab-btn"
                  aria-current={isCurrent ? 'page' : undefined}
                  onClick={() => switchTab(tab.id)}
                >
                  <Icon size={19} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-utilities">
          <button
            type="button"
            className="btn-icon"
            style={{ justifyContent: 'flex-start' }}
            aria-pressed={judgeView}
            onClick={() => setJudgeView((v) => !v)}
          >
            <Code2 size={17} aria-hidden="true" />
            Judge view: {judgeView ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            className="btn-icon"
            style={{ justifyContent: 'flex-start' }}
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          >
            {theme === 'light' ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
            {theme === 'light' ? 'Dark mode' : 'Light mode'}
          </button>

          <button
            type="button"
            className="btn-icon"
            style={{ justifyContent: 'flex-start' }}
            onClick={restartDemo}
          >
            <RotateCcw size={17} aria-hidden="true" />
            Restart demo
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="mobile-header">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            <Leaf size={18} />
          </span>
          <div>
            <p className="brand-title">CampusEase</p>
            <p className="brand-tagline">Support made easy, even while you wait.</p>
          </div>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn-icon"
            aria-label="Toggle judge view"
            aria-pressed={judgeView}
            onClick={() => setJudgeView((v) => !v)}
          >
            <Code2 size={17} aria-hidden="true" />
            <span className="sr-only">Judge view</span>
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          >
            {theme === 'light' ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label="Restart demo"
            onClick={restartDemo}
          >
            <RotateCcw size={17} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content + Footer */}
      <div className="main-column">
        <main className="main-content" id="main-content">
          {renderMainContent()}
          {judgeView && <JudgeViewPanel debugLog={debugLog} />}
        </main>

        <footer className="app-footer">
          CampusEase prototype: all data is placeholder. AI suggestions are not professional advice.
        </footer>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation tabs">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isCurrent = !crisisActive && journeyView === 'tab' && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className="mobile-tab-btn"
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => switchTab(tab.id)}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{tab.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
