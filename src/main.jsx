import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Award,
  BadgeCheck,
  Bookmark,
  BookOpen,
  Brain,
  Check,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Flame,
  Home,
  Leaf,
  Library,
  Lock,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  User,
} from 'lucide-react';
import courses from './data/courses.json';
import knowledgeCards from './data/knowledgeCards.json';
import knowledgePoints from './data/knowledgePoints.json';
import lessons from './data/lessons.json';
import modules from './data/modules.json';
import questions from './data/questions.json';
import {
  getCurrentSession,
  isSupabaseConfigured,
  loadRemoteProgress,
  onAuthStateChange,
  readLocalProgress,
  recordQuestionAttempt,
  saveRemoteProgress,
  signInWithEmail,
  signOut,
  submitFeedback,
  writeLocalProgress,
} from './lib/progressStore';
import './styles.css';

const TODAY = new Date().toISOString().slice(0, 10);

const lessonById = new Map(lessons.map((lesson) => [lesson.id, lesson]));
const moduleById = new Map(modules.map((module) => [module.id, module]));
const questionById = new Map(questions.map((question) => [question.id, question]));
const knowledgePointById = new Map(knowledgePoints.map((point) => [point.id, point]));
const cardByKnowledgePointId = new Map(knowledgeCards.map((card) => [card.knowledgePointId, card]));

const orderedLessons = [...lessons].sort((a, b) => a.order - b.order);
const defaultCompletedLessonIds = ['lesson_tcm_worldview', 'lesson_pattern_treatment'];

function createInitialProgress() {
  const completedLessonIds = defaultCompletedLessonIds;
  const currentLessonId = 'lesson_yin_yang_definition';
  const mastery = Object.fromEntries(
    knowledgePoints.map((point) => [
      point.id,
      {
        score: completedLessonIds.includes(findLessonByPrimaryKnowledge(point.id)?.id) ? 76 : 36,
        correctCount: 0,
        wrongCount: 0,
        status: completedLessonIds.includes(findLessonByPrimaryKnowledge(point.id)?.id) ? 'familiar' : 'new',
      },
    ]),
  );

  return {
    schemaVersion: 1,
    currentLessonId,
    completedLessonIds,
    totalXp: completedLessonIds.reduce((sum, lessonId) => sum + (lessonById.get(lessonId)?.xpReward ?? 0), 0),
    streakDays: 7,
    dailyGoalMinutes: courses[0].dailyMinutes,
    lastStudiedAt: TODAY,
    todayCompletedLessonIds: [],
    mastery,
    reviewTasks: [],
    settings: {
      reminderEnabled: true,
      reminderTime: '20:30',
      safetyNoticeEnabled: true,
    },
  };
}

function findLessonByPrimaryKnowledge(knowledgePointId) {
  return orderedLessons.find((lesson) => lesson.primaryKnowledgePointId === knowledgePointId);
}

function loadProgress() {
  return normalizeProgress(readLocalProgress(createInitialProgress));
}

function normalizeProgress(rawProgress) {
  try {
    const parsed = rawProgress ?? createInitialProgress();
    if (parsed.schemaVersion !== 1) return createInitialProgress();
    const initial = createInitialProgress();
    return {
      ...initial,
      ...parsed,
      settings: {
        ...initial.settings,
        ...(parsed.settings ?? {}),
      },
      todayCompletedLessonIds: parsed.lastStudiedAt === TODAY ? parsed.todayCompletedLessonIds ?? [] : [],
      lastStudiedAt: parsed.lastStudiedAt === TODAY ? parsed.lastStudiedAt : TODAY,
    };
  } catch {
    return createInitialProgress();
  }
}

function getLessonStatus(lesson, progress) {
  if (progress.completedLessonIds.includes(lesson.id)) return 'completed';
  const unlocked = lesson.prerequisiteLessonIds.every((id) => progress.completedLessonIds.includes(id));
  if (!unlocked) return 'locked';
  if (lesson.id === progress.currentLessonId) return 'current';
  return 'available';
}

function getNextLessonId(completedLessonIds) {
  return orderedLessons.find((lesson) => !completedLessonIds.includes(lesson.id))?.id ?? orderedLessons.at(-1)?.id;
}

function isQuestionCorrect(question, selectedOptionId) {
  return selectedOptionId === question.answer.optionId;
}

function getKnowledgePointLabel(point) {
  if (!point) return '知识点';
  const categoryMap = {
    basic_theory: '基础理论',
    diagnostics: '诊法',
    herbology: '中药',
    formula: '方剂',
    meridian: '经络',
    acupoint: '腧穴',
    health_preservation: '养生',
  };
  return categoryMap[point.category] ?? '知识点';
}

