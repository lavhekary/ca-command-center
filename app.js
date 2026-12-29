(function () {
  'use strict';

  /* =========================================================
     CONSTANTS & OFFICIAL ICAI CA FOUNDATION SYLLABUS
     ========================================================= */
  const STORAGE_KEY = 'ca_foundation_ypt_v1';
  const SCHEMA_VERSION = 1;
  const TARGET_MINUTES = 540; // 9.00 hours daily Iron Streak goal
  const DEFAULT_EXAM_DATE = '2027-06-20';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 92; // r=92 in SVG viewBox

  const PAPERS = [
    {
      code: 'P1',
      name: 'Paper 1: Accounting',
      shortName: 'Accounting',
      isMcq: false,
      chapters: [
        'Theoretical Framework',
        'Accounting Process',
        'Bank Reconciliation Statement',
        'Inventories',
        'Depreciation and Amortisation',
        'Bills of Exchange and Promissory Notes',
        'Preparation of Final Accounts of Sole Proprietors',
        'Financial Statements of Not-for-Profit Organizations',
        'Accounts from Incomplete Records',
        'Partnership and LLP Accounts',
        'Company Accounts'
      ]
    },
    {
      code: 'P2',
      name: 'Paper 2: Business Laws',
      shortName: 'Business Laws',
      isMcq: false,
      chapters: [
        'Indian Regulatory Framework',
        'The Indian Contract Act, 1872',
        'The Sale of Goods Act, 1930',
        'The Indian Partnership Act, 1932',
        'The Limited Liability Partnership Act, 2008',
        'The Companies Act, 2013',
        'The Negotiable Instruments Act, 1881'
      ]
    },
    {
      code: 'P3',
      name: 'Paper 3: Quantitative Aptitude',
      shortName: 'Quant Aptitude',
      isMcq: true,
      chapters: [
        'Ratio and Proportion, Indices, Logarithms',
        'Equations',
        'Linear Inequalities',
        'Mathematics of Finance',
        'Permutations and Combinations',
        'Sequence and Series',
        'Sets, Relations and Functions',
        'Differential and Integral Calculus',
        'Number Series, Coding-Decoding and Odd Man Out',
        'Direction Tests',
        'Seating Arrangements',
        'Blood Relations',
        'Statistical Description of Data',
        'Measures of Central Tendency and Dispersion',
        'Probability',
        'Theoretical Distributions',
        'Correlation and Regression',
        'Index Numbers'
      ]
    },
    {
      code: 'P4',
      name: 'Paper 4: Business Economics',
      shortName: 'Economics',
      isMcq: true,
      chapters: [
        'Nature & Scope of Business Economics',
        'Theory of Demand and Supply',
        'Theory of Production and Cost',
        'Price Determination in Different Markets',
        'Determination of National Income',
        'Business Cycles',
        'Public Finance',
        'Money Market',
        'International Trade',
        'Indian Economy'
      ]
    }
  ];

  const ALL_CHAPTERS = [];
  const VALID_CHAPTER_IDS = new Set();
  PAPERS.forEach((paper) => {
    paper.chapters.forEach((title, idx) => {
      const id = `${paper.code.toLowerCase()}-${idx + 1}`;
      ALL_CHAPTERS.push({ id, paper: paper.code, num: idx + 1, title });
      VALID_CHAPTER_IDS.add(id);
    });
  });

  const TOTAL_CHECKBOXES = ALL_CHAPTERS.length * 4; // 46 * 4 = 184
  const VALID_MOCK_TYPES = new Set(['ICAI MTP', 'ICAI RTP', 'Past Paper', 'Test Series']);
  const VALID_PAPERS = new Set(['P1', 'P2', 'P3', 'P4']);
  const VALID_CONFIDENCE = new Set(['weak', 'moderate', 'ready']);
  const CHAPTER_STAGES = [
    { key: 'read1', label: '1st Read' },
    { key: 'rev1', label: 'Rev 1' },
    { key: 'rev2', label: 'Rev 2' },
    { key: 'rtp', label: 'RTP/MTP/PYQ' }
  ];

  /* =========================================================
     TIMEZONE-SAFE LOCAL DATE HELPERS
     ========================================================= */
  function getLocalDateKey(date) {
    const d = date instanceof Date ? date : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function isValidDateKey(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    const [y, m, d] = str.split('-').map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const probe = new Date(y, m - 1, d);
    return (
      probe.getFullYear() === y &&
      probe.getMonth() === m - 1 &&
      probe.getDate() === d
    );
  }

  function parseLocalDateKey(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }

  function addDays(dateKey, delta) {
    const dt = parseLocalDateKey(dateKey);
    dt.setDate(dt.getDate() + delta);
    return getLocalDateKey(dt);
  }

  function diffDays(fromKey, toKey) {
    const [y1, m1, d1] = fromKey.split('-').map(Number);
    const [y2, m2, d2] = toKey.split('-').map(Number);
    const utc1 = Date.UTC(y1, m1 - 1, d1);
    const utc2 = Date.UTC(y2, m2 - 1, d2);
    return Math.round((utc2 - utc1) / 86400000);
  }

  function formatDisplayDate(dateKey) {
    if (!isValidDateKey(dateKey)) return dateKey;
    const dt = parseLocalDateKey(dateKey);
    return dt.toLocaleDateString(undefined, {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function formatShortDate(dateKey) {
    if (!isValidDateKey(dateKey)) return dateKey;
    const dt = parseLocalDateKey(dateKey);
    return dt.toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
  }

  function formatDuration(mins) {
    const safe = Math.max(0, Math.round(Number(mins) || 0));
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }

  function formatCompactDuration(mins) {
    const safe = Math.max(0, Math.round(Number(mins) || 0));
    if (safe === 0) return '0m';
    const h = Math.floor(safe / 60);
    const m = safe % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function clampInt(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function round1(val) {
    return Math.round(val * 10) / 10;
  }

  function round2(val) {
    return Math.round(val * 100) / 100;
  }

  function isValidTimeStr(str) {
    return typeof str === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(str);
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `id_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* =========================================================
     DEFAULT STATE, VALIDATION & BULLETPROOF STORAGE
     ========================================================= */
  function createDefaultChapterEntry() {
    return { read1: false, rev1: false, rev2: false, rtp: false, confidence: 'moderate' };
  }

  function createDefaultState() {
    const syllabus = {};
    ALL_CHAPTERS.forEach((ch) => {
      syllabus[ch.id] = createDefaultChapterEntry();
    });
    return {
      schemaVersion: SCHEMA_VERSION,
      targetExamDate: DEFAULT_EXAM_DATE,
      logs: {},
      syllabus,
      mocks: [],
      settings: {
        morningReminderTime: '06:00',
        nightReminderTime: '22:00',
        remindersEnabled: false,
        lastMorningNotified: '',
        lastNightNotified: ''
      }
    };
  }

  function sanitizeLogEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const rawSubj = raw.subjects && typeof raw.subjects === 'object' ? raw.subjects : {};
    const subjects = {
      p1: clampInt(rawSubj.p1, 0, 1440, 0),
      p2: clampInt(rawSubj.p2, 0, 1440, 0),
      p3: clampInt(rawSubj.p3, 0, 1440, 0),
      p4: clampInt(rawSubj.p4, 0, 1440, 0)
    };
    const rawChk = raw.checklist && typeof raw.checklist === 'object' ? raw.checklist : {};
    const minutes = clampInt(raw.minutes, 0, 1440, 0);
    return {
      minutes,
      subjects,
      source: raw.source === 'ocr' ? 'ocr' : 'manual',
      checklist: {
        yptLocked: Boolean(rawChk.yptLocked),
        handwritten: Boolean(rawChk.handwritten),
        targetsSet: Boolean(rawChk.targetsSet)
      },
      note: typeof raw.note === 'string' ? raw.note.slice(0, 160) : '',
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt.slice(0, 40) : ''
    };
  }

  function sanitizeMockEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const date = isValidDateKey(raw.date) ? raw.date : getLocalDateKey();
    const paper = VALID_PAPERS.has(raw.paper) ? raw.paper : 'P1';
    const type = VALID_MOCK_TYPES.has(raw.type) ? raw.type : 'ICAI MTP';
    const maxMarks = Math.max(10, Math.min(200, Number(raw.maxMarks) || 100));
    const isMcq = paper === 'P3' || paper === 'P4';

    let correct = 0;
    let wrong = 0;
    let unattempted = 0;
    let rawMarks = 0;
    let finalScore = 0;

    if (isMcq) {
      correct = clampInt(raw.correct, 0, Math.floor(maxMarks), 0);
      wrong = clampInt(raw.wrong, 0, Math.max(0, Math.floor(maxMarks) - correct), 0);
      unattempted = Math.max(0, Math.floor(maxMarks) - correct - wrong);
      finalScore = Math.max(0, round2(correct - wrong * 0.25));
      rawMarks = finalScore;
    } else {
      const m = Number(raw.rawMarks);
      rawMarks = Number.isFinite(m) ? Math.min(maxMarks, Math.max(0, round2(m))) : 0;
      finalScore = rawMarks;
    }

    const percentage = maxMarks > 0 ? round1((finalScore / maxMarks) * 100) : 0;

    return {
      id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id.slice(0, 64) : generateId(),
      date,
      type,
      paper,
      maxMarks,
      correct,
      wrong,
      unattempted,
      rawMarks,
      finalScore,
      percentage,
      notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 160) : '',
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt.slice(0, 40) : new Date().toISOString()
    };
  }

  function sanitizeState(raw) {
    const clean = createDefaultState();
    if (!raw || typeof raw !== 'object') return clean;

    if (isValidDateKey(raw.targetExamDate)) {
      clean.targetExamDate = raw.targetExamDate;
    }

    if (raw.logs && typeof raw.logs === 'object') {
      Object.keys(raw.logs).forEach((dateKey) => {
        if (!isValidDateKey(dateKey)) return;
        const entry = sanitizeLogEntry(raw.logs[dateKey]);
        if (entry) clean.logs[dateKey] = entry;
      });
    }

    if (raw.syllabus && typeof raw.syllabus === 'object') {
      Object.keys(raw.syllabus).forEach((id) => {
        if (!VALID_CHAPTER_IDS.has(id)) return;
        const ch = raw.syllabus[id];
        if (!ch || typeof ch !== 'object') return;
        clean.syllabus[id] = {
          read1: Boolean(ch.read1),
          rev1: Boolean(ch.rev1),
          rev2: Boolean(ch.rev2),
          rtp: Boolean(ch.rtp),
          confidence: VALID_CONFIDENCE.has(ch.confidence) ? ch.confidence : 'moderate'
        };
      });
    }

    if (Array.isArray(raw.mocks)) {
      clean.mocks = raw.mocks
        .map(sanitizeMockEntry)
        .filter(Boolean)
        .slice(0, 500);
    }

    if (raw.settings && typeof raw.settings === 'object') {
      const s = raw.settings;
      if (isValidTimeStr(s.morningReminderTime)) clean.settings.morningReminderTime = s.morningReminderTime;
      if (isValidTimeStr(s.nightReminderTime)) clean.settings.nightReminderTime = s.nightReminderTime;
      clean.settings.remindersEnabled = Boolean(s.remindersEnabled);
      if (isValidDateKey(s.lastMorningNotified)) clean.settings.lastMorningNotified = s.lastMorningNotified;
      if (isValidDateKey(s.lastNightNotified)) clean.settings.lastNightNotified = s.lastNightNotified;
    }

    return clean;
  }

  let storageWarningShown = false;

  function loadState() {
    try {
      const serialized = window.localStorage.getItem(STORAGE_KEY);
      if (!serialized) return createDefaultState();
      const parsed = JSON.parse(serialized);
      return sanitizeState(parsed);
    } catch {
      storageWarningShown = true;
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      showToast('Could not save to localStorage (storage full or blocked). Export a backup!', 'crimson');
      return false;
    }
  }

  /* =========================================================
     RUNTIME STATE & DOM CACHE
     ========================================================= */
  let state = loadState();
  let todayKey = getLocalDateKey();
  let selectedLogDate = todayKey;
  let selectedHeatmapDate = todayKey;
  let activeView = 'ypt';
  let syllabusPaperFilter = 'ALL';
  let syllabusConfFilter = 'ALL';
  let syllabusSearchTerm = '';
  const openPapers = new Set(['P1']);
  let mockPaperFilter = 'ALL';
  let logInputMode = 'total'; // 'total' | 'split'
  let lastLogSource = 'manual';
  let ocrJobCounter = 0;
  let resetArmedTimer = null;
  let lastShareDataUrl = '';

  const dom = {};

  function cacheDom() {
    const ids = [
      'todayDateLabel', 'targetExamDate', 'daysLeftBadge', 'headerSyllabusPct', 'headerStreak',
      'exportBackupBtn', 'importBackupBtn', 'importBackupInput', 'openSettingsBtn',
      'logDatePrevBtn', 'logDateInput', 'logDateNextBtn', 'logDateTodayBtn', 'logDateLabel',
      'ocrEngineBadge', 'ocrOfflineBanner', 'ocrDropzone', 'yptFileInput', 'ocrDropzoneEmpty',
      'ocrPreviewWrap', 'ocrPreviewImg', 'ocrPreviewName', 'clearScreenshotBtn',
      'ocrProgressWrap', 'ocrProgressLabel', 'ocrProgressPct', 'ocrProgressFill',
      'ocrStatusWrap', 'ocrStatusBadge', 'ocrRawDetails', 'ocrRawText',
      'logModeBadge', 'studyLogForm', 'inputHours', 'inputMinutes',
      'subjP1', 'subjP2', 'subjP3', 'subjP4',
      'subjP1Fmt', 'subjP2Fmt', 'subjP3Fmt', 'subjP4Fmt',
      'clearSplitBtn', 'subjSumLabel', 'logNoteInput', 'saveLogBtn',
      'disciplineStatusPill', 'ringProgress', 'ringCenterTime', 'ringCenterHours',
      'ringRemainingBadge', 'disciplineProgressBar',
      'statCurrentStreak', 'statBestStreak', 'statTotalPassDays',
      'chkYptLocked', 'chkHandwritten', 'chkTargetsSet', 'checklistCountBadge',
      'syllabusOverallPct', 'syllabusOverallCount', 'syllabusOverallBar',
      'syllabusSearch', 'syllabusPaperFilter', 'syllabusConfidenceFilter',
      'expandAllPapersBtn', 'collapseAllPapersBtn', 'syllabusPapersContainer',
      'aggregateCard', 'aggregateOverallBadge', 'aggregateGrid', 'aggregateSummaryText', 'aggregatePctText',
      'mockForm', 'mockDate', 'mockType', 'mockPaper', 'mockMaxMarks',
      'subjectiveScoreGroup', 'mockRawMarks', 'mcqScoreGroup', 'mockCorrect', 'mockWrong',
      'mockUnattemptedDisplay', 'mockPenaltyDisplay', 'mockLivePreview',
      'mockPreviewScore', 'mockPreviewBadge', 'mockNotes', 'saveMockBtn',
      'mockFilterPills', 'mockHistoryContainer', 'mockEmptyState',
      'kpiAvg7', 'kpiAvg30', 'kpiTotalHours', 'kpiBestStreak',
      'heatmapRangeLabel', 'heatmapGrid', 'heatmapDetailCard', 'heatmapDetailDate',
      'heatmapDetailStatus', 'heatmapEditDayBtn', 'heatmapDetailTime',
      'heatmapDetailChecklist', 'heatmapDetailSubjects',
      'barChartScaleLabel', 'barChartTargetLine', 'barChartTargetLabel', 'barChartBars',
      'subjectDistContainer', 'generateShareCardBtn', 'downloadShareCardBtn', 'shareCardCanvas',
      'settingsModal', 'closeSettingsBtn', 'modalTargetExamDate', 'notifPermBadge',
      'morningReminderTime', 'nightReminderTime', 'remindersEnabledToggle',
      'enableNotifBtn', 'testNotifBtn', 'downloadIcsBtn',
      'modalExportBtn', 'modalImportBtn', 'resetDataBtn',
      'toastContainer'
    ];
    ids.forEach((id) => {
      dom[id] = document.getElementById(id);
    });
  }

  /* =========================================================
     TOAST NOTIFICATIONS
     ========================================================= */
  function showToast(message, tone) {
    if (!dom.toastContainer) return;
    const el = document.createElement('div');
    el.className = `toast ${tone ? `toast-${tone}` : ''}`;
    el.textContent = message;
    dom.toastContainer.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 180ms ease';
      window.setTimeout(() => el.remove(), 200);
    }, 3400);
  }

  /* =========================================================
     ANALYTICS / STREAK / SYLLABUS CALCULATIONS
     ========================================================= */
  function getLog(dateKey) {
    return (
      state.logs[dateKey] || {
        minutes: 0,
        subjects: { p1: 0, p2: 0, p3: 0, p4: 0 },
        source: 'manual',
        checklist: { yptLocked: false, handwritten: false, targetsSet: false },
        note: '',
        updatedAt: ''
      }
    );
  }

  function ensureLogMutable(dateKey) {
    if (!state.logs[dateKey]) {
      state.logs[dateKey] = {
        minutes: 0,
        subjects: { p1: 0, p2: 0, p3: 0, p4: 0 },
        source: 'manual',
        checklist: { yptLocked: false, handwritten: false, targetsSet: false },
        note: '',
        updatedAt: new Date().toISOString()
      };
    }
    return state.logs[dateKey];
  }

  function computeStreaks() {
    const passDates = Object.keys(state.logs)
      .filter((k) => isValidDateKey(k) && (state.logs[k].minutes || 0) >= TARGET_MINUTES)
      .sort();

    const totalPassDays = passDates.length;

    // Best streak across entire history
    let bestStreak = 0;
    let run = 0;
    for (let i = 0; i < passDates.length; i++) {
      if (i > 0 && diffDays(passDates[i - 1], passDates[i]) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
    }

    // Current Iron Streak: start from today if met, else yesterday so today stays open until midnight
    const passSet = new Set(passDates);
    let currentStreak = 0;
    let cursor = passSet.has(todayKey) ? todayKey : addDays(todayKey, -1);
    while (passSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }

    return { currentStreak, bestStreak, totalPassDays };
  }

  function computeSyllabusStats() {
    let overallDone = 0;
    const byPaper = {};

    PAPERS.forEach((paper) => {
      let done = 0;
      const total = paper.chapters.length * 4;
      paper.chapters.forEach((_, idx) => {
        const id = `${paper.code.toLowerCase()}-${idx + 1}`;
        const entry = state.syllabus[id] || createDefaultChapterEntry();
        if (entry.read1) done += 1;
        if (entry.rev1) done += 1;
        if (entry.rev2) done += 1;
        if (entry.rtp) done += 1;
      });
      overallDone += done;
      byPaper[paper.code] = {
        done,
        total,
        pct: total > 0 ? round1((done / total) * 100) : 0
      };
    });

    return {
      overallDone,
      overallTotal: TOTAL_CHECKBOXES,
      overallPct: TOTAL_CHECKBOXES > 0 ? round1((overallDone / TOTAL_CHECKBOXES) * 100) : 0,
      byPaper
    };
  }

  function evaluateMockStatus(pct) {
    if (pct < 40) return { label: 'FAIL SUBJECT MIN', badge: 'badge-crimson', text: 'text-crimson' };
    if (pct < 50) return { label: 'PASS PAPER, NEEDS 50% AGGREGATE', badge: 'badge-amber', text: 'text-amber' };
    if (pct < 60) return { label: 'SAFE', badge: 'badge-blue', text: 'text-blue' };
    return { label: 'EXEMPTION', badge: 'badge-emerald', text: 'text-emerald' };
  }

  /* =========================================================
     HEADER & NAVIGATION
     ========================================================= */
  function renderHeader() {
    if (dom.todayDateLabel) {
      dom.todayDateLabel.textContent = formatDisplayDate(todayKey);
    }

    if (dom.targetExamDate && dom.targetExamDate.value !== state.targetExamDate) {
      dom.targetExamDate.value = state.targetExamDate;
    }
    if (dom.modalTargetExamDate && dom.modalTargetExamDate.value !== state.targetExamDate) {
      dom.modalTargetExamDate.value = state.targetExamDate;
    }

    const daysLeft = diffDays(todayKey, state.targetExamDate);
    if (dom.daysLeftBadge) {
      if (daysLeft > 0) {
        dom.daysLeftBadge.textContent = `${daysLeft}d left`;
        dom.daysLeftBadge.className = `badge tabular ${daysLeft <= 30 ? 'badge-crimson' : daysLeft <= 90 ? 'badge-amber' : 'badge-blue'}`;
      } else if (daysLeft === 0) {
        dom.daysLeftBadge.textContent = 'Exam Day';
        dom.daysLeftBadge.className = 'badge badge-emerald tabular';
      } else {
        dom.daysLeftBadge.textContent = `${Math.abs(daysLeft)}d ago`;
        dom.daysLeftBadge.className = 'badge badge-slate tabular';
      }
    }

    const syl = computeSyllabusStats();
    if (dom.headerSyllabusPct) {
      dom.headerSyllabusPct.textContent = `${syl.overallPct.toFixed(1)}%`;
    }

    const streaks = computeStreaks();
    if (dom.headerStreak) {
      dom.headerStreak.textContent = `${streaks.currentStreak}d`;
      dom.headerStreak.className = `metric-val tabular ${streaks.currentStreak > 0 ? 'text-emerald' : 'text-muted'}`;
    }
  }

  function switchView(viewName) {
    activeView = viewName;
    const tabs = document.querySelectorAll('.nav-tab');
    tabs.forEach((btn) => {
      const isActive = btn.dataset.view === viewName;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    const panels = document.querySelectorAll('.view-panel');
    panels.forEach((panel) => {
      panel.classList.toggle('active', panel.id === `view-${viewName}`);
    });

    if (viewName === 'analytics') {
      renderAnalytics();
      drawShareCard();
    } else if (viewName === 'syllabus') {
      renderSyllabus();
    } else if (viewName === 'mocks') {
      renderMocks();
    } else {
      renderYptView();
    }
  }

  /* =========================================================
     VIEW 1: YPT SCREENSHOT OCR & DISCIPLINE ENGINE
     ========================================================= */
  function isTesseractReady() {
    return (
      !window.__tesseractLoadFailed &&
      typeof window.Tesseract !== 'undefined' &&
      typeof window.Tesseract.recognize === 'function'
    );
  }

  function updateOcrAvailabilityBanner() {
    const ready = isTesseractReady();
    if (dom.ocrOfflineBanner) {
      dom.ocrOfflineBanner.classList.toggle('hidden', ready);
    }
    if (dom.ocrEngineBadge) {
      dom.ocrEngineBadge.textContent = ready ? 'OCR Ready' : 'Manual Mode';
      dom.ocrEngineBadge.className = `badge ${ready ? 'badge-emerald' : 'badge-amber'}`;
    }
  }

  function normalizeOcrDigits(str) {
    return str
      .replace(/[Oo]/g, '0')
      .replace(/[Il|]/g, '1')
      .replace(/S/g, '5')
      .replace(/B/g, '8');
  }

  function parseYptDuration(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;

    const candidates = [];
    const seen = new Set();

    function addCandidate(totalMinutes, matchText) {
      if (!Number.isFinite(totalMinutes)) return;
      const rounded = Math.round(totalMinutes);
      if (rounded < 10 || rounded > 1080) return; // >= 00:10:00 and <= 18:00:00
      const key = `${rounded}`;
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push({
          totalMinutes: rounded,
          hours: Math.floor(rounded / 60),
          minutes: rounded % 60,
          raw: matchText.trim()
        });
      }
    }

    // 1. Strict HH:MM:SS (allowing OCR punctuation confusions :, ;, ., ,)
    const lines = rawText.split(/\r?\n/);
    lines.forEach((line) => {
      // Only normalize digit-confused chars within tokens that look like clock/timer strings
      const cleaned = line.replace(
        /\b([0-9OoIl|SB]{1,2})\s*[:;.,]\s*([0-9OoIl|SB]{2})\s*[:;.,]\s*([0-9OoIl|SB]{2})\b/g,
        (_, h, m, s) => `${normalizeOcrDigits(h)}:${normalizeOcrDigits(m)}:${normalizeOcrDigits(s)}`
      );

      const hmsRegex = /(?:^|[^\d])(\d{1,2})\s*[:;.,]\s*(\d{2})\s*[:;.,]\s*(\d{2})(?:[^\d]|$)/g;
      let match;
      while ((match = hmsRegex.exec(cleaned)) !== null) {
        const hh = Number(match[1]);
        const mm = Number(match[2]);
        const ss = Number(match[3]);
        if (hh <= 23 && mm <= 59 && ss <= 59) {
          const totalSec = hh * 3600 + mm * 60 + ss;
          addCandidate(Math.round(totalSec / 60), `${match[1]}:${match[2]}:${match[3]}`);
        }
      }
    });

    // 2. Xh Ym format (e.g., 9h 15m, 09 hr 15 min)
    const hmRegex = /(?:^|[^\d])(\d{1,2}|[OoIl]{1,2})\s*(?:h|hr|hrs|hour|hours)\s*(\d{1,2}|[OoIl]{1,2})\s*(?:m|min|mins|minute|minutes)?(?:[^\w]|$)/gi;
    let hmMatch;
    while ((hmMatch = hmRegex.exec(rawText)) !== null) {
      const hh = Number(normalizeOcrDigits(hmMatch[1]));
      const mm = Number(normalizeOcrDigits(hmMatch[2]));
      if (Number.isFinite(hh) && Number.isFinite(mm) && hh >= 0 && hh <= 18 && mm >= 0 && mm <= 59) {
        addCandidate(hh * 60 + mm, hmMatch[0]);
      }
    }

    // 3. Fallback: single missing colon in HH:MM SS or HH MM:SS (only if nothing found yet)
    if (candidates.length === 0) {
      const looseHms = /(?:^|[^\d])(\d{1,2})(?:\s*[:;.]\s*(\d{2})\s+(\d{2})|\s+(\d{2})\s*[:;.]\s*(\d{2}))(?:[^\d]|$)/g;
      let lMatch;
      while ((lMatch = looseHms.exec(rawText)) !== null) {
        const hh = Number(lMatch[1]);
        const mm = Number(lMatch[2] || lMatch[4]);
        const ss = Number(lMatch[3] || lMatch[5]);
        if (hh <= 18 && mm <= 59 && ss <= 59) {
          addCandidate(Math.round((hh * 3600 + mm * 60 + ss) / 60), lMatch[0]);
        }
      }
    }

    // 4. Fallback: standalone Xh (only if still nothing found)
    if (candidates.length === 0) {
      const hOnly = /(?:^|[^\d])(\d{1,2})\s*(?:h|hr|hrs|hour|hours)(?:[^\w]|$)/gi;
      let hoMatch;
      while ((hoMatch = hOnly.exec(rawText)) !== null) {
        const hh = Number(hoMatch[1]);
        if (hh >= 1 && hh <= 18) {
          addCandidate(hh * 60, hoMatch[0]);
        }
      }
    }

    if (candidates.length === 0) return null;

    // Pick the LARGEST valid study duration (filters out shorter subject timers vs total timer)
    candidates.sort((a, b) => b.totalMinutes - a.totalMinutes);
    return candidates[0];
  }

  function makeProcessedCanvas(img, invert) {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    let scale = 1;
    if (srcW < 900) scale = Math.min(2, 1000 / Math.max(1, srcW));
    if (srcW > 1600) scale = 1400 / srcW;

    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      // Boost contrast cleanly for digital YPT timer digits
      let val = (gray - 128) * 1.45 + 128;
      if (invert) val = 255 - val;
      val = Math.max(0, Math.min(255, val));
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  function estimateMeanLuminance(img) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 64, 64);
    const d = ctx.getImageData(0, 0, 64, 64).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) {
      sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    }
    return sum / (d.length / 4);
  }

  function makeThumbnailDataUrl(img) {
    const maxW = 680;
    const maxH = 440;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    const ratio = Math.min(1, maxW / Math.max(1, w), maxH / Math.max(1, h));
    w = Math.max(1, Math.round(w * ratio));
    h = Math.max(1, Math.round(h * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.82);
  }

  function loadImageFromObjectUrl(objectUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = objectUrl;
    });
  }

  function clearScreenshotUi() {
    ocrJobCounter += 1;
    if (dom.ocrPreviewImg) dom.ocrPreviewImg.removeAttribute('src');
    if (dom.ocrPreviewWrap) dom.ocrPreviewWrap.classList.add('hidden');
    if (dom.ocrDropzoneEmpty) dom.ocrDropzoneEmpty.classList.remove('hidden');
    if (dom.ocrProgressWrap) dom.ocrProgressWrap.classList.add('hidden');
    if (dom.ocrStatusWrap) dom.ocrStatusWrap.classList.add('hidden');
    if (dom.ocrRawDetails) dom.ocrRawDetails.classList.add('hidden');
    if (dom.ocrRawText) dom.ocrRawText.textContent = '';
    if (dom.yptFileInput) dom.yptFileInput.value = '';
  }

  function setOcrProgress(pct, label) {
    const safePct = Math.max(0, Math.min(100, Math.round(pct)));
    if (dom.ocrProgressWrap) dom.ocrProgressWrap.classList.remove('hidden');
    if (dom.ocrProgressPct) dom.ocrProgressPct.textContent = `${safePct}%`;
    if (dom.ocrProgressFill) dom.ocrProgressFill.style.width = `${safePct}%`;
    if (dom.ocrProgressLabel && label) dom.ocrProgressLabel.textContent = label;
  }

  function setOcrStatus(text, isSuccess) {
    if (!dom.ocrStatusWrap || !dom.ocrStatusBadge) return;
    dom.ocrStatusWrap.classList.remove('hidden');
    dom.ocrStatusBadge.textContent = text;
    dom.ocrStatusBadge.className = `badge ${isSuccess ? 'badge-emerald' : 'badge-amber'}`;
  }

  async function handleYptImageFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      showToast('Please select a valid image screenshot (PNG, JPG, WebP).', 'amber');
      return;
    }

    const jobId = ++ocrJobCounter;
    let objectUrl = '';

    try {
      objectUrl = URL.createObjectURL(file);
      const img = await loadImageFromObjectUrl(objectUrl);

      if (jobId !== ocrJobCounter) return;

      // Render thumbnail via compact JPEG dataURL so the objectUrl can be revoked cleanly
      const thumbDataUrl = makeThumbnailDataUrl(img);
      if (dom.ocrPreviewImg) dom.ocrPreviewImg.src = thumbDataUrl;
      if (dom.ocrPreviewName) dom.ocrPreviewName.textContent = file.name || 'pasted-screenshot.png';
      if (dom.ocrDropzoneEmpty) dom.ocrDropzoneEmpty.classList.add('hidden');
      if (dom.ocrPreviewWrap) dom.ocrPreviewWrap.classList.remove('hidden');
      if (dom.ocrStatusWrap) dom.ocrStatusWrap.classList.add('hidden');
      if (dom.ocrRawDetails) dom.ocrRawDetails.classList.add('hidden');

      updateOcrAvailabilityBanner();
      if (!isTesseractReady()) {
        setOcrStatus("Couldn't read clearly — enter manually", false);
        showToast('OCR unavailable offline — please enter hours and minutes manually.', 'amber');
        return;
      }

      const meanLum = estimateMeanLuminance(img);
      const primaryInvert = meanLum < 120; // Invert dark-mode YPT screenshots for stronger digit OCR
      const pass1Canvas = makeProcessedCanvas(img, primaryInvert);

      // Revoke the blob URL immediately after reading pixels into canvas
      URL.revokeObjectURL(objectUrl);
      objectUrl = '';

      setOcrProgress(4, 'Reading YPT timer... 4%');

      const logger = (m) => {
        if (jobId !== ocrJobCounter) return;
        if (m && typeof m.progress === 'number') {
          const pct = Math.min(99, Math.max(5, Math.round(m.progress * 100)));
          setOcrProgress(pct, `Reading YPT timer... ${pct}%`);
        }
      };

      const res1 = await window.Tesseract.recognize(pass1Canvas, 'eng', { logger });
      if (jobId !== ocrJobCounter) return;

      let combinedText = (res1 && res1.data && res1.data.text) ? res1.data.text : '';
      let parsed = parseYptDuration(combinedText);

      // Fallback second pass: invert pass1Canvas pixels directly (safe on iOS Safari after URL revocation)
      if (!parsed) {
        const pass2Canvas = document.createElement('canvas');
        pass2Canvas.width = pass1Canvas.width;
        pass2Canvas.height = pass1Canvas.height;
        const p2Ctx = pass2Canvas.getContext('2d', { willReadFrequently: true });
        p2Ctx.drawImage(pass1Canvas, 0, 0);
        const imgData = p2Ctx.getImageData(0, 0, pass2Canvas.width, pass2Canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          d[i] = 255 - d[i];
          d[i + 1] = 255 - d[i + 1];
          d[i + 2] = 255 - d[i + 2];
        }
        p2Ctx.putImageData(imgData, 0, 0);

        setOcrProgress(60, 'Re-scanning with alternate contrast... 60%');
        const res2 = await window.Tesseract.recognize(pass2Canvas, 'eng', {
          logger: (m) => {
            if (jobId !== ocrJobCounter) return;
            if (m && typeof m.progress === 'number') {
              const pct = Math.min(99, 60 + Math.round(m.progress * 39));
              setOcrProgress(pct, `Re-scanning with alternate contrast... ${pct}%`);
            }
          }
        });
        if (jobId !== ocrJobCounter) return;
        const text2 = (res2 && res2.data && res2.data.text) ? res2.data.text : '';
        parsed = parseYptDuration(text2);
        combinedText = parsed ? text2 : `${combinedText}\n---\n${text2}`;
        pass2Canvas.width = 0;
        pass2Canvas.height = 0;
      }

      pass1Canvas.width = 0;
      pass1Canvas.height = 0;

      setOcrProgress(100, 'Scan complete — 100%');

      if (dom.ocrRawText && dom.ocrRawDetails) {
        dom.ocrRawText.textContent = combinedText.trim() || '(no text extracted)';
        dom.ocrRawDetails.classList.remove('hidden');
      }

      if (parsed) {
        logInputMode = 'total';
        lastLogSource = 'ocr';
        dom.inputHours.value = String(parsed.hours);
        dom.inputMinutes.value = String(parsed.minutes);
        updateLogModeBadge();
        setOcrStatus(
          `Detected ${parsed.hours}h ${parsed.minutes}m from YPT screenshot — verify & save`,
          true
        );
        showToast(`Detected ${parsed.hours}h ${parsed.minutes}m — verify and click Save.`, 'emerald');
      } else {
        setOcrStatus("Couldn't read clearly — enter manually", false);
        showToast("Couldn't read clearly — enter hours and minutes manually.", 'amber');
      }
    } catch {
      if (jobId !== ocrJobCounter) return;
      if (dom.ocrProgressWrap) dom.ocrProgressWrap.classList.add('hidden');
      setOcrStatus("Couldn't read clearly — enter manually", false);
      showToast('Failed to scan image — please enter study time manually.', 'amber');
    } finally {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }

  function updateLogModeBadge() {
    if (!dom.logModeBadge) return;
    if (logInputMode === 'split') {
      dom.logModeBadge.textContent = 'Subject Breakdown (sum)';
      dom.logModeBadge.className = 'badge badge-emerald';
    } else {
      dom.logModeBadge.textContent = 'Total YPT Study Time';
      dom.logModeBadge.className = 'badge badge-slate';
    }
  }

  function getSubjectInputValues() {
    return {
      p1: clampInt(dom.subjP1.value, 0, 1080, 0),
      p2: clampInt(dom.subjP2.value, 0, 1080, 0),
      p3: clampInt(dom.subjP3.value, 0, 1080, 0),
      p4: clampInt(dom.subjP4.value, 0, 1080, 0)
    };
  }

  function updateSubjectSplitUI(syncTotal) {
    const s = getSubjectInputValues();
    dom.subjP1Fmt.textContent = formatCompactDuration(s.p1);
    dom.subjP2Fmt.textContent = formatCompactDuration(s.p2);
    dom.subjP3Fmt.textContent = formatCompactDuration(s.p3);
    dom.subjP4Fmt.textContent = formatCompactDuration(s.p4);

    const sum = s.p1 + s.p2 + s.p3 + s.p4;
    if (sum > 0) {
      dom.subjSumLabel.textContent = `Split total: ${sum} min (${formatDuration(sum)})`;
      if (syncTotal) {
        const clamped = Math.min(1080, sum);
        dom.inputHours.value = String(Math.floor(clamped / 60));
        dom.inputMinutes.value = String(clamped % 60);
        logInputMode = 'split';
      }
    } else {
      dom.subjSumLabel.textContent = 'Split total: 0 min (optional — leave blank to save total only)';
      if (syncTotal) {
        logInputMode = 'total';
      }
    }
    updateLogModeBadge();
  }

  function populateLogFormForDate(dateKey) {
    const entry = getLog(dateKey);
    const total = entry.minutes || 0;
    dom.inputHours.value = String(Math.floor(total / 60));
    dom.inputMinutes.value = String(total % 60);

    const s = entry.subjects || { p1: 0, p2: 0, p3: 0, p4: 0 };
    const hasSplit = s.p1 + s.p2 + s.p3 + s.p4 > 0;
    dom.subjP1.value = s.p1 > 0 ? String(s.p1) : '';
    dom.subjP2.value = s.p2 > 0 ? String(s.p2) : '';
    dom.subjP3.value = s.p3 > 0 ? String(s.p3) : '';
    dom.subjP4.value = s.p4 > 0 ? String(s.p4) : '';
    logInputMode = hasSplit ? 'split' : 'total';
    lastLogSource = entry.source || 'manual';
    updateSubjectSplitUI(false);

    dom.logNoteInput.value = entry.note || '';

    const chk = entry.checklist || {};
    dom.chkYptLocked.checked = Boolean(chk.yptLocked);
    dom.chkHandwritten.checked = Boolean(chk.handwritten);
    dom.chkTargetsSet.checked = Boolean(chk.targetsSet);
    updateChecklistBadge();
  }

  function updateChecklistBadge() {
    const count =
      (dom.chkYptLocked.checked ? 1 : 0) +
      (dom.chkHandwritten.checked ? 1 : 0) +
      (dom.chkTargetsSet.checked ? 1 : 0);
    dom.checklistCountBadge.textContent = `${count} / 3`;
    dom.checklistCountBadge.className = `badge tabular ${count === 3 ? 'badge-emerald' : count > 0 ? 'badge-amber' : 'badge-slate'}`;
  }

  function renderDisciplineCard() {
    const entry = getLog(selectedLogDate);
    const mins = entry.minutes || 0;
    const ratio = Math.min(1, mins / TARGET_MINUTES);
    const remaining = Math.max(0, TARGET_MINUTES - mins);

    dom.ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    dom.ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));

    let colorVar = 'var(--crimson)';
    let barClass = 'progress-crimson';
    let pillText = 'Under Target';
    let pillClass = 'badge-crimson';

    if (mins >= TARGET_MINUTES) {
      colorVar = 'var(--emerald)';
      barClass = 'progress-emerald';
      pillText = '9h+ Passed';
      pillClass = 'badge-emerald';
    } else if (mins > 0) {
      colorVar = 'var(--amber)';
      barClass = 'progress-amber';
      pillText = 'In Progress';
      pillClass = 'badge-amber';
    }

    dom.ringProgress.style.stroke = colorVar;
    dom.ringCenterTime.textContent = `${mins} / ${TARGET_MINUTES}`;
    dom.ringCenterHours.textContent = formatDuration(mins);

    dom.disciplineStatusPill.textContent = pillText;
    dom.disciplineStatusPill.className = `badge ${pillClass}`;

    dom.disciplineProgressBar.style.width = `${round1(ratio * 100)}%`;
    dom.disciplineProgressBar.className = `progress-fill ${barClass}`;

    if (remaining === 0) {
      dom.ringRemainingBadge.textContent = `9h+ target cleared! (+${mins - TARGET_MINUTES} min bonus)`;
      dom.ringRemainingBadge.className = 'badge badge-emerald tabular';
    } else {
      dom.ringRemainingBadge.textContent = `${remaining} min (${formatCompactDuration(remaining)}) remaining`;
      dom.ringRemainingBadge.className = `badge ${mins > 0 ? 'badge-amber' : 'badge-crimson'} tabular`;
    }

    const streaks = computeStreaks();
    dom.statCurrentStreak.textContent = String(streaks.currentStreak);
    dom.statBestStreak.textContent = String(streaks.bestStreak);
    dom.statTotalPassDays.textContent = String(streaks.totalPassDays);
  }

  function renderYptView() {
    updateOcrAvailabilityBanner();
    dom.logDateInput.value = selectedLogDate;
    const isToday = selectedLogDate === todayKey;
    const isYest = selectedLogDate === addDays(todayKey, -1);
    dom.logDateLabel.textContent = isToday
      ? `Logging for Today (${formatShortDate(selectedLogDate)})`
      : isYest
        ? `Logging for Yesterday (${formatShortDate(selectedLogDate)})`
        : `Logging for ${formatDisplayDate(selectedLogDate)}`;

    populateLogFormForDate(selectedLogDate);
    renderDisciplineCard();
  }

  function handleSaveStudyLog(event) {
    event.preventDefault();
    const hours = clampInt(dom.inputHours.value, 0, 18, 0);
    const mins = clampInt(dom.inputMinutes.value, 0, 59, 0);
    let totalMinutes = hours * 60 + mins;

    const split = getSubjectInputValues();
    const splitSum = split.p1 + split.p2 + split.p3 + split.p4;

    if (logInputMode === 'split' && splitSum > 0) {
      totalMinutes = Math.min(1080, splitSum);
    }

    if (totalMinutes > 1080) {
      showToast('Daily study time capped at 18h (1080 min).', 'amber');
      totalMinutes = 1080;
    }

    dom.inputHours.value = String(Math.floor(totalMinutes / 60));
    dom.inputMinutes.value = String(totalMinutes % 60);

    const record = ensureLogMutable(selectedLogDate);
    record.minutes = totalMinutes;
    record.subjects = logInputMode === 'split' ? split : { p1: 0, p2: 0, p3: 0, p4: 0 };
    record.source = lastLogSource;
    record.note = (dom.logNoteInput.value || '').trim().slice(0, 160);
    record.checklist = {
      yptLocked: dom.chkYptLocked.checked,
      handwritten: dom.chkHandwritten.checked,
      targetsSet: dom.chkTargetsSet.checked
    };
    record.updatedAt = new Date().toISOString();

    if (saveState()) {
      renderDisciplineCard();
      renderHeader();
      if (totalMinutes >= TARGET_MINUTES) {
        showToast(`Saved ${formatDuration(totalMinutes)} — 9h+ Iron Streak locked!`, 'emerald');
      } else {
        showToast(`Saved ${formatDuration(totalMinutes)} for ${formatShortDate(selectedLogDate)}.`, 'blue');
      }
    }
  }

  function handleChecklistToggle() {
    const record = ensureLogMutable(selectedLogDate);
    record.checklist = {
      yptLocked: dom.chkYptLocked.checked,
      handwritten: dom.chkHandwritten.checked,
      targetsSet: dom.chkTargetsSet.checked
    };
    record.updatedAt = new Date().toISOString();
    updateChecklistBadge();
    saveState();
  }

  /* =========================================================
     VIEW 2: ICAI SYLLABUS & REVISION TRACKER
     ========================================================= */
  function renderSyllabus() {
    const stats = computeSyllabusStats();
    dom.syllabusOverallPct.textContent = `${stats.overallPct.toFixed(1)}%`;
    dom.syllabusOverallCount.textContent = `${stats.overallDone} / ${stats.overallTotal} completed`;
    dom.syllabusOverallBar.style.width = `${stats.overallPct}%`;

    const query = syllabusSearchTerm.trim().toLowerCase();
    const container = dom.syllabusPapersContainer;
    container.innerHTML = '';

    let visiblePapers = 0;

    PAPERS.forEach((paper) => {
      if (syllabusPaperFilter !== 'ALL' && syllabusPaperFilter !== paper.code) return;

      const filteredChapters = paper.chapters
        .map((title, idx) => ({
          id: `${paper.code.toLowerCase()}-${idx + 1}`,
          num: idx + 1,
          title,
          entry: state.syllabus[`${paper.code.toLowerCase()}-${idx + 1}`] || createDefaultChapterEntry()
        }))
        .filter((ch) => {
          if (syllabusConfFilter !== 'ALL' && ch.entry.confidence !== syllabusConfFilter) return false;
          if (query && !ch.title.toLowerCase().includes(query) && !paper.name.toLowerCase().includes(query)) {
            return false;
          }
          return true;
        });

      if (filteredChapters.length === 0) return;
      visiblePapers += 1;

      const pStat = stats.byPaper[paper.code];
      const isOpen = openPapers.has(paper.code) || query.length > 0 || syllabusConfFilter !== 'ALL' || syllabusPaperFilter !== 'ALL';

      const card = document.createElement('article');
      card.className = `card paper-card ${isOpen ? 'open' : ''}`;
      card.dataset.paper = paper.code;

      const headerBtn = document.createElement('button');
      headerBtn.type = 'button';
      headerBtn.className = 'paper-header';
      headerBtn.setAttribute('aria-expanded', String(isOpen));
      headerBtn.innerHTML = `
        <div class="paper-title-block">
          <div class="paper-title-row">
            <span class="badge ${paper.isMcq ? 'badge-blue' : 'badge-slate'}">${paper.code}</span>
            <h3 class="paper-title">${escapeHtml(paper.name)}</h3>
            <span class="muted-label tabular">${pStat.done}/${pStat.total}</span>
          </div>
          <div class="paper-progress-wrap">
            <div class="progress-track">
              <div class="progress-fill ${pStat.pct >= 75 ? 'progress-emerald' : pStat.pct >= 35 ? 'progress-amber' : 'progress-blue'}" style="width: ${pStat.pct}%;"></div>
            </div>
            <span class="paper-pct">${pStat.pct.toFixed(0)}%</span>
          </div>
        </div>
        <svg class="icon paper-chevron" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
      `;

      headerBtn.addEventListener('click', () => {
        if (openPapers.has(paper.code)) {
          openPapers.delete(paper.code);
        } else {
          openPapers.add(paper.code);
        }
        card.classList.toggle('open');
        headerBtn.setAttribute('aria-expanded', String(card.classList.contains('open')));
      });

      const body = document.createElement('div');
      body.className = 'paper-body';

      filteredChapters.forEach((ch) => {
        const row = document.createElement('div');
        row.className = 'chapter-row';

        const top = document.createElement('div');
        top.className = 'chapter-top';

        const nameWrap = document.createElement('div');
        nameWrap.className = 'chapter-name-wrap';
        nameWrap.innerHTML = `<span class="chapter-num">${String(ch.num).padStart(2, '0')}</span><span class="chapter-name">${escapeHtml(ch.title)}</span>`;

        const confSelect = document.createElement('select');
        confSelect.className = `conf-select conf-${ch.entry.confidence}`;
        confSelect.setAttribute('aria-label', `Confidence for ${ch.title}`);
        [
          { value: 'weak', label: 'Weak' },
          { value: 'moderate', label: 'Moderate' },
          { value: 'ready', label: 'Exam-Ready' }
        ].forEach((opt) => {
          const option = document.createElement('option');
          option.value = opt.value;
          option.textContent = opt.label;
          if (ch.entry.confidence === opt.value) option.selected = true;
          confSelect.appendChild(option);
        });

        confSelect.addEventListener('change', () => {
          const target = state.syllabus[ch.id] || createDefaultChapterEntry();
          target.confidence = VALID_CONFIDENCE.has(confSelect.value) ? confSelect.value : 'moderate';
          state.syllabus[ch.id] = target;
          confSelect.className = `conf-select conf-${target.confidence}`;
          saveState();
        });

        top.appendChild(nameWrap);
        top.appendChild(confSelect);

        const checksDiv = document.createElement('div');
        checksDiv.className = 'chapter-checks';

        CHAPTER_STAGES.forEach((stage) => {
          const label = document.createElement('label');
          label.className = 'ch-check';
          const input = document.createElement('input');
          input.type = 'checkbox';
          input.checked = Boolean(ch.entry[stage.key]);
          input.addEventListener('change', () => {
            const target = state.syllabus[ch.id] || createDefaultChapterEntry();
            target[stage.key] = input.checked;
            state.syllabus[ch.id] = target;
            saveState();
            updateSyllabusPercentagesOnly(card, paper);
            renderHeader();
          });
          const span = document.createElement('span');
          span.textContent = stage.label;
          label.appendChild(input);
          label.appendChild(span);
          checksDiv.appendChild(label);
        });

        row.appendChild(top);
        row.appendChild(checksDiv);
        body.appendChild(row);
      });

      card.appendChild(headerBtn);
      card.appendChild(body);
      container.appendChild(card);
    });

    if (visiblePapers === 0) {
      const empty = document.createElement('div');
      empty.className = 'card empty-state';
      empty.innerHTML = '<p>No chapters match your current filter.</p><span class="muted-label">Try clearing the search box or switching confidence filter.</span>';
      container.appendChild(empty);
    }
  }

  function updateSyllabusPercentagesOnly(paperCard, paper) {
    const stats = computeSyllabusStats();
    dom.syllabusOverallPct.textContent = `${stats.overallPct.toFixed(1)}%`;
    dom.syllabusOverallCount.textContent = `${stats.overallDone} / ${stats.overallTotal} completed`;
    dom.syllabusOverallBar.style.width = `${stats.overallPct}%`;

    const pStat = stats.byPaper[paper.code];
    const countEl = paperCard.querySelector('.paper-title-row .muted-label');
    if (countEl) countEl.textContent = `${pStat.done}/${pStat.total}`;
    const pctEl = paperCard.querySelector('.paper-pct');
    if (pctEl) pctEl.textContent = `${pStat.pct.toFixed(0)}%`;
    const barEl = paperCard.querySelector('.paper-progress-wrap .progress-fill');
    if (barEl) {
      barEl.style.width = `${pStat.pct}%`;
      barEl.className = `progress-fill ${pStat.pct >= 75 ? 'progress-emerald' : pStat.pct >= 35 ? 'progress-amber' : 'progress-blue'}`;
    }
  }

  /* =========================================================
     VIEW 3: MOCK TESTS & ICAI 40% / 50% RULES
     ========================================================= */
  function computeMockFormPreview() {
    const paper = dom.mockPaper.value;
    const isMcq = paper === 'P3' || paper === 'P4';
    const maxMarks = Math.max(10, Math.min(200, Number(dom.mockMaxMarks.value) || 100));

    dom.subjectiveScoreGroup.classList.toggle('hidden', isMcq);
    dom.mcqScoreGroup.classList.toggle('hidden', !isMcq);

    let finalScore = 0;
    let overLimit = false;

    if (isMcq) {
      const correct = clampInt(dom.mockCorrect.value, 0, 200, 0);
      const wrong = clampInt(dom.mockWrong.value, 0, 200, 0);
      const unattempted = Math.floor(maxMarks) - correct - wrong;
      const penalty = round2(wrong * 0.25);

      if (unattempted < 0) {
        overLimit = true;
        dom.mockUnattemptedDisplay.textContent = `Exceeds max by ${Math.abs(unattempted)}`;
        dom.mockUnattemptedDisplay.className = 'tabular text-crimson';
      } else {
        dom.mockUnattemptedDisplay.textContent = `Unattempted: ${unattempted}`;
        dom.mockUnattemptedDisplay.className = 'tabular';
      }
      dom.mockPenaltyDisplay.textContent = `Deduction: −${penalty.toFixed(2)}`;
      finalScore = Math.max(0, round2(correct - penalty));
    } else {
      const raw = Number(dom.mockRawMarks.value);
      const safeRaw = Number.isFinite(raw) ? Math.max(0, raw) : 0;
      if (safeRaw > maxMarks) overLimit = true;
      finalScore = Math.min(maxMarks, round2(safeRaw));
    }

    const pct = maxMarks > 0 ? round1((finalScore / maxMarks) * 100) : 0;
    const status = evaluateMockStatus(pct);
    dom.mockPreviewScore.textContent = `${finalScore.toFixed(2)} / ${maxMarks} (${pct.toFixed(1)}%)`;
    dom.mockPreviewBadge.textContent = overLimit ? 'CHECK MARKS LIMIT' : status.label;
    dom.mockPreviewBadge.className = `badge ${overLimit ? 'badge-crimson' : status.badge}`;
    return { isMcq, maxMarks, finalScore, pct, overLimit };
  }

  function handleSaveMock(event) {
    event.preventDefault();
    const date = isValidDateKey(dom.mockDate.value) ? dom.mockDate.value : todayKey;
    const paper = VALID_PAPERS.has(dom.mockPaper.value) ? dom.mockPaper.value : 'P1';
    const type = VALID_MOCK_TYPES.has(dom.mockType.value) ? dom.mockType.value : 'ICAI MTP';
    const preview = computeMockFormPreview();

    if (preview.overLimit) {
      showToast('Marks or question count exceeds Max Marks. Please adjust.', 'crimson');
      return;
    }

    const entry = sanitizeMockEntry({
      id: generateId(),
      date,
      type,
      paper,
      maxMarks: preview.maxMarks,
      correct: preview.isMcq ? clampInt(dom.mockCorrect.value, 0, Math.floor(preview.maxMarks), 0) : 0,
      wrong: preview.isMcq ? clampInt(dom.mockWrong.value, 0, Math.floor(preview.maxMarks), 0) : 0,
      rawMarks: preview.isMcq ? preview.finalScore : Number(dom.mockRawMarks.value),
      notes: (dom.mockNotes.value || '').trim(),
      createdAt: new Date().toISOString()
    });

    if (!entry) return;
    state.mocks.unshift(entry);
    if (saveState()) {
      dom.mockNotes.value = '';
      dom.mockRawMarks.value = '0';
      dom.mockCorrect.value = '0';
      dom.mockWrong.value = '0';
      computeMockFormPreview();
      renderMocks();
      const status = evaluateMockStatus(entry.percentage);
      showToast(`Logged ${paper} ${type}: ${entry.percentage.toFixed(1)}% (${status.label})`, entry.percentage >= 60 ? 'emerald' : entry.percentage >= 40 ? 'amber' : 'crimson');
    }
  }

  function renderMocks() {
    if (!dom.mockDate.value) dom.mockDate.value = todayKey;
    computeMockFormPreview();

    // Sort newest first
    const sorted = [...state.mocks].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1;
    });

    // Latest mock per paper for ICAI 40% / 50% rule evaluation
    const latestByPaper = {};
    sorted.forEach((m) => {
      if (!latestByPaper[m.paper]) latestByPaper[m.paper] = m;
    });

    dom.aggregateGrid.innerHTML = '';
    let loggedCount = 0;
    let earnedSum = 0;
    let maxSum = 0;
    let anyFailMin = false;

    PAPERS.forEach((paper) => {
      const m = latestByPaper[paper.code];
      const slot = document.createElement('div');
      slot.className = 'agg-slot';

      if (m) {
        loggedCount += 1;
        earnedSum += m.finalScore;
        maxSum += m.maxMarks;
        if (m.percentage < 40) anyFailMin = true;
        const status = evaluateMockStatus(m.percentage);
        slot.innerHTML = `
          <div class="agg-slot-top">
            <span class="agg-paper-code">${paper.code}</span>
            <span class="badge ${status.badge}">${m.percentage >= 60 ? 'EXEMPT' : m.percentage >= 50 ? 'SAFE' : m.percentage >= 40 ? 'PASS*' : 'FAIL'}</span>
          </div>
          <strong class="agg-score ${status.text}">${m.percentage.toFixed(1)}%</strong>
          <span class="agg-sub">${m.finalScore.toFixed(2)}/${m.maxMarks} • ${escapeHtml(m.type)}</span>
        `;
      } else {
        slot.innerHTML = `
          <div class="agg-slot-top">
            <span class="agg-paper-code">${paper.code}</span>
            <span class="badge badge-slate">NO DATA</span>
          </div>
          <strong class="agg-score muted">—</strong>
          <span class="agg-sub">${escapeHtml(paper.shortName)}</span>
        `;
      }
      dom.aggregateGrid.appendChild(slot);
    });

    const aggPct = maxSum > 0 ? round1((earnedSum / maxSum) * 100) : 0;
    if (loggedCount === 4) {
      dom.aggregatePctText.textContent = `${round2(earnedSum).toFixed(2)} / ${maxSum} (${aggPct.toFixed(1)}%)`;
      if (anyFailMin) {
        dom.aggregateOverallBadge.textContent = 'FAIL: <40% PAPER';
        dom.aggregateOverallBadge.className = 'badge badge-crimson';
        dom.aggregateSummaryText.textContent = 'At least one paper is below ICAI\'s 40% subject minimum.';
      } else if (aggPct < 50) {
        dom.aggregateOverallBadge.textContent = 'FAIL: <50% AGG';
        dom.aggregateOverallBadge.className = 'badge badge-amber';
        dom.aggregateSummaryText.textContent = 'All papers pass 40%, but aggregate is below 50%. Boost weaker papers.';
      } else {
        dom.aggregateOverallBadge.textContent = 'ICAI PASS MET';
        dom.aggregateOverallBadge.className = 'badge badge-emerald';
        dom.aggregateSummaryText.textContent = 'All 4 papers ≥ 40% and aggregate ≥ 50%. Keep pushing for 60%+ exemptions!';
      }
    } else if (loggedCount > 0) {
      dom.aggregateOverallBadge.textContent = `${loggedCount} / 4 Papers`;
      dom.aggregateOverallBadge.className = 'badge badge-blue';
      dom.aggregatePctText.textContent = `Current avg: ${aggPct.toFixed(1)}%`;
      dom.aggregateSummaryText.textContent = `Log ${4 - loggedCount} more paper(s) to evaluate full 40%/50% aggregate eligibility.`;
    } else {
      dom.aggregateOverallBadge.textContent = '0 / 4 Papers';
      dom.aggregateOverallBadge.className = 'badge badge-slate';
      dom.aggregatePctText.textContent = '—';
      dom.aggregateSummaryText.textContent = 'Log at least one mock test per paper to evaluate the 50% aggregate rule.';
    }

    // History list
    const filtered = sorted.filter((m) => mockPaperFilter === 'ALL' || m.paper === mockPaperFilter);
    dom.mockHistoryContainer.innerHTML = '';
    dom.mockEmptyState.classList.toggle('hidden', filtered.length > 0);

    filtered.forEach((m) => {
      const status = evaluateMockStatus(m.percentage);
      const isMcq = m.paper === 'P3' || m.paper === 'P4';
      const item = document.createElement('div');
      item.className = 'mock-item';

      const detailLine = isMcq
        ? `${m.correct}C • ${m.wrong}W (−${round2(m.wrong * 0.25).toFixed(2)}) • ${m.unattempted}U`
        : 'Subjective evaluation';

      item.innerHTML = `
        <div class="mock-item-top">
          <div class="mock-item-title">
            <span class="badge ${isMcq ? 'badge-blue' : 'badge-slate'}">${m.paper}</span>
            <span>${escapeHtml(m.type)}</span>
            <span class="badge ${status.badge}">${status.label}</span>
          </div>
          <strong class="mock-item-score ${status.text}">${m.finalScore.toFixed(2)}/${m.maxMarks} (${m.percentage.toFixed(1)}%)</strong>
        </div>
        <div class="mock-item-meta">
          <span class="tabular">${formatDisplayDate(m.date)} • ${detailLine}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-delete-mock="${escapeHtml(m.id)}" aria-label="Delete mock test">Delete</button>
        </div>
        ${m.notes ? `<p class="mock-item-notes">${escapeHtml(m.notes)}</p>` : ''}
      `;

      item.querySelector('[data-delete-mock]').addEventListener('click', () => {
        state.mocks = state.mocks.filter((x) => x.id !== m.id);
        saveState();
        renderMocks();
        showToast('Mock result removed.', 'amber');
      });

      dom.mockHistoryContainer.appendChild(item);
    });
  }

  /* =========================================================
     VIEW 4: ANALYTICS, 90-DAY HEATMAP, 14-DAY BAR CHART & PNG
     ========================================================= */
  function getHeatmapBucket(mins) {
    if (mins >= TARGET_MINUTES) return 'hm-3';
    if (mins >= 360) return 'hm-2';
    if (mins >= 1) return 'hm-1';
    return 'hm-0';
  }

  function renderHeatmapDetail(dateKey) {
    selectedHeatmapDate = dateKey;
    const entry = getLog(dateKey);
    const mins = entry.minutes || 0;

    dom.heatmapDetailDate.textContent = formatDisplayDate(dateKey);
    dom.heatmapDetailTime.textContent = `${formatDuration(mins)} (${mins} min)`;

    if (mins >= TARGET_MINUTES) {
      dom.heatmapDetailStatus.textContent = '9H+ PASS';
      dom.heatmapDetailStatus.className = 'badge badge-emerald';
    } else if (mins >= 360) {
      dom.heatmapDetailStatus.textContent = 'CLOSE (6–9h)';
      dom.heatmapDetailStatus.className = 'badge badge-amber';
    } else if (mins > 0) {
      dom.heatmapDetailStatus.textContent = 'PARTIAL (<6h)';
      dom.heatmapDetailStatus.className = 'badge badge-amber';
    } else {
      dom.heatmapDetailStatus.textContent = '0m LOGGED';
      dom.heatmapDetailStatus.className = 'badge badge-slate';
    }

    const chk = entry.checklist || {};
    const chkCount = (chk.yptLocked ? 1 : 0) + (chk.handwritten ? 1 : 0) + (chk.targetsSet ? 1 : 0);
    dom.heatmapDetailChecklist.textContent = `Checklist: ${chkCount}/3`;

    const s = entry.subjects || { p1: 0, p2: 0, p3: 0, p4: 0 };
    const parts = [];
    if (s.p1 > 0) parts.push(`P1 ${formatCompactDuration(s.p1)}`);
    if (s.p2 > 0) parts.push(`P2 ${formatCompactDuration(s.p2)}`);
    if (s.p3 > 0) parts.push(`P3 ${formatCompactDuration(s.p3)}`);
    if (s.p4 > 0) parts.push(`P4 ${formatCompactDuration(s.p4)}`);
    dom.heatmapDetailSubjects.textContent = parts.length > 0 ? `Split: ${parts.join(' • ')}` : '';
  }

  function renderAnalytics() {
    // KPI Calculations
    let sum7 = 0;
    for (let i = 0; i < 7; i++) sum7 += getLog(addDays(todayKey, -i)).minutes || 0;
    let sum30 = 0;
    for (let i = 0; i < 30; i++) sum30 += getLog(addDays(todayKey, -i)).minutes || 0;

    let totalAllMins = 0;
    const subjectTotals = { p1: 0, p2: 0, p3: 0, p4: 0, unsplit: 0 };
    Object.keys(state.logs).forEach((k) => {
      const entry = state.logs[k];
      if (!entry) return;
      const mins = entry.minutes || 0;
      totalAllMins += mins;
      const s = entry.subjects || { p1: 0, p2: 0, p3: 0, p4: 0 };
      const splitSum = (s.p1 || 0) + (s.p2 || 0) + (s.p3 || 0) + (s.p4 || 0);
      if (splitSum > 0) {
        subjectTotals.p1 += s.p1 || 0;
        subjectTotals.p2 += s.p2 || 0;
        subjectTotals.p3 += s.p3 || 0;
        subjectTotals.p4 += s.p4 || 0;
        if (mins > splitSum) subjectTotals.unsplit += mins - splitSum;
      } else {
        subjectTotals.unsplit += mins;
      }
    });

    const streaks = computeStreaks();
    dom.kpiAvg7.textContent = `${(sum7 / 7 / 60).toFixed(1)}h`;
    dom.kpiAvg30.textContent = `${(sum30 / 30 / 60).toFixed(1)}h`;
    dom.kpiTotalHours.textContent = `${(totalAllMins / 60).toFixed(1)}h`;
    dom.kpiBestStreak.textContent = `${streaks.bestStreak}d`;

    // 90-Day Heatmap (aligned Monday=row0 .. Sunday=row6)
    const startKey = addDays(todayKey, -89);
    dom.heatmapRangeLabel.textContent = `${formatShortDate(startKey)} – ${formatShortDate(todayKey)} (90 local days) — tap any cell to inspect.`;
    dom.heatmapGrid.innerHTML = '';

    const startWeekdayOffset = (parseLocalDateKey(startKey).getDay() + 6) % 7;
    for (let p = 0; p < startWeekdayOffset; p++) {
      const pad = document.createElement('span');
      pad.className = 'hm-cell hm-pad';
      pad.setAttribute('aria-hidden', 'true');
      dom.heatmapGrid.appendChild(pad);
    }

    for (let i = 89; i >= 0; i--) {
      const dKey = addDays(todayKey, -i);
      const mins = getLog(dKey).minutes || 0;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `hm-cell ${getHeatmapBucket(mins)} ${dKey === selectedHeatmapDate ? 'selected' : ''}`;
      cell.dataset.date = dKey;
      cell.title = `${formatDisplayDate(dKey)}: ${formatDuration(mins)} (${mins} min)`;
      cell.setAttribute('aria-label', `${formatDisplayDate(dKey)}: ${mins} minutes`);
      cell.addEventListener('click', () => {
        dom.heatmapGrid.querySelectorAll('.hm-cell.selected').forEach((c) => c.classList.remove('selected'));
        cell.classList.add('selected');
        renderHeatmapDetail(dKey);
      });
      dom.heatmapGrid.appendChild(cell);
    }
    renderHeatmapDetail(selectedHeatmapDate);

    // 14-Day Pure CSS Bar Chart
    const days14 = [];
    let maxHours = 10;
    for (let i = 13; i >= 0; i--) {
      const dKey = addDays(todayKey, -i);
      const mins = getLog(dKey).minutes || 0;
      const hrs = mins / 60;
      if (hrs > maxHours) maxHours = hrs;
      days14.push({ key: dKey, mins, hrs, label: String(parseLocalDateKey(dKey).getDate()) });
    }
    const scaleMax = Math.max(12, Math.ceil(maxHours + 0.5));
    const targetBottomPct = (9 / scaleMax) * 100;

    dom.barChartScaleLabel.textContent = `Scale: 0–${scaleMax}h`;
    dom.barChartTargetLine.style.bottom = `${targetBottomPct}%`;
    dom.barChartBars.innerHTML = '';

    days14.forEach((d) => {
      const col = document.createElement('div');
      col.className = 'bar-col';
      col.tabIndex = 0;
      col.title = `${formatShortDate(d.key)}: ${formatDuration(d.mins)}`;
      col.setAttribute('aria-label', `${formatShortDate(d.key)}: ${d.hrs.toFixed(1)} hours`);

      const pct = d.mins > 0 ? Math.max(2, Math.min(100, (d.hrs / scaleMax) * 100)) : 2;
      const statusCls = d.mins >= TARGET_MINUTES ? 'pass' : d.mins > 0 ? 'partial' : 'empty';

      const tip = document.createElement('span');
      tip.className = 'bar-val-tip';
      tip.textContent = `${d.hrs.toFixed(1)}h`;

      const fill = document.createElement('div');
      fill.className = `bar-fill ${statusCls}`;
      fill.style.height = `${pct}%`;

      const dayLbl = document.createElement('span');
      dayLbl.className = 'bar-day-label';
      dayLbl.textContent = d.label;

      col.appendChild(tip);
      col.appendChild(fill);
      col.appendChild(dayLbl);
      dom.barChartBars.appendChild(col);
    });

    // Subject Distribution
    const distItems = [
      { label: 'P1 — Accounting', mins: subjectTotals.p1, cls: 'progress-emerald' },
      { label: 'P2 — Business Laws', mins: subjectTotals.p2, cls: 'progress-blue' },
      { label: 'P3 — Quant Aptitude', mins: subjectTotals.p3, cls: 'progress-amber' },
      { label: 'P4 — Business Economics', mins: subjectTotals.p4, cls: 'progress-emerald' },
      { label: 'Unsplit YPT Total', mins: subjectTotals.unsplit, cls: 'progress-blue' }
    ];
    dom.subjectDistContainer.innerHTML = '';
    distItems.forEach((item) => {
      if (item.label === 'Unsplit YPT Total' && item.mins === 0 && totalAllMins > 0) return;
      const pct = totalAllMins > 0 ? round1((item.mins / totalAllMins) * 100) : 0;
      const row = document.createElement('div');
      row.className = 'dist-row';
      row.innerHTML = `
        <div class="dist-head">
          <span class="dist-label">${escapeHtml(item.label)}</span>
          <span class="dist-val">${(item.mins / 60).toFixed(1)}h (${pct.toFixed(0)}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${item.cls}" style="width: ${pct}%;"></div>
        </div>
      `;
      dom.subjectDistContainer.appendChild(row);
    });
  }

  /* =========================================================
     SHAREABLE PNG SUMMARY CARD (HTML5 CANVAS 1080x1080)
     ========================================================= */
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawShareCard() {
    const canvas = dom.shareCardCanvas;
    if (!canvas) return '';
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1080;

    // Background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0b0f17');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle emerald glow top-left
    const glow = ctx.createRadialGradient(180, 120, 40, 180, 120, 520);
    glow.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
    glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Outer frame card
    roundRectPath(ctx, 56, 56, W - 112, H - 112, 36);
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();

    const todayEntry = getLog(todayKey);
    const todayMins = todayEntry.minutes || 0;
    const streaks = computeStreaks();
    const syl = computeSyllabusStats();
    const daysLeft = diffDays(todayKey, state.targetExamDate);
    const passedToday = todayMins >= TARGET_MINUTES;

    // Header
    ctx.fillStyle = '#10b981';
    ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('CA COMMAND CENTER', 112, 146);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatDisplayDate(todayKey), 112, 184);

    // Countdown Pill top-right
    const pillText = daysLeft > 0 ? `${daysLeft} DAYS TO EXAM` : daysLeft === 0 ? 'EXAM DAY' : 'CA FOUNDATION';
    roundRectPath(ctx, 680, 118, 288, 56, 28);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#60a5fa';
    ctx.textAlign = 'center';
    ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(pillText, 824, 154);
    ctx.textAlign = 'left';

    // Divider
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(112, 224);
    ctx.lineTo(W - 112, 224);
    ctx.stroke();

    // Hero section: Today's YPT Hours
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText("TODAY'S YPT STUDY TIME", 112, 288);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 132px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(formatDuration(todayMins), 112, 424);

    // Status pill next to/below hero
    const badgeW = 292;
    roundRectPath(ctx, 112, 456, badgeW, 50, 25);
    ctx.fillStyle = passedToday ? 'rgba(16,185,129,0.16)' : todayMins > 0 ? 'rgba(245,158,11,0.16)' : 'rgba(239,68,68,0.16)';
    ctx.fill();
    ctx.strokeStyle = passedToday ? '#10b981' : todayMins > 0 ? '#f59e0b' : '#ef4444';
    ctx.stroke();
    ctx.fillStyle = passedToday ? '#10b981' : todayMins > 0 ? '#f59e0b' : '#ef4444';
    ctx.font = '700 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      passedToday ? '9H+ TARGET PASSED' : todayMins > 0 ? `${TARGET_MINUTES - todayMins}M TO 9H GOAL` : 'TARGET: 540 MIN',
      112 + badgeW / 2,
      489
    );
    ctx.textAlign = 'left';

    // Target bar
    const barX = 112;
    const barY = 538;
    const barW = W - 224;
    const barH = 22;
    roundRectPath(ctx, barX, barY, barW, barH, 11);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    const ratio = Math.min(1, todayMins / TARGET_MINUTES);
    if (ratio > 0) {
      roundRectPath(ctx, barX, barY, Math.max(22, barW * ratio), barH, 11);
      ctx.fillStyle = passedToday ? '#10b981' : '#f59e0b';
      ctx.fill();
    }

    // 3 Stat Tiles
    const tileY = 598;
    const tileW = 268;
    const tileH = 148;
    const tiles = [
      { label: '9H+ STREAK', val: `${streaks.currentStreak}d`, color: '#10b981' },
      { label: 'BEST STREAK', val: `${streaks.bestStreak}d`, color: '#f8fafc' },
      { label: 'SYLLABUS DONE', val: `${syl.overallPct.toFixed(1)}%`, color: '#60a5fa' }
    ];
    tiles.forEach((t, i) => {
      const tx = 112 + i * (tileW + 26);
      roundRectPath(ctx, tx, tileY, tileW, tileH, 20);
      ctx.fillStyle = '#0e1422';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 19px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(t.label, tx + 26, tileY + 46);

      ctx.fillStyle = t.color;
      ctx.font = '800 54px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(t.val, tx + 26, tileY + 114);
    });

    // Mini 4-Paper Syllabus Bars
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('ICAI 4-PAPER PROGRESS', 112, 804);

    PAPERS.forEach((paper, idx) => {
      const py = 824 + idx * 38;
      const pPct = syl.byPaper[paper.code].pct;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(paper.code, 112, py + 17);

      const trackX = 166;
      const trackW = 280;
      roundRectPath(ctx, trackX, py + 3, trackW, 14, 7);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      if (pPct > 0) {
        roundRectPath(ctx, trackX, py + 3, Math.max(14, (trackW * pPct) / 100), 14, 7);
        ctx.fillStyle = pPct >= 75 ? '#10b981' : pPct >= 35 ? '#f59e0b' : '#3b82f6';
        ctx.fill();
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`${pPct.toFixed(0)}%`, trackX + trackW + 14, py + 17);
    });

    // 14-day sparkline right half
    const spX = 560;
    const spY = 824;
    const spW = 408;
    const spH = 128;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('LAST 14 DAYS', spX, 804);

    // Dashed 9h line at 75% (12h scale)
    const lineY = spY + spH * 0.25;
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(16,185,129,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(spX, lineY);
    ctx.lineTo(spX + spW, lineY);
    ctx.stroke();
    ctx.restore();

    const barGap = 8;
    const singleW = (spW - barGap * 13) / 14;
    for (let i = 13; i >= 0; i--) {
      const m = getLog(addDays(todayKey, -i)).minutes || 0;
      const idx = 13 - i;
      const bh = m > 0 ? Math.max(6, Math.min(spH, (m / 720) * spH)) : 4;
      const bx = spX + idx * (singleW + barGap);
      const by = spY + spH - bh;
      roundRectPath(ctx, bx, by, singleW, bh, 4);
      ctx.fillStyle = m >= TARGET_MINUTES ? '#10b981' : m > 0 ? '#f59e0b' : '#1e293b';
      ctx.fill();
    }

    // Footer
    ctx.fillStyle = '#64748b';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('First Attempt • 9h+ Daily Discipline • CA Foundation', 112, 992);

    ctx.fillStyle = '#10b981';
    ctx.textAlign = 'right';
    ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('#YPT #CAFoundation', W - 112, 992);
    ctx.textAlign = 'left';

    lastShareDataUrl = canvas.toDataURL('image/png');
    return lastShareDataUrl;
  }

  function downloadShareCard() {
    drawShareCard();
    const canvas = dom.shareCardCanvas;
    if (!canvas) return;
    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        triggerDownload(url, `ca-study-card-${todayKey}.png`, true);
        dom.downloadShareCardBtn.classList.remove('hidden');
        showToast('Shareable PNG card downloaded!', 'emerald');
      }, 'image/png');
    } else if (lastShareDataUrl) {
      triggerDownload(lastShareDataUrl, `ca-study-card-${todayKey}.png`, false);
      dom.downloadShareCardBtn.classList.remove('hidden');
      showToast('Shareable PNG card downloaded!', 'emerald');
    }
  }

  /* =========================================================
     BACKUP EXPORT / IMPORT (.JSON)
     ========================================================= */
  function triggerDownload(url, filename, shouldRevoke) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (shouldRevoke) {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  function exportBackupJson() {
    try {
      const payload = JSON.stringify(state, null, 2);
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `ca-command-center-backup-${todayKey}.json`, true);
      showToast('Backup exported (.json). Keep it safe!', 'emerald');
    } catch {
      showToast('Failed to export backup.', 'crimson');
    }
  }

  function importBackupJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Invalid backup structure');
        }
        const hasKnownKey =
          'logs' in parsed || 'syllabus' in parsed || 'mocks' in parsed || 'targetExamDate' in parsed || 'settings' in parsed;
        if (!hasKnownKey) {
          throw new Error('Unrecognized backup schema');
        }

        state = sanitizeState(parsed);
        saveState();
        syncSettingsModalUI();
        renderHeader();
        renderYptView();
        renderSyllabus();
        renderMocks();
        if (activeView === 'analytics') {
          renderAnalytics();
          drawShareCard();
        }
        const logCount = Object.keys(state.logs).length;
        showToast(`Backup imported: ${logCount} study log(s), ${state.mocks.length} mock(s).`, 'emerald');
      } catch {
        showToast('Invalid JSON backup file. Nothing was overwritten.', 'crimson');
      } finally {
        dom.importBackupInput.value = '';
      }
    };
    reader.onerror = () => {
      showToast('Could not read the selected backup file.', 'crimson');
      dom.importBackupInput.value = '';
    };
    reader.readAsText(file);
  }

  /* =========================================================
     SETTINGS, WEB NOTIFICATIONS & .ICS CALENDAR ALARMS
     ========================================================= */
  function updateNotificationBadge() {
    if (!dom.notifPermBadge) return;
    if (!('Notification' in window)) {
      dom.notifPermBadge.textContent = 'Unsupported';
      dom.notifPermBadge.className = 'badge badge-amber';
      return;
    }
    const perm = Notification.permission;
    if (perm === 'granted') {
      dom.notifPermBadge.textContent = 'Allowed';
      dom.notifPermBadge.className = 'badge badge-emerald';
    } else if (perm === 'denied') {
      dom.notifPermBadge.textContent = 'Blocked';
      dom.notifPermBadge.className = 'badge badge-crimson';
    } else {
      dom.notifPermBadge.textContent = 'Not Enabled';
      dom.notifPermBadge.className = 'badge badge-slate';
    }
  }

  function syncSettingsModalUI() {
    dom.modalTargetExamDate.value = state.targetExamDate;
    dom.morningReminderTime.value = state.settings.morningReminderTime;
    dom.nightReminderTime.value = state.settings.nightReminderTime;
    dom.remindersEnabledToggle.checked = Boolean(state.settings.remindersEnabled);
    updateNotificationBadge();
  }

  function openSettingsModal() {
    syncSettingsModalUI();
    dom.settingsModal.classList.remove('hidden');
  }

  function closeSettingsModal() {
    dom.settingsModal.classList.add('hidden');
    if (resetArmedTimer) {
      window.clearTimeout(resetArmedTimer);
      resetArmedTimer = null;
      dom.resetDataBtn.classList.remove('armed');
      dom.resetDataBtn.textContent = 'Reset All Local Data';
    }
  }

  async function requestNotificationPermission() {
    if (!('Notification' in window)) {
      showToast('Notifications are not supported in this browser. Use the .ics download instead.', 'amber');
      return false;
    }
    try {
      const result = await Notification.requestPermission();
      updateNotificationBadge();
      if (result === 'granted') {
        state.settings.remindersEnabled = true;
        dom.remindersEnabledToggle.checked = true;
        saveState();
        showToast('Notifications enabled!', 'emerald');
        return true;
      }
      showToast('Notification permission denied. Download the .ics calendar alarms instead.', 'amber');
      return false;
    } catch {
      showToast('Could not request notification permission.', 'amber');
      return false;
    }
  }

  async function fireNotification(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    try {
      if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, {
            body,
            icon: './icon.svg',
            badge: './icon.svg',
            tag: `ca-tracker-${Date.now()}`
          });
          return true;
        }
      }
    } catch {
      // Fallback to window Notification constructor
    }
    try {
      new Notification(title, { body });
      return true;
    } catch {
      return false;
    }
  }

  async function handleTestNotification() {
    if (!('Notification' in window)) {
      showToast('Web Notifications unsupported here — download the .ics alarms for your phone!', 'amber');
      return;
    }
    if (Notification.permission !== 'granted') {
      const ok = await requestNotificationPermission();
      if (!ok) return;
    }
    const sent = await fireNotification(
      'CA Command Center — Test Alarm',
      `Current 9h+ Streak: ${computeStreaks().currentStreak}d • Stay locked in for your first attempt!`
    );
    if (sent) {
      showToast('Test notification sent!', 'emerald');
    } else {
      showToast('Browser blocked the notification preview. Check OS notification settings.', 'amber');
    }
  }

  function formatIcsUtcStamp(date) {
    const y = date.getUTCFullYear();
    const mo = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    const h = String(date.getUTCHours()).padStart(2, '0');
    const mi = String(date.getUTCMinutes()).padStart(2, '0');
    const s = String(date.getUTCSeconds()).padStart(2, '0');
    return `${y}${mo}${d}T${h}${mi}${s}Z`;
  }

  function formatIcsLocalStart(dateKey, hhmm) {
    const dateCompact = dateKey.replace(/-/g, '');
    const [hh, mm] = hhmm.split(':');
    return `${dateCompact}T${hh}${mm}00`;
  }

  function downloadIcsReminders() {
    const morning = isValidTimeStr(state.settings.morningReminderTime) ? state.settings.morningReminderTime : '06:00';
    const night = isValidTimeStr(state.settings.nightReminderTime) ? state.settings.nightReminderTime : '22:00';
    const dtStamp = formatIcsUtcStamp(new Date());
    const startDate = todayKey;

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CA Command Center//Daily Discipline//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:CA Command Center Daily Alarms',
      'BEGIN:VEVENT',
      `UID:ca-morning-start-${startDate}@ca-command-center.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatIcsLocalStart(startDate, morning)}`,
      'DURATION:PT15M',
      'RRULE:FREQ=DAILY',
      'SUMMARY:CA Study Start — Lock YPT & Aim for 9h+',
      'DESCRIPTION:Open YPT with Allowed Apps locked and start Session 1 toward your 540-minute daily Iron Streak.',
      'BEGIN:VALARM',
      'TRIGGER:PT0S',
      'ACTION:DISPLAY',
      'DESCRIPTION:Time to lock YPT and start your 9h+ CA Foundation day!',
      'END:VALARM',
      'END:VEVENT',
      'BEGIN:VEVENT',
      `UID:ca-night-ypt-${startDate}@ca-command-center.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatIcsLocalStart(startDate, night)}`,
      'DURATION:PT15M',
      'RRULE:FREQ=DAILY',
      'SUMMARY:Upload YPT Screenshot — CA Command Center',
      'DESCRIPTION:Upload today\'s YPT screenshot, tick your 3 daily non-negotiables, and set tomorrow\'s targets.',
      'BEGIN:VALARM',
      'TRIGGER:PT0S',
      'ACTION:DISPLAY',
      'DESCRIPTION:Upload your YPT screenshot before midnight to protect your 9h+ streak!',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      ''
    ];

    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, 'ca-command-center-reminders.ics', true);
    showToast('Downloaded .ics reminders — open it to add daily alarms to Google/Apple Calendar!', 'emerald');
  }

  function checkMidnightAndReminders() {
    const now = new Date();
    const freshKey = getLocalDateKey(now);

    if (freshKey !== todayKey) {
      const wasOnToday = selectedLogDate === todayKey;
      todayKey = freshKey;
      if (wasOnToday) selectedLogDate = todayKey;
      renderHeader();
      renderYptView();
      if (activeView === 'analytics') {
        renderAnalytics();
        drawShareCard();
      }
    }

    if (!state.settings.remindersEnabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (hhmm === state.settings.morningReminderTime && state.settings.lastMorningNotified !== todayKey) {
      state.settings.lastMorningNotified = todayKey;
      saveState();
      fireNotification('CA Study Start — Lock YPT', 'Target: 540 focused minutes (9h+) today. Protect your Iron Streak!');
    }
    if (hhmm === state.settings.nightReminderTime && state.settings.lastNightNotified !== todayKey) {
      state.settings.lastNightNotified = todayKey;
      saveState();
      const mins = getLog(todayKey).minutes || 0;
      fireNotification(
        'Upload YPT Screenshot',
        mins >= TARGET_MINUTES
          ? `Awesome! ${formatDuration(mins)} already logged today. Verify checklist & plan tomorrow.`
          : `Only ${TARGET_MINUTES - mins} min left to hit 9h+. Upload your YPT screenshot now!`
      );
    }
  }

  /* =========================================================
     EVENT BINDINGS
     ========================================================= */
  function bindEvents() {
    // Nav tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Header exam date + modal exam date sync
    function onExamDateChange(val) {
      if (!isValidDateKey(val)) return;
      state.targetExamDate = val;
      saveState();
      renderHeader();
      if (activeView === 'analytics') drawShareCard();
    }
    dom.targetExamDate.addEventListener('change', (e) => onExamDateChange(e.target.value));
    dom.modalTargetExamDate.addEventListener('change', (e) => onExamDateChange(e.target.value));

    // Backup export / import
    dom.exportBackupBtn.addEventListener('click', exportBackupJson);
    dom.modalExportBtn.addEventListener('click', exportBackupJson);
    dom.importBackupBtn.addEventListener('click', () => dom.importBackupInput.click());
    dom.modalImportBtn.addEventListener('click', () => dom.importBackupInput.click());
    dom.importBackupInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) importBackupJson(file);
    });

    // Settings modal
    dom.openSettingsBtn.addEventListener('click', openSettingsModal);
    dom.closeSettingsBtn.addEventListener('click', closeSettingsModal);
    dom.settingsModal.addEventListener('click', (e) => {
      if (e.target === dom.settingsModal) closeSettingsModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !dom.settingsModal.classList.contains('hidden')) {
        closeSettingsModal();
      }
    });

    dom.morningReminderTime.addEventListener('change', () => {
      if (isValidTimeStr(dom.morningReminderTime.value)) {
        state.settings.morningReminderTime = dom.morningReminderTime.value;
        saveState();
      }
    });
    dom.nightReminderTime.addEventListener('change', () => {
      if (isValidTimeStr(dom.nightReminderTime.value)) {
        state.settings.nightReminderTime = dom.nightReminderTime.value;
        saveState();
      }
    });
    dom.remindersEnabledToggle.addEventListener('change', async () => {
      if (dom.remindersEnabledToggle.checked && ('Notification' in window) && Notification.permission !== 'granted') {
        const ok = await requestNotificationPermission();
        if (!ok) {
          dom.remindersEnabledToggle.checked = false;
          state.settings.remindersEnabled = false;
          saveState();
          return;
        }
      }
      state.settings.remindersEnabled = dom.remindersEnabledToggle.checked;
      saveState();
    });
    dom.enableNotifBtn.addEventListener('click', requestNotificationPermission);
    dom.testNotifBtn.addEventListener('click', handleTestNotification);
    dom.downloadIcsBtn.addEventListener('click', downloadIcsReminders);

    dom.resetDataBtn.addEventListener('click', () => {
      if (!dom.resetDataBtn.classList.contains('armed')) {
        dom.resetDataBtn.classList.add('armed');
        dom.resetDataBtn.textContent = 'Click Again to Confirm Reset';
        resetArmedTimer = window.setTimeout(() => {
          dom.resetDataBtn.classList.remove('armed');
          dom.resetDataBtn.textContent = 'Reset All Local Data';
          resetArmedTimer = null;
        }, 4000);
        return;
      }
      window.clearTimeout(resetArmedTimer);
      resetArmedTimer = null;
      dom.resetDataBtn.classList.remove('armed');
      dom.resetDataBtn.textContent = 'Reset All Local Data';
      state = createDefaultState();
      saveState();
      clearScreenshotUi();
      renderHeader();
      renderYptView();
      renderSyllabus();
      renderMocks();
      renderAnalytics();
      drawShareCard();
      closeSettingsModal();
      showToast('All local data reset cleanly.', 'amber');
    });

    // View 1: Date stepper
    dom.logDateInput.addEventListener('change', () => {
      if (isValidDateKey(dom.logDateInput.value)) {
        selectedLogDate = dom.logDateInput.value;
        renderYptView();
      } else {
        dom.logDateInput.value = selectedLogDate;
      }
    });
    dom.logDatePrevBtn.addEventListener('click', () => {
      selectedLogDate = addDays(selectedLogDate, -1);
      renderYptView();
    });
    dom.logDateNextBtn.addEventListener('click', () => {
      selectedLogDate = addDays(selectedLogDate, 1);
      renderYptView();
    });
    dom.logDateTodayBtn.addEventListener('click', () => {
      selectedLogDate = todayKey;
      renderYptView();
    });

    // View 1: OCR File Upload / Drag & Drop / Clipboard Paste
    dom.yptFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleYptImageFile(file);
    });

    dom.ocrDropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.yptFileInput.click();
      }
    });

    ['dragenter', 'dragover'].forEach((evt) => {
      dom.ocrDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dom.ocrDropzone.classList.add('drag-over');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dom.ocrDropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dom.ocrDropzone.classList.remove('drag-over');
      });
    });
    dom.ocrDropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleYptImageFile(file);
    });

    dom.clearScreenshotBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      clearScreenshotUi();
    });

    document.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) {
            if (activeView !== 'ypt') switchView('ypt');
            handleYptImageFile(blob);
            e.preventDefault();
          }
          break;
        }
      }
    });

    // View 1: Study time verification & subject split
    [dom.inputHours, dom.inputMinutes].forEach((input) => {
      input.addEventListener('input', () => {
        logInputMode = 'total';
        lastLogSource = 'manual';
        updateLogModeBadge();
      });
    });

    document.querySelectorAll('.chip-btn[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const curTotal = clampInt(dom.inputHours.value, 0, 18, 0) * 60 + clampInt(dom.inputMinutes.value, 0, 59, 0);
        let next = curTotal;
        const p = btn.dataset.preset;
        if (p === 'add30') next = Math.min(1080, curTotal + 30);
        else if (p === 'add60') next = Math.min(1080, curTotal + 60);
        else if (p === 'goal9') next = TARGET_MINUTES;
        else if (p === 'zero') next = 0;

        dom.inputHours.value = String(Math.floor(next / 60));
        dom.inputMinutes.value = String(next % 60);
        logInputMode = 'total';
        lastLogSource = 'manual';
        updateLogModeBadge();
      });
    });

    [dom.subjP1, dom.subjP2, dom.subjP3, dom.subjP4].forEach((input) => {
      input.addEventListener('input', () => {
        updateSubjectSplitUI(true);
      });
    });

    dom.clearSplitBtn.addEventListener('click', () => {
      [dom.subjP1, dom.subjP2, dom.subjP3, dom.subjP4].forEach((el) => {
        el.value = '';
      });
      logInputMode = 'total';
      updateSubjectSplitUI(false);
    });

    dom.studyLogForm.addEventListener('submit', handleSaveStudyLog);

    [dom.chkYptLocked, dom.chkHandwritten, dom.chkTargetsSet].forEach((chk) => {
      chk.addEventListener('change', handleChecklistToggle);
    });

    // View 2: Syllabus filters
    dom.syllabusSearch.addEventListener('input', () => {
      syllabusSearchTerm = dom.syllabusSearch.value;
      renderSyllabus();
    });
    dom.syllabusPaperFilter.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.syllabusPaperFilter.querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        syllabusPaperFilter = btn.dataset.paper;
        renderSyllabus();
      });
    });
    dom.syllabusConfidenceFilter.addEventListener('change', () => {
      syllabusConfFilter = dom.syllabusConfidenceFilter.value;
      renderSyllabus();
    });
    dom.expandAllPapersBtn.addEventListener('click', () => {
      PAPERS.forEach((p) => openPapers.add(p.code));
      renderSyllabus();
    });
    dom.collapseAllPapersBtn.addEventListener('click', () => {
      openPapers.clear();
      renderSyllabus();
    });

    // View 3: Mocks
    [dom.mockPaper, dom.mockMaxMarks, dom.mockRawMarks, dom.mockCorrect, dom.mockWrong].forEach((el) => {
      el.addEventListener('input', computeMockFormPreview);
      el.addEventListener('change', computeMockFormPreview);
    });
    dom.mockForm.addEventListener('submit', handleSaveMock);
    dom.mockFilterPills.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.mockFilterPills.querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        mockPaperFilter = btn.dataset.paper;
        renderMocks();
      });
    });

    // View 4: Analytics & Share card
    dom.heatmapEditDayBtn.addEventListener('click', () => {
      selectedLogDate = selectedHeatmapDate;
      switchView('ypt');
    });
    dom.generateShareCardBtn.addEventListener('click', downloadShareCard);
    dom.downloadShareCardBtn.addEventListener('click', downloadShareCard);

    // Visibility + midnight refresh
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkMidnightAndReminders();
    });
  }

  /* =========================================================
     SERVICE WORKER REGISTRATION (HTTP/HTTPS ONLY)
     ========================================================= */
  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  /* =========================================================
     BOOTSTRAP
     ========================================================= */
  function init() {
    cacheDom();
    bindEvents();
    registerServiceWorker();

    if (storageWarningShown) {
      showToast('Previous local data could not be parsed; initialized a clean workspace.', 'amber');
    }

    renderHeader();
    renderYptView();
    renderSyllabus();
    renderMocks();
    updateNotificationBadge();

    // Update OCR badge once deferred Tesseract script finishes loading
    window.addEventListener('load', updateOcrAvailabilityBanner);

    // Periodic midnight rollover & notification checker (every 25s)
    window.setInterval(checkMidnightAndReminders, 25000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
