import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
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
  const [bookingDeptId, setBookingDeptId] = useState(null);
  const [navHistory, setNavHistory] = useState([]);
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

  // Light/Dark theme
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
    departmentsById.get(bookingDeptId) ||
    departmentsById.get(selectedDeptId) ||
    departmentsById.get(matchResult?.primary) ||
    departmentsById.get('counselling-wellbeing') ||
    departments[0] ||
    null;

  const lastHistory = navHistory[navHistory.length - 1];
  const deptBackLabel =
    lastHistory?.activeTab === 'find'
      ? 'Back to Find my department'
      : lastHistory?.activeTab === 'ask'
        ? 'Back to Ask'
        : 'All 12 departments';

  function pushHistory() {
    setNavHistory((prev) => [
      ...prev,
      { activeTab, journeyView, selectedDeptId, bookingDeptId }
    ]);
  }

  function goBack() {
    setNavHistory((prev) => {
      if (prev.length === 0) {
        setJourneyView('tab');
        return prev;
      }
      const last = prev[prev.length - 1];
      setActiveTab(last.activeTab);
      setJourneyView(last.journeyView);
      setSelectedDeptId(last.selectedDeptId);
      setBookingDeptId(last.bookingDeptId);
      return prev.slice(0, -1);
    });
  }

  function restartDemo() {
    setActiveTab('home');
    setJourneyView('tab');
    setSelectedDeptId(null);
    setBookingDeptId(null);
    setNavHistory([]);
    setHighlightedDeptIds([]);
    setSelectedCards([]);
    setFreeText('');
    setMatchResult(null);
    setAskMessages([]);
    setPostAudioMood('');
    setTalkTiming('');
    setBooking(null);
    setCrisisActive(false);
  }

  function switchTab(tabId) {
    setActiveTab(tabId);
    setJourneyView('tab');
    setNavHistory([]);
    setBookingDeptId(null);
    if (tabId !== 'departments') {
      setSelectedDeptId(null);
    }
  }

  function openDepartmentPage(deptId) {
    pushHistory();
    setSelectedDeptId(deptId);
    setBookingDeptId(null);
    setActiveTab('departments');
    setJourneyView('tab');
  }

  function openImmediateHelp(deptId) {
    pushHistory();
    if (deptId) setBookingDeptId(deptId);
    setJourneyView('immediate');
  }

  function openBooking(deptId, timingOverride) {
    pushHistory();
    if (deptId) setBookingDeptId(deptId);
    if (timingOverride) setTalkTiming(timingOverride);
    setJourneyView('booking');
  }

  function openWhileWaiting() {
    pushHistory();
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
          onBack={goBack}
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
          onBack={goBack}
          onCrisisDetected={() => setCrisisActive(true)}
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
          onBack={goBack}
          onOpenImmediateHelp={() => openImmediateHelp(activeDept?.id)}
          onCrisisDetected={() => setCrisisActive(true)}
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
        />
      );
    }

    if (activeTab === 'departments') {
      return (
        <DepartmentsTab
          departments={departments}
          selectedDeptId={selectedDeptId}
          highlightedIds={highlightedDeptIds}
          backLabel={deptBackLabel}
          onSelectDept={(deptId) => openDepartmentPage(deptId)}
          onClearSelectedDept={goBack}
          onImmediateHelp={(deptId) => openImmediateHelp(deptId)}
          onBookAdvisor={(deptId) => openBooking(deptId, talkTiming || 'In 1-2 days')}
          onCrisisDetected={() => setCrisisActive(true)}
        />
      );
    }

    return (
      <AskTab
        messages={askMessages}
        setMessages={setAskMessages}
        onOpenDepartment={(deptId) => openDepartmentPage(deptId)}
        onCrisisDetected={() => setCrisisActive(true)}
      />
    );
  }

  return (
    <div className="viewport-backdrop">
      <div className="app-shell">
        {/* Desktop Left Sidebar */}
        <aside className="desktop-sidebar" aria-label="Primary navigation">
          <div>
            <div className="sidebar-brand-block">
              <span className="brand-ring" aria-hidden="true">
                <span className="brand-mark">
                  <Leaf size={26} />
                </span>
              </span>
              <p className="brand-title">CampusEase</p>
              <p className="brand-tagline">Support made easy, even while you wait.</p>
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

          <div className="sidebar-bottom">
            <div className="sidebar-network-box">
              <div className="sidebar-network-label">Campus Network</div>
              <div>12 support teams · 0-wait self-help ready</div>
            </div>

            <div className="sidebar-utilities">
              <button
                type="button"
                className="sidebar-util-btn"
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              >
                {theme === 'light' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
                {theme === 'light' ? 'Dark mode' : 'Light mode'}
              </button>

              <button
                type="button"
                className="sidebar-util-btn"
                onClick={restartDemo}
              >
                <RotateCcw size={16} aria-hidden="true" />
                Restart demo
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Header */}
        <header className="mobile-header">
          <div className="brand-lockup">
            <span className="brand-ring" aria-hidden="true">
              <span className="brand-mark">
                <Leaf size={18} />
              </span>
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

        {/* Main Content */}
        <div className="main-column">
          <main className="main-content" id="main-content">
            {renderMainContent()}
          </main>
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
    </div>
  );
}