function App() {
  const [progress, setProgress] = useState(loadProgress);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [remoteProgressLoaded, setRemoteProgressLoaded] = useState(!isSupabaseConfigured);
  const [syncStatus, setSyncStatus] = useState(isSupabaseConfigured ? 'checking' : 'local');
  const [activeLessonId, setActiveLessonId] = useState(progress.currentLessonId);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [activeTab, setActiveTab] = useState('学习');
  const [knowledgeSearch, setKnowledgeSearch] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getCurrentSession()
      .then(({ user: currentUser }) => {
        if (cancelled) return;
        setUser(currentUser);
        setAuthReady(true);
        if (!currentUser) {
          setRemoteProgressLoaded(true);
          setSyncStatus(isSupabaseConfigured ? 'signed_out' : 'local');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setAuthReady(true);
        setRemoteProgressLoaded(true);
        setSyncStatus('error');
      });

    const unsubscribe = onAuthStateChange(({ user: nextUser }) => {
      setUser(nextUser);
      setRemoteProgressLoaded(!nextUser);
      setSyncStatus(nextUser ? 'loading' : isSupabaseConfigured ? 'signed_out' : 'local');
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    setSyncStatus('loading');
    loadRemoteProgress(user.id)
      .then((remoteProgress) => {
        if (cancelled) return;
        if (remoteProgress) {
          const normalized = normalizeProgress(remoteProgress);
          setProgress(normalized);
          setActiveLessonId(normalized.currentLessonId);
        } else {
          saveRemoteProgress(user.id, progress).catch(() => setSyncStatus('error'));
        }
        setRemoteProgressLoaded(true);
        setSyncStatus('synced');
      })
      .catch(() => {
        if (cancelled) return;
        setRemoteProgressLoaded(true);
        setSyncStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    writeLocalProgress(progress);
    if (!user || !remoteProgressLoaded) return;

    setSyncStatus('syncing');
    const saveTimer = window.setTimeout(() => {
      saveRemoteProgress(user.id, progress)
        .then(() => setSyncStatus('synced'))
        .catch(() => setSyncStatus('error'));
    }, 450);

    return () => window.clearTimeout(saveTimer);
  }, [progress, user?.id, remoteProgressLoaded]);

  const activeLesson = lessonById.get(activeLessonId) ?? lessonById.get(progress.currentLessonId) ?? orderedLessons[0];
  const activeModule = moduleById.get(activeLesson.moduleId);
  const activeKnowledgePoint = knowledgePointById.get(activeLesson.primaryKnowledgePointId);
  const activeQuestions = activeLesson.questionIds.map((id) => questionById.get(id)).filter(Boolean);
  const activeLessonStatus = getLessonStatus(activeLesson, progress);
  const safetyNoticeEnabled = progress.settings?.safetyNoticeEnabled ?? true;

  const correctCount = activeQuestions.filter((question) => isQuestionCorrect(question, selectedAnswers[question.id])).length;
  const allAnswered = activeQuestions.length > 0 && activeQuestions.every((question) => selectedAnswers[question.id]);
  const allCorrect = activeQuestions.length > 0 && correctCount === activeQuestions.length;
  const dailyProgress = Math.min(100, Math.round((progress.todayCompletedLessonIds.length / 2) * 100) || (allCorrect ? 72 : 46));

  const lessonStatuses = useMemo(
    () => orderedLessons.map((lesson) => ({ ...lesson, status: getLessonStatus(lesson, progress) })),
    [progress],
  );

  const reviewItems = useMemo(() => {
    const openTasks = progress.reviewTasks.filter((task) => !task.completedAt).slice(0, 3);
    if (openTasks.length > 0) {
      return openTasks.map((task) => {
        const point = knowledgePointById.get(task.knowledgePointId);
        const mastery = progress.mastery[task.knowledgePointId]?.score ?? 40;
        return {
          id: task.id,
          term: point?.title ?? '待复习知识点',
          mastery,
          due: '错题',
          type: '重点',
          taskId: task.id,
          knowledgePointId: task.knowledgePointId,
        };
      });
    }

    return knowledgePoints
      .map((point) => ({
        id: `seed_${point.id}`,
        term: point.title,
        mastery: progress.mastery[point.id]?.score ?? 36,
        due: (progress.mastery[point.id]?.score ?? 36) >= 70 ? '轻复习' : '今日',
        type: getKnowledgePointLabel(point),
        knowledgePointId: point.id,
      }))
      .sort((a, b) => a.mastery - b.mastery)
      .slice(0, 3);
  }, [progress]);

  const visibleKnowledgeCards = useMemo(() => {
    const primaryCard = cardByKnowledgePointId.get(activeLesson.primaryKnowledgePointId);
    const supportingCards = activeLesson.supportingKnowledgePointIds
      .map((id) => cardByKnowledgePointId.get(id))
      .filter(Boolean);
    const fallbackCards = knowledgeCards.slice(0, 5);
    return [primaryCard, ...supportingCards, ...fallbackCards]
      .filter(Boolean)
      .filter((card, index, array) => array.findIndex((item) => item.id === card.id) === index)
      .slice(0, 4);
  }, [activeLesson]);

  const profileStats = useMemo(() => {
    const masteredCount = Object.values(progress.mastery).filter((item) => item.score >= 86).length;
    const familiarCount = Object.values(progress.mastery).filter((item) => item.score >= 70).length;
    const completionRate = Math.round((progress.completedLessonIds.length / orderedLessons.length) * 100);
    const averageMastery = Math.round(
      Object.values(progress.mastery).reduce((sum, item) => sum + item.score, 0) / Object.values(progress.mastery).length,
    );

    return {
      masteredCount,
      familiarCount,
      completionRate,
      averageMastery,
      completedLessons: progress.completedLessonIds.length,
      totalLessons: orderedLessons.length,
    };
  }, [progress]);

  const libraryCards = useMemo(() => {
    const query = knowledgeSearch.trim().toLowerCase();
    return knowledgeCards
      .map((card) => {
        const point = knowledgePointById.get(card.knowledgePointId);
        return {
          ...card,
          point,
          mastery: progress.mastery[card.knowledgePointId]?.score ?? 36,
        };
      })
      .filter((card) => {
        if (!query) return true;
        return [card.title, card.oneLineSummary, card.explanation, card.point?.title, ...(card.point?.aliases ?? [])]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));
      });
  }, [knowledgeSearch, progress.mastery]);

  const globalSearchResults = useMemo(() => {
    const query = globalSearch.trim().toLowerCase();
    if (!query) return [];

    const lessonResults = orderedLessons
      .filter((lesson) => {
        const module = moduleById.get(lesson.moduleId);
        return [lesson.title, lesson.shortTitle, module?.title, module?.stageTitle]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));
      })
      .map((lesson) => ({
        id: `lesson_${lesson.id}`,
        type: 'lesson',
        title: lesson.title,
        meta: `${moduleById.get(lesson.moduleId)?.title ?? '课程'} · ${getLessonStatus(lesson, progress) === 'locked' ? '未解锁' : `${lesson.xpReward} XP`}`,
        lessonId: lesson.id,
        locked: getLessonStatus(lesson, progress) === 'locked',
      }));

    const cardResults = knowledgeCards
      .filter((card) => {
        const point = knowledgePointById.get(card.knowledgePointId);
        return [card.title, card.oneLineSummary, card.explanation, point?.title, ...(point?.aliases ?? [])]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));
      })
      .map((card) => ({
        id: `card_${card.id}`,
        type: 'card',
        title: card.title,
        meta: `${getKnowledgePointLabel(knowledgePointById.get(card.knowledgePointId))} · 掌握 ${progress.mastery[card.knowledgePointId]?.score ?? 36}`,
        knowledgePointId: card.knowledgePointId,
      }));

    return [...lessonResults, ...cardResults].slice(0, 8);
  }, [globalSearch, progress]);

  const handleSelectLesson = (lesson) => {
    if (getLessonStatus(lesson, progress) === 'locked') return;
    setActiveLessonId(lesson.id);
    setSelectedAnswers({});
  };

  const handleAnswer = (question, optionId) => {
    setSelectedAnswers((current) => ({ ...current, [question.id]: optionId }));

    const isCorrect = isQuestionCorrect(question, optionId);

    if (user) {
      recordQuestionAttempt(user.id, {
        questionId: question.id,
        lessonId: activeLesson.id,
        selectedAnswer: { optionId },
        isCorrect,
      }).catch(() => setSyncStatus('error'));
    }

    if (isCorrect) {
      setProgress((current) => updateMasteryForQuestion(current, question, true));
      return;
    }

    setProgress((current) => {
      const updated = updateMasteryForQuestion(current, question, false);
      const newTasks = question.knowledgePointIds
        .filter((knowledgePointId) => !updated.reviewTasks.some((task) => !task.completedAt && task.questionId === question.id && task.knowledgePointId === knowledgePointId))
        .map((knowledgePointId) => ({
          id: `review_${question.id}_${knowledgePointId}_${Date.now()}`,
          questionId: question.id,
          knowledgePointId,
          source: 'wrong_answer',
          dueAt: TODAY,
          priority: Math.min(5, question.reviewWeight ?? 3),
        }));
      return { ...updated, reviewTasks: [...newTasks, ...updated.reviewTasks] };
    });
  };

  const completeLesson = () => {
    if (!allCorrect || activeLessonStatus === 'locked') return;

    setProgress((current) => {
      const alreadyCompleted = current.completedLessonIds.includes(activeLesson.id);
      const completedLessonIds = alreadyCompleted ? current.completedLessonIds : [...current.completedLessonIds, activeLesson.id];
      const todayCompletedLessonIds = current.todayCompletedLessonIds.includes(activeLesson.id)
        ? current.todayCompletedLessonIds
        : [...current.todayCompletedLessonIds, activeLesson.id];
      const nextLessonId = getNextLessonId(completedLessonIds) ?? activeLesson.id;
      const boostedMastery = boostLessonMastery(current.mastery, activeLesson);

      return {
        ...current,
        completedLessonIds,
        todayCompletedLessonIds,
        currentLessonId: nextLessonId,
        totalXp: alreadyCompleted ? current.totalXp : current.totalXp + activeLesson.xpReward,
        streakDays: todayCompletedLessonIds.length > 0 && current.lastStudiedAt !== TODAY ? current.streakDays + 1 : current.streakDays,
        lastStudiedAt: TODAY,
        mastery: boostedMastery,
      };
    });

    const nextLessonId = getNextLessonId([...progress.completedLessonIds, activeLesson.id]);
    if (nextLessonId) setActiveLessonId(nextLessonId);
    setSelectedAnswers({});
  };

  const completeReview = () => {
    const taskIds = new Set(reviewItems.map((item) => item.taskId).filter(Boolean));
    const knowledgePointIds = reviewItems.map((item) => item.knowledgePointId).filter(Boolean);

    setProgress((current) => {
      const mastery = { ...current.mastery };
      knowledgePointIds.forEach((id) => {
        const currentMastery = mastery[id] ?? { score: 36, correctCount: 0, wrongCount: 0, status: 'new' };
        const score = Math.min(100, currentMastery.score + 8);
        mastery[id] = {
          ...currentMastery,
          score,
          correctCount: currentMastery.correctCount + 1,
          status: score >= 86 ? 'mastered' : score >= 70 ? 'familiar' : 'learning',
          lastReviewedAt: TODAY,
        };
      });

      return {
        ...current,
        mastery,
        reviewTasks: current.reviewTasks.map((task) => (taskIds.has(task.id) ? { ...task, completedAt: TODAY } : task)),
      };
    });
  };

  const handleOpenKnowledgeLesson = (knowledgePointId) => {
    const targetLesson = findLessonByPrimaryKnowledge(knowledgePointId);
    if (!targetLesson) return;
    if (getLessonStatus(targetLesson, progress) === 'locked') return;
    setActiveLessonId(targetLesson.id);
    setSelectedAnswers({});
    setActiveTab('学习');
  };

  const handleOpenSearchResult = (result) => {
    setGlobalSearch('');

    if (result.type === 'lesson') {
      const targetLesson = lessonById.get(result.lessonId);
      if (!targetLesson || result.locked) {
        setActiveTab('知识库');
        return;
      }
      setActiveLessonId(targetLesson.id);
      setSelectedAnswers({});
      setActiveTab('学习');
      return;
    }

    setKnowledgeSearch(result.title);
    handleOpenKnowledgeLesson(result.knowledgePointId);
    const targetLesson = findLessonByPrimaryKnowledge(result.knowledgePointId);
    if (!targetLesson || getLessonStatus(targetLesson, progress) === 'locked') {
      setActiveTab('知识库');
    }
  };

  const updateDailyGoal = (minutes) => {
    setProgress((current) => ({ ...current, dailyGoalMinutes: minutes }));
  };

  const resetProgress = () => {
    const initial = createInitialProgress();
    setProgress(initial);
    setActiveLessonId(initial.currentLessonId);
    setSelectedAnswers({});
    setActiveTab('学习');
  };

  const handleSignIn = async (email) => {
    setSyncStatus('authenticating');
    await signInWithEmail(email);
    setSyncStatus('magic_link_sent');
  };

  const handleSignOut = async () => {
    await signOut();
    setUser(null);
    setSyncStatus(isSupabaseConfigured ? 'signed_out' : 'local');
  };

  const handleSubmitFeedback = async (feedback) => {
    await submitFeedback(user?.id, feedback);
  };

  const updateSettings = (settingsPatch) => {
    setProgress((current) => ({
      ...current,
      settings: {
        ...createInitialProgress().settings,
        ...(current.settings ?? {}),
        ...settingsPatch,
      },
    }));
  };

  const renderActiveView = () => {
    if (activeTab === '复习') {
      return (
        <ReviewPage
          reviewItems={reviewItems}
          progress={progress}
          onCompleteReview={completeReview}
          onOpenKnowledgeLesson={handleOpenKnowledgeLesson}
        />
      );
    }

    if (activeTab === '知识库') {
      return (
        <KnowledgeLibraryPage
          cards={libraryCards}
          search={knowledgeSearch}
          onSearchChange={setKnowledgeSearch}
          onOpenKnowledgeLesson={handleOpenKnowledgeLesson}
        />
      );
    }

    if (activeTab === '我的') {
      return (
        <ProfilePage
          course={courses[0]}
          progress={progress}
          stats={profileStats}
          user={user}
          authReady={authReady}
          syncStatus={syncStatus}
          onGoalChange={updateDailyGoal}
          onResetProgress={resetProgress}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSubmitFeedback={handleSubmitFeedback}
        />
      );
    }

    return (
      <div className="content-grid">
        <CourseMap
          activeLessonId={activeLesson.id}
          lessons={lessonStatuses}
          onSelectLesson={handleSelectLesson}
        />

        <LessonPanel
          lesson={activeLesson}
          module={activeModule}
          knowledgePoint={activeKnowledgePoint}
          questions={activeQuestions}
          selectedAnswers={selectedAnswers}
          status={activeLessonStatus}
          allAnswered={allAnswered}
          allCorrect={allCorrect}
          correctCount={correctCount}
          onAnswer={handleAnswer}
          onComplete={completeLesson}
          safetyNoticeEnabled={safetyNoticeEnabled}
        />

        <RightRail
          reviewItems={reviewItems}
          knowledgeCards={visibleKnowledgeCards}
          mastery={progress.mastery}
          onCompleteReview={completeReview}
          safetyNoticeEnabled={safetyNoticeEnabled}
        />
      </div>
    );
  };

  return (
    <div className="app-shell">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="main">
        <Topbar
          activeTab={activeTab}
          activeModule={activeModule}
          activeKnowledgePoint={activeKnowledgePoint}
          globalSearch={globalSearch}
          searchResults={globalSearchResults}
          onGlobalSearchChange={setGlobalSearch}
          onOpenSearchResult={handleOpenSearchResult}
          onOpenSettings={() => setSettingsOpen(true)}
          syncStatus={syncStatus}
          user={user}
        />
        <StatusStrip course={courses[0]} progress={progress} dailyProgress={dailyProgress} />
        {renderActiveView()}
      </main>

      {settingsOpen && (
        <SettingsPanel
          progress={progress}
          onClose={() => setSettingsOpen(false)}
          onGoalChange={updateDailyGoal}
          onResetProgress={resetProgress}
          onUpdateSettings={updateSettings}
        />
      )}
    </div>
  );
}

function updateMasteryForQuestion(progress, question, isCorrect) {
  const mastery = { ...progress.mastery };
  question.knowledgePointIds.forEach((knowledgePointId) => {
    const current = mastery[knowledgePointId] ?? { score: 36, correctCount: 0, wrongCount: 0, status: 'new' };
    const score = Math.max(0, Math.min(100, current.score + (isCorrect ? 5 : -8)));
    mastery[knowledgePointId] = {
      ...current,
      score,
      correctCount: current.correctCount + (isCorrect ? 1 : 0),
      wrongCount: current.wrongCount + (isCorrect ? 0 : 1),
      status: score >= 86 ? 'mastered' : score >= 70 ? 'familiar' : score >= 45 ? 'learning' : 'review_needed',
      lastReviewedAt: TODAY,
    };
  });
  return { ...progress, mastery };
}

function boostLessonMastery(mastery, lesson) {
  const nextMastery = { ...mastery };
  [lesson.primaryKnowledgePointId, ...lesson.supportingKnowledgePointIds].forEach((knowledgePointId) => {
    const current = nextMastery[knowledgePointId] ?? { score: 36, correctCount: 0, wrongCount: 0, status: 'new' };
    const score = Math.min(100, Math.max(current.score, 78));
    nextMastery[knowledgePointId] = {
      ...current,
      score,
      status: score >= 86 ? 'mastered' : 'familiar',
      lastReviewedAt: TODAY,
    };
  });
  return nextMastery;
}

function Sidebar({ activeTab, onTabChange }) {
  return (
    <aside className="sidebar" aria-label="主导航">
      <div className="brand">
        <div className="brand-mark">
          <Leaf size={22} />
        </div>
        <div>
          <strong>杏林日课</strong>
          <span>TCM Daily</span>
        </div>
      </div>

      <nav className="nav-list">
        {[
          ['学习', Home],
          ['复习', RotateCcw],
          ['知识库', Library],
          ['我的', User],
        ].map(([label, Icon]) => (
          <button
            key={label}
            aria-label={label}
            className={`nav-item ${activeTab === label ? 'active' : ''}`}
            onClick={() => onTabChange(label)}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-note">
        <Sparkles size={18} />
        <p>今晚 20:30 会提醒你完成 10 分钟学习。</p>
      </div>
    </aside>
  );
}

function Topbar({
  activeTab,
  activeModule,
  activeKnowledgePoint,
  globalSearch,
  searchResults,
  onGlobalSearchChange,
  onOpenSearchResult,
  onOpenSettings,
  syncStatus,
  user,
}) {
  const subtitles = {
    学习: `从${activeModule?.stageTitle ?? '中医基础理论'}开始，今天继续学习“${activeKnowledgePoint?.title ?? '阴阳'}”。`,
    复习: '把错题和低掌握度知识点拉回来，今天只复习最该复习的部分。',
    知识库: '按知识点查阅概念、误区和练习入口，学过的内容会沉淀在这里。',
    我的: '查看学习进度、连续打卡、掌握度和个人目标。',
  };

  return (
    <header className="topbar">
      <div>
        <h1>{activeTab === '学习' ? '今日学习' : activeTab}</h1>
        <p>{subtitles[activeTab] ?? subtitles.学习}</p>
      </div>
      <div className="top-actions">
        <SyncBadge syncStatus={syncStatus} user={user} />
        <div className="global-search">
          <label className="search-box">
            <Search size={17} />
            <input
              value={globalSearch}
              onChange={(event) => onGlobalSearchChange(event.target.value)}
              placeholder="搜索课程 / 知识点"
            />
          </label>
          {globalSearch.trim() && (
            <div className="search-popover">
              <div className="search-popover-head">
                <span>搜索结果</span>
                <strong>{searchResults.length}</strong>
              </div>
              {searchResults.length > 0 ? (
                <div className="search-result-list">
                  {searchResults.map((result) => (
                    <button
                      key={result.id}
                      className={`search-result ${result.locked ? 'locked' : ''}`}
                      onClick={() => onOpenSearchResult(result)}
                    >
                      <span>{result.type === 'lesson' ? '关卡' : '知识卡'}</span>
                      <strong>{result.title}</strong>
                      <em>{result.meta}</em>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="empty-search">没有找到匹配内容</p>
              )}
            </div>
          )}
        </div>
        <button className="icon-button" aria-label="设置" onClick={onOpenSettings}>
          <Settings size={18} />
        </button>
      </div>
    </header>
  );
}

function SyncBadge({ syncStatus, user }) {
  const statusMap = {
    local: ['本地模式', CloudOff],
    checking: ['检查同步', Cloud],
    loading: ['读取云端', Cloud],
    syncing: ['同步中', Cloud],
    synced: ['已同步', Cloud],
    signed_out: ['未登录', CloudOff],
    authenticating: ['发送中', Cloud],
    magic_link_sent: ['邮件已发', Cloud],
    error: ['同步异常', CloudOff],
  };
  const [label, Icon] = statusMap[syncStatus] ?? statusMap.local;

  return (
    <div className={`sync-badge ${syncStatus}`} title={user?.email ?? label}>
      <Icon size={15} />
      <span>{label}</span>
    </div>
  );
}

function SettingsPanel({ progress, onClose, onGoalChange, onResetProgress, onUpdateSettings }) {
  const settings = {
    ...createInitialProgress().settings,
    ...(progress.settings ?? {}),
  };

  const handleReset = () => {
    onResetProgress();
    onClose();
  };

  return (
    <div className="settings-layer" role="presentation">
      <button className="settings-scrim" aria-label="关闭设置" onClick={onClose} />
      <aside className="settings-panel" aria-label="设置">
        <div className="settings-header">
          <div>
            <h2>设置</h2>
            <p>调整学习节奏、提醒和安全提示。</p>
          </div>
          <button className="icon-button small" aria-label="关闭设置" onClick={onClose}>
            <Check size={16} />
          </button>
        </div>

        <section className="settings-section">
          <h3>每日目标</h3>
          <div className="goal-buttons">
            {[5, 10, 20].map((minutes) => (
              <button
                key={minutes}
                className={`goal-button ${progress.dailyGoalMinutes === minutes ? 'active' : ''}`}
                onClick={() => onGoalChange(minutes)}
              >
                {minutes} 分钟
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <h3>学习提醒</h3>
          <label className="settings-toggle">
            <div>
              <strong>每日提醒</strong>
              <span>{settings.reminderEnabled ? `每天 ${settings.reminderTime}` : '已关闭'}</span>
            </div>
            <input
              type="checkbox"
              checked={settings.reminderEnabled}
              onChange={(event) => onUpdateSettings({ reminderEnabled: event.target.checked })}
            />
          </label>
          <label className="settings-field">
            <span>提醒时间</span>
            <input
              type="time"
              value={settings.reminderTime}
              disabled={!settings.reminderEnabled}
              onChange={(event) => onUpdateSettings({ reminderTime: event.target.value })}
            />
          </label>
        </section>

        <section className="settings-section">
          <h3>内容安全</h3>
          <label className="settings-toggle">
            <div>
              <strong>学习用途提示</strong>
              <span>涉及辨证、方药、穴位时保持提示</span>
            </div>
            <input
              type="checkbox"
              checked={settings.safetyNoticeEnabled}
              onChange={(event) => onUpdateSettings({ safetyNoticeEnabled: event.target.checked })}
            />
          </label>
        </section>

        <section className="settings-section">
          <h3>本地数据</h3>
          <p className="settings-muted">当前原型使用浏览器本地存储保存进度。重置后会回到默认课程起点。</p>
          <button className="secondary-button danger" onClick={handleReset}>
            重置学习记录
            <RotateCcw size={16} />
          </button>
        </section>
      </aside>
    </div>
  );
}

function StatusStrip({ course, progress, dailyProgress }) {
  return (
    <section className="status-strip" aria-label="学习状态">
      <div className="metric primary">
        <Target size={20} />
        <div>
          <span>今日目标</span>
          <strong>{progress.dailyGoalMinutes ?? course.dailyMinutes} 分钟</strong>
        </div>
      </div>
      <div className="progress-metric">
        <div className="metric-heading">
          <span>完成进度</span>
          <strong>{dailyProgress}%</strong>
        </div>
        <div className="progress-track">
          <span style={{ width: `${dailyProgress}%` }} />
        </div>
      </div>
      <div className="metric">
        <Flame size={20} />
        <div>
          <span>连续打卡</span>
          <strong>{progress.streakDays} 天</strong>
        </div>
      </div>
      <div className="metric">
        <BadgeCheck size={20} />
        <div>
          <span>总 XP</span>
          <strong>{progress.totalXp}</strong>
        </div>
      </div>
    </section>
  );
}

function CourseMap({ lessons: lessonStatuses, activeLessonId, onSelectLesson }) {
  return (
    <section className="panel learning-panel">
      <div className="panel-heading">
        <div>
          <h2>学习地图</h2>
          <p>真实课程数据 · {lessonStatuses.length} 个关卡</p>
        </div>
        <button className="text-button">
          全部路径
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="course-map">
        {lessonStatuses.map((lesson) => (
          <button
            key={lesson.id}
            className={`lesson-node ${lesson.status} ${activeLessonId === lesson.id ? 'selected' : ''}`}
            onClick={() => onSelectLesson(lesson)}
            disabled={lesson.status === 'locked'}
          >
            <span className="node-connector" aria-hidden="true" />
            <span className="node-icon">
              {lesson.status === 'completed' ? <Check size={18} /> : lesson.status === 'locked' ? <Lock size={17} /> : <BookOpen size={18} />}
            </span>
            <span className="node-copy">
              <small>{moduleById.get(lesson.moduleId)?.title ?? '课程模块'}</small>
              <strong>{lesson.title}</strong>
            </span>
            <span className="node-xp">{lesson.status === 'locked' ? '未解锁' : `${lesson.xpReward} XP`}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function LessonPanel({
  lesson,
  module,
  knowledgePoint,
  questions: lessonQuestions,
  selectedAnswers,
  status,
  allAnswered,
  allCorrect,
  correctCount,
  onAnswer,
  onComplete,
  safetyNoticeEnabled,
}) {
  const statusLabel = {
    completed: '已完成',
    current: '当前关卡',
    available: '可学习',
    locked: '未解锁',
  }[status];

  return (
    <section className="lesson-card">
      <div className="lesson-topline">
        <span>{module?.title ?? '课程模块'}</span>
        <strong>{statusLabel}</strong>
      </div>
      <h2>{lesson.title}</h2>
      <p className="lesson-summary">{knowledgePoint?.plainLanguageExplanation ?? knowledgePoint?.definitionShort}</p>

      <div className="lesson-blocks">
        {lesson.lessonBlocks.map((block, index) => (
          <LessonBlock key={`${block.type}_${index}`} block={block} />
        ))}
      </div>

      <div className="quiz-box">
        <div className="quiz-heading">
          <h3>关卡练习</h3>
          <span>
            {correctCount}/{lessonQuestions.length} 正确
          </span>
        </div>
        <div className="question-stack">
          {lessonQuestions.map((question) => (
            <QuestionItem
              key={question.id}
              question={question}
              selectedOptionId={selectedAnswers[question.id]}
              onAnswer={onAnswer}
            />
          ))}
        </div>
      </div>

      {safetyNoticeEnabled && lesson.safetyNotice && <SafetyNotice notice={lesson.safetyNotice} />}

      <button className="primary-button" onClick={onComplete} disabled={!allCorrect || status === 'locked'}>
        {status === 'completed' ? '再次复习本关' : allAnswered && allCorrect ? '完成关卡' : '答对全部题目后完成'}
        <ChevronRight size={18} />
      </button>
    </section>
  );
}

function LessonBlock({ block }) {
  if (block.type === 'compare') {
    return (
      <div className="micro-lesson">
        <h3>{block.title}</h3>
        <div className="compare-grid">
          {block.pairs.map((pair) => (
            <article key={`${pair.left}_${pair.right}`} className="compare-pair">
              <div>
                <strong>{pair.left}</strong>
                <span>{pair.right}</span>
              </div>
              <p>{pair.explanation}</p>
            </article>
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'memory_hook') {
    return (
      <div className="memory-hook">
        <Sparkles size={18} />
        <p>{block.body}</p>
      </div>
    );
  }

  return (
    <div className="micro-lesson">
      <h3>{block.title}</h3>
      <p>{block.body}</p>
      {block.everydayAnalogy && <p className="analogy">{block.everydayAnalogy}</p>}
      {block.keyTerms?.length > 0 && (
        <div className="key-terms">
          {block.keyTerms.map((term) => (
            <span key={term}>{term}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function QuestionItem({ question, selectedOptionId, onAnswer }) {
  const answered = Boolean(selectedOptionId);
  const correct = isQuestionCorrect(question, selectedOptionId);

  return (
    <article className="question-card">
      <h4>{question.prompt}</h4>
      <div className="answers">
        {question.options.map((option) => {
          const selected = selectedOptionId === option.id;
          return (
            <button
              key={option.id}
              className={`answer ${selected ? (correct ? 'correct' : 'wrong') : ''}`}
              onClick={() => onAnswer(question, option.id)}
            >
              {option.text}
            </button>
          );
        })}
      </div>
      {answered && (
        <p className={`feedback ${correct ? 'ok' : 'retry'}`}>
          {correct ? question.explanation : question.wrongAnswerExplanations?.[selectedOptionId] ?? question.explanation}
        </p>
      )}
    </article>
  );
}

function ReviewPage({ reviewItems, progress, onCompleteReview, onOpenKnowledgeLesson }) {
  const lowMasteryItems = knowledgePoints
    .map((point) => ({
      point,
      mastery: progress.mastery[point.id]?.score ?? 36,
      card: cardByKnowledgePointId.get(point.id),
    }))
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, 6);

  const openReviewCount = progress.reviewTasks.filter((task) => !task.completedAt).length;

  return (
    <div className="tab-page review-page">
      <section className="panel tab-hero">
        <div>
          <h2>今日复习队列</h2>
          <p>优先复习错题和低掌握度知识点。完成后会提升掌握度，并清理今日复习任务。</p>
        </div>
        <button className="primary-button compact-action" onClick={onCompleteReview}>
          完成今日复习
          <Check size={18} />
        </button>
      </section>

      <section className="review-layout">
        <div className="panel review-focus">
          <div className="panel-heading">
            <div>
              <h2>需要处理</h2>
              <p>{openReviewCount > 0 ? `${openReviewCount} 个错题任务待处理` : '当前无错题任务，系统推荐轻复习'}</p>
            </div>
            <RotateCcw size={19} />
          </div>
          <div className="review-task-grid">
            {reviewItems.map((item) => (
              <article key={item.id} className="review-task-card">
                <div className="task-copy">
                  <span>{item.type} · {item.due}</span>
                  <h3>{item.term}</h3>
                  <p>当前掌握度 {item.mastery}，建议先回看知识卡，再做 2-3 道短题。</p>
                </div>
                <div className="mini-ring large" style={{ '--value': `${item.mastery}%` }}>
                  {item.mastery}
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="panel review-focus">
          <div className="panel-heading">
            <div>
              <h2>薄弱知识点</h2>
              <p>按掌握度从低到高排序</p>
            </div>
            <Brain size={19} />
          </div>
          <div className="weak-list">
            {lowMasteryItems.map(({ point, mastery, card }) => (
              <button key={point.id} className="weak-row" onClick={() => onOpenKnowledgeLesson(point.id)}>
                <div>
                  <strong>{point.title}</strong>
                  <span>{card?.oneLineSummary ?? point.definitionShort}</span>
                </div>
                <em>{mastery}</em>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function KnowledgeLibraryPage({ cards, search, onSearchChange, onOpenKnowledgeLesson }) {
  const categories = [...new Set(cards.map((card) => getKnowledgePointLabel(card.point)))];

  return (
    <div className="tab-page">
      <section className="panel library-toolbar">
        <div>
          <h2>知识卡片库</h2>
          <p>当前收录 {knowledgeCards.length} 张核心知识卡，支持按标题、别名和解释搜索。</p>
        </div>
        <label className="search-box library-search">
          <Search size={17} />
          <input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="搜索：阴阳、五行、辨证" />
        </label>
      </section>

      <div className="category-row">
        {categories.map((category) => (
          <span key={category}>{category}</span>
        ))}
      </div>

      <section className="library-grid">
        {cards.map((card) => (
          <article key={card.id} className="library-card">
            <div className="library-card-top">
              <div>
                <span>{getKnowledgePointLabel(card.point)}</span>
                <h3>{card.title}</h3>
              </div>
              <div className="mini-ring" style={{ '--value': `${card.mastery}%` }}>
                {card.mastery}
              </div>
            </div>
            <p>{card.oneLineSummary}</p>
            <dl>
              <div>
                <dt>例子</dt>
                <dd>{card.example}</dd>
              </div>
              <div>
                <dt>易错点</dt>
                <dd>{card.commonMistake}</dd>
              </div>
            </dl>
            <button className="secondary-button" onClick={() => onOpenKnowledgeLesson(card.knowledgePointId)}>
              去练习
              <ChevronRight size={16} />
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}

function ProfilePage({
  course,
  progress,
  stats,
  user,
  authReady,
  syncStatus,
  onGoalChange,
  onResetProgress,
  onSignIn,
  onSignOut,
  onSubmitFeedback,
}) {
  return (
    <div className="tab-page profile-page">
      <section className="profile-grid">
        <article className="panel profile-card primary-profile">
          <div className="profile-avatar">
            <Leaf size={28} />
          </div>
          <div>
            <h2>杏林初学者</h2>
            <p>{course.title} · Lv.{Math.max(1, Math.floor(progress.totalXp / 50) + 1)}</p>
          </div>
          <div className="profile-stats">
            <span>连续 {progress.streakDays} 天</span>
            <span>{progress.totalXp} XP</span>
          </div>
        </article>

        <article className="panel profile-card">
          <Award size={22} />
          <span>完成关卡</span>
          <strong>{stats.completedLessons}/{stats.totalLessons}</strong>
        </article>

        <article className="panel profile-card">
          <Brain size={22} />
          <span>平均掌握度</span>
          <strong>{stats.averageMastery}</strong>
        </article>

        <article className="panel profile-card">
          <ShieldCheck size={22} />
          <span>安全边界</span>
          <strong>已开启</strong>
        </article>
      </section>

      <section className="profile-layout">
        <div className="panel profile-section">
          <div className="panel-heading">
            <div>
              <h2>学习进度</h2>
              <p>课程完成度 {stats.completionRate}% · 熟悉知识点 {stats.familiarCount} 个</p>
            </div>
            <BadgeCheck size={20} />
          </div>
          <div className="progress-track profile-progress">
            <span style={{ width: `${stats.completionRate}%` }} />
          </div>
          <div className="achievement-row">
            <span><Flame size={16} /> 七日入门</span>
            <span><Bookmark size={16} /> 阴阳起步</span>
            <span><Clock size={16} /> 每日 10 分钟</span>
          </div>
        </div>

        <div className="panel profile-section">
          <div className="panel-heading">
            <div>
              <h2>每日目标</h2>
              <p>当前目标 {progress.dailyGoalMinutes} 分钟，可先从轻量坚持开始。</p>
            </div>
            <Target size={20} />
          </div>
          <div className="goal-buttons">
            {[5, 10, 20].map((minutes) => (
              <button
                key={minutes}
                className={`goal-button ${progress.dailyGoalMinutes === minutes ? 'active' : ''}`}
                onClick={() => onGoalChange(minutes)}
              >
                {minutes} 分钟
              </button>
            ))}
          </div>
          <button className="secondary-button danger" onClick={onResetProgress}>
            重置本地学习记录
            <RotateCcw size={16} />
          </button>
        </div>
      </section>

      <section className="profile-layout">
        <AuthPanel
          user={user}
          authReady={authReady}
          syncStatus={syncStatus}
          onSignIn={onSignIn}
          onSignOut={onSignOut}
        />
        <FeedbackPanel user={user} activeTab="我的" onSubmitFeedback={onSubmitFeedback} />
      </section>
    </div>
  );
}

function AuthPanel({ user, authReady, syncStatus, onSignIn, onSignOut }) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    try {
      await onSignIn(email);
      setMessage('登录邮件已发送，请在邮箱里点击 magic link。');
    } catch (error) {
      setMessage(error.message === 'Supabase is not configured.' ? '还没有配置 Supabase，当前使用本地模式。' : '发送失败，请检查邮箱或 Supabase 配置。');
    }
  };

  return (
    <div className="panel profile-section">
      <div className="panel-heading">
        <div>
          <h2>内测账号</h2>
          <p>{user ? '已启用云端学习进度。' : '登录后可跨设备保存学习进度。'}</p>
        </div>
        {user ? <Cloud size={20} /> : <CloudOff size={20} />}
      </div>

      {user ? (
        <div className="auth-state">
          <strong>{user.email}</strong>
          <span>同步状态：{syncStatus}</span>
          <button className="secondary-button" onClick={onSignOut}>
            退出登录
          </button>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="输入邮箱获取登录链接"
            disabled={!authReady}
            required
          />
          <button className="primary-button compact-action" type="submit" disabled={!authReady}>
            发送登录链接
          </button>
        </form>
      )}
      {message && <p className="settings-muted">{message}</p>}
    </div>
  );
}

function FeedbackPanel({ user, activeTab, onSubmitFeedback }) {
  const [category, setCategory] = useState('content_unclear');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus('');
    try {
      await onSubmitFeedback({
        category,
        message,
        pageContext: activeTab,
      });
      setMessage('');
      setStatus('反馈已提交，感谢帮我们把课程磨细。');
    } catch {
      setStatus(user ? '提交失败，请稍后再试。' : '登录后可以提交内测反馈。');
    }
  };

  return (
    <div className="panel profile-section">
      <div className="panel-heading">
        <div>
          <h2>内测反馈</h2>
          <p>内容、题目、节奏和功能问题都可以从这里提交。</p>
        </div>
        <Bookmark size={20} />
      </div>
      <form className="feedback-form" onSubmit={handleSubmit}>
        <select value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="content_unclear">内容看不懂</option>
          <option value="question_error">题目有误</option>
          <option value="pace">节奏太快/太慢</option>
          <option value="bug">功能问题</option>
          <option value="suggestion">功能建议</option>
        </select>
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="写下你的反馈，至少 2 个字"
          minLength={2}
          maxLength={1200}
          required
        />
        <button className="primary-button compact-action" type="submit">
          提交反馈
        </button>
      </form>
      {status && <p className="settings-muted">{status}</p>}
    </div>
  );
}

function RightRail({ reviewItems, knowledgeCards: cards, mastery, onCompleteReview, safetyNoticeEnabled }) {
  return (
    <aside className="right-rail">
      <section className="panel compact">
        <div className="panel-heading inline">
          <h2>今日复习</h2>
          <button className="icon-button small" onClick={onCompleteReview} aria-label="完成复习">
            <Check size={16} />
          </button>
        </div>
        <div className="review-list">
          {reviewItems.map((item) => (
            <article key={item.id} className="review-row">
              <div>
                <strong>{item.term}</strong>
                <span>{item.type} · {item.due}</span>
              </div>
              <div className="mini-ring" style={{ '--value': `${item.mastery}%` }}>
                {item.mastery}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel compact">
        <div className="panel-heading inline">
          <h2>知识卡片</h2>
          <BookOpen size={18} />
        </div>
        <div className="card-list">
          {cards.map((card) => {
            const point = knowledgePointById.get(card.knowledgePointId);
            const pointMastery = mastery[card.knowledgePointId]?.score ?? 36;
            return (
              <article key={card.id} className="knowledge-card">
                <h3>{card.title}</h3>
                <p>{card.oneLineSummary}</p>
                <div>
                  <span>{getKnowledgePointLabel(point)}</span>
                  <span>掌握 {pointMastery}</span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {safetyNoticeEnabled && (
        <section className="safety-note">
          <Brain size={18} />
          <p>内容仅用于中医知识学习，不构成诊断、治疗或用药建议。</p>
        </section>
      )}
    </aside>
  );
}

function SafetyNotice({ notice }) {
  return (
    <div className={`inline-safety ${notice.level}`}>
      <Brain size={16} />
      <p>{notice.message}</p>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
