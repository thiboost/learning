import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  Home,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Shield,
  Sparkles,
  Table2,
  Trophy,
  UserCheck,
  UserPlus,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { ThemeProvider } from './lib/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SiteFooter } from './components/SiteFooter';
import { OverviewView } from './components/OverviewView';
import { CoursesView } from './components/CoursesView';
import { VideoConferenceView } from './components/VideoConferenceView';
import { SavoirIAPanel } from './components/SavoirIAPanel';
import { FlashcardsView } from './components/FlashcardsView';
import { GamificationView } from './components/GamificationView';
import { BillingView } from './components/BillingView';
import { CalendarScheduleView } from './components/CalendarScheduleView';
import { MessagesView } from './components/MessagesView';
import { AssignmentsView } from './components/AssignmentsView';
import { GradebookView } from './components/GradebookView';
import { AttendanceView } from './components/AttendanceView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { StudentRegistrationView } from './components/StudentRegistrationView';
import { SettingsView } from './components/SettingsView';
import { LevelTestModal } from './components/LevelTestModal';
import { PatternLockPad } from './components/PatternLockPad';
import { NotificationsPanel } from './components/NotificationsPanel';
import { SaVoirLogo } from './components/SaVoirLogo';
import { ThemeToggleButton } from './components/ThemeToggleButton';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { fetchCourses, seedSampleCurriculum } from './lib/classroomService';
import {
  fetchMyEnrolledCourseIds,
  fetchMyRegistration,
} from './lib/registrationService';
import {
  clearPatternUnlockedInSession,
  fetchMySecurityPattern,
  isPatternUnlockedInSession,
  markPatternUnlockedInSession,
  verifyPatternSequence,
} from './lib/securityPatternService';
import { fetchMyLevelTest } from './lib/levelTestService';
import { getInitials, getReadableError } from './lib/validation';
import type {
  Course,
  NavTab,
  SpotlightLesson,
  StudentRegistration,
  UserSecurityPattern,
} from './types';

interface NavItemDef {
  id: NavTab;
  label: string;
  shortLabel: string;
  Icon: React.FC<{ className?: string }>;
  teacherOnly?: boolean;
  adminOnly?: boolean;
  studentOnly?: boolean;
}

const ALL_NAV_ITEMS: NavItemDef[] = [
  { id: 'overview', label: 'Aperçu', shortLabel: 'Aperçu', Icon: Home },
  { id: 'registration', label: 'Mon inscription', shortLabel: 'Inscription', Icon: UserPlus, studentOnly: true },
  { id: 'courses', label: 'Cours', shortLabel: 'Cours', Icon: BookOpen },
  { id: 'video', label: 'Visio', shortLabel: 'Visio', Icon: Video },
  { id: 'ai', label: 'Savoir IA', shortLabel: 'IA', Icon: Sparkles },
  { id: 'flashcards', label: 'Flashcards IA', shortLabel: 'Cartes', Icon: Layers },
  { id: 'progress', label: 'Progression', shortLabel: 'XP', Icon: Trophy },
  { id: 'billing', label: 'Offres & MoMo', shortLabel: 'Offres', Icon: Wallet },
  { id: 'assignments', label: 'Devoirs', shortLabel: 'Devoirs', Icon: ClipboardCheck },
  { id: 'messages', label: 'Messages', shortLabel: 'Chat', Icon: MessageSquare },
  { id: 'calendar', label: 'Calendrier', shortLabel: 'Agenda', Icon: Calendar },
  { id: 'gradebook', label: 'Notes', shortLabel: 'Notes', Icon: Table2 },
  { id: 'attendance', label: 'Présence', shortLabel: 'Appel', Icon: UserCheck, teacherOnly: true },
  { id: 'admin', label: 'Administration', shortLabel: 'Admin', Icon: Shield, adminOnly: true },
  { id: 'settings', label: 'Paramètres', shortLabel: 'Réglages', Icon: Settings },
];

const MOBILE_PRIMARY_IDS: NavTab[] = ['overview', 'courses', 'video', 'ai'];
const PENDING_INVITE_KEY = 'savoir_pending_invite';

function ClassroomShell() {
  const {
    user,
    profile,
    authReady,
    isAdmin,
    isTeacherAccount,
    effectiveRole,
    previewAsStudent,
    setPreviewAsStudent,
    meetAccessToken,
    connectGoogleMeetAuth,
    clearMeetAccessToken,
    loginWithGoogle,
    logout,
    authError,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [pendingSpotlightLesson, setPendingSpotlightLesson] = useState<SpotlightLesson | null>(null);
  const [registration, setRegistration] = useState<StudentRegistration | null>(null);
  const [registrationLoaded, setRegistrationLoaded] = useState(false);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<string[]>([]);
  const [preselectedCourseId, setPreselectedCourseId] = useState<string | null>(null);
  const [hasPromptedOnboarding, setHasPromptedOnboarding] = useState(false);
  const [securityPattern, setSecurityPattern] = useState<UserSecurityPattern | null>(null);
  const [securityLoaded, setSecurityLoaded] = useState(false);
  const [patternUnlocked, setPatternUnlocked] = useState(true);
  const [patternUnlockError, setPatternUnlockError] = useState<string | null>(null);
  const [levelTestCourse, setLevelTestCourse] = useState<Course | null>(null);
  const [pendingFlashcardLessonId, setPendingFlashcardLessonId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const displayName = registration?.fullName || profile?.displayName || user?.displayName || 'Participant';
  const effectiveIsAdmin = isAdmin && !previewAsStudent;

  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => {
    if (item.adminOnly && !effectiveIsAdmin) return false;
    if (item.teacherOnly && effectiveRole !== 'teacher') return false;
    if (item.studentOnly && isTeacherAccount && !previewAsStudent) return false;
    return true;
  });

  // Capture shareable invite query params (?join=ROOMCODE&mode=video|messages)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join')?.trim().toUpperCase();
    const rawMode = params.get('mode');
    if (joinCode) {
      const mode: 'video' | 'messages' = rawMode === 'messages' ? 'messages' : 'video';
      try {
        window.sessionStorage.setItem(
          PENDING_INVITE_KEY,
          JSON.stringify({ roomCode: joinCode, mode })
        );
      } catch {
        // Ignore storage error
      }
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Redirect away from role-restricted tabs if role changes
  useEffect(() => {
    if (effectiveRole !== 'teacher' && activeTab === 'attendance') {
      setActiveTab('overview');
    }
    if (!effectiveIsAdmin && activeTab === 'admin') {
      setActiveTab('overview');
    }
  }, [effectiveRole, effectiveIsAdmin, activeTab]);

  const loadCourses = useCallback(async () => {
    if (!user) {
      setCourses([]);
      setEnrolledCourseIds([]);
      setRegistration(null);
      setRegistrationLoaded(false);
      return;
    }
    setAppError(null);
    try {
      const [list, reg] = await Promise.all([
        fetchCourses(user.uid, isTeacherAccount, isAdmin),
        fetchMyRegistration(user.uid).catch(() => null),
      ]);
      setCourses(list);
      setRegistration(reg);
      setRegistrationLoaded(true);

      const enrolledIds = await fetchMyEnrolledCourseIds(user.uid, list);
      // Merge with any saved selectedCourseIds that still exist in list
      const merged = Array.from(
        new Set([
          ...enrolledIds,
          ...(reg?.selectedCourseIds || []).filter((id) => list.some((c) => c.id === id)),
        ])
      );
      setEnrolledCourseIds(merged);

      if (list.length > 0) {
        setSelectedCourseId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0].id));
      }
    } catch (err) {
      setAppError(getReadableError(err));
    }
  }, [user, isTeacherAccount, isAdmin]);

  useEffect(() => {
    if (authReady && user) {
      void loadCourses();
    }
  }, [authReady, user, loadCourses]);

  // Load drawing pattern security settings for this signed-in user
  useEffect(() => {
    if (!authReady || !user) {
      setSecurityPattern(null);
      setSecurityLoaded(false);
      setPatternUnlocked(true);
      return;
    }
    let cancelled = false;
    fetchMySecurityPattern(user.uid)
      .then((pat) => {
        if (cancelled) return;
        setSecurityPattern(pat);
        if (pat?.patternEnabled && pat?.patternHash) {
          setPatternUnlocked(isPatternUnlockedInSession(user.uid));
        } else {
          setPatternUnlocked(true);
        }
      })
      .catch(() => {
        if (!cancelled) setPatternUnlocked(true);
      })
      .finally(() => {
        if (!cancelled) setSecurityLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // First-time student onboarding: gently open Mon inscription if dossier missing
  useEffect(() => {
    if (
      authReady &&
      user &&
      registrationLoaded &&
      !isTeacherAccount &&
      !isAdmin &&
      !registration &&
      !hasPromptedOnboarding
    ) {
      setHasPromptedOnboarding(true);
      setActiveTab('registration');
    }
  }, [authReady, user, registrationLoaded, isTeacherAccount, isAdmin, registration, hasPromptedOnboarding]);

  // Apply pending invite once user, courses & enrollments are loaded
  useEffect(() => {
    if (!user || !registrationLoaded || courses.length === 0) return;
    let raw: string | null = null;
    try {
      raw = window.sessionStorage.getItem(PENDING_INVITE_KEY);
    } catch {
      return;
    }
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as { roomCode?: string; mode?: 'video' | 'messages' };
      const code = (parsed.roomCode || '').toUpperCase();
      const targetCourse = courses.find((c) => c.roomCode.toUpperCase() === code);
      window.sessionStorage.removeItem(PENDING_INVITE_KEY);
      if (targetCourse) {
        const isEnrolled =
          (isTeacherAccount && !previewAsStudent) || enrolledCourseIds.includes(targetCourse.id);
        if (!isEnrolled) {
          setPreselectedCourseId(targetCourse.id);
          setActiveTab('registration');
          setInviteNotice(
            `Inscrivez-vous au cours « ${targetCourse.title} » pour rejoindre la séance.`
          );
          return;
        }
        const targetTab: NavTab = parsed.mode === 'messages' ? 'messages' : 'video';
        setSelectedCourseId(targetCourse.id);
        setActiveTab(targetTab);
        setInviteNotice(
          `Invitation acceptée : vous avez rejoint la ${
            targetTab === 'video' ? 'visioconférence' : 'discussion simultanée'
          } de « ${targetCourse.title} ».`
        );
      } else if (code) {
        setInviteNotice(`La salle invitée (${code}) n’est pas encore accessible.`);
      }
    } catch {
      window.sessionStorage.removeItem(PENDING_INVITE_KEY);
    }
  }, [user, registrationLoaded, courses, enrolledCourseIds, isTeacherAccount, previewAsStudent]);

  // Students only participate in courses they are enrolled in
  const isStaffView = isTeacherAccount && !previewAsStudent;
  const accessibleCourses = isStaffView
    ? courses
    : courses.filter((c) => enrolledCourseIds.includes(c.id));

  const activeCourse =
    accessibleCourses.find((c) => c.id === selectedCourseId) || accessibleCourses[0] || null;

  const isCourseGatedTab =
    activeTab === 'courses' ||
    activeTab === 'video' ||
    activeTab === 'messages' ||
    activeTab === 'assignments' ||
    activeTab === 'gradebook' ||
    activeTab === 'calendar';

  const handleSeedSample = async () => {
    if (!user || !isTeacherAccount) return;
    setSeeding(true);
    setAppError(null);
    try {
      await seedSampleCurriculum(user.uid, displayName);
      await loadCourses();
    } catch (err) {
      setAppError(getReadableError(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleNavigate = (tab: NavTab, courseId?: string) => {
    if (tab !== 'overview' && !user) {
      void loginWithGoogle();
      return;
    }
    if (courseId && courses.some((c) => c.id === courseId)) {
      setSelectedCourseId(courseId);
    }
    setActiveTab(tab);
    setMobileMoreOpen(false);
  };

  const handleSelectCourseAndOpen = (
    courseId: string,
    target: 'courses' | 'video' | 'messages' | 'assignments'
  ) => {
    if (!isStaffView && !enrolledCourseIds.includes(courseId)) {
      setPreselectedCourseId(courseId);
      setActiveTab('registration');
      setInviteNotice('Inscrivez-vous à ce cours pour y participer.');
      return;
    }
    setSelectedCourseId(courseId);
    setActiveTab(target);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center gap-4 p-6">
        <SaVoirLogo size="lg" />
        <p className="text-sm text-slate-500">Chargement…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] text-[#0B1220] flex flex-col">
        <header className="sticky top-0 z-30 bg-[#F4F6F9]/92 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
            <SaVoirLogo size="md" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Rechercher sur Internet et Savoir IA"
                className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span className="hidden sm:inline">Rechercher (Web &amp; IA)</span>
              </button>
              <ThemeToggleButton compact />
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-12 animate-fade-in-up">
          {authError && (
            <div className="mb-6 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl">
              {authError}
            </div>
          )}
          <OverviewView
            isAuthenticated={false}
            userName=""
            effectiveRole="student"
            courses={[]}
            onNavigate={handleNavigate}
            onSelectCourseAndOpen={handleSelectCourseAndOpen}
            onLogin={() => void loginWithGoogle()}
            onSeedSample={handleSeedSample}
            seeding={false}
          />
        </main>

        <SiteFooter variant="public" />
        <GlobalSearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          courses={[]}
          effectiveRole="student"
          isAuthenticated={false}
        />
      </div>
    );
  }

  const handleVerifyPatternUnlock = async (pattern: number[]) => {
    if (!user || !securityPattern) return;
    setPatternUnlockError(null);
    try {
      const ok = await verifyPatternSequence(
        pattern,
        securityPattern.patternSalt,
        securityPattern.patternHash
      );
      if (ok) {
        markPatternUnlockedInSession(user.uid);
        setPatternUnlocked(true);
      } else {
        setPatternUnlockError('Schéma incorrect. Réessayez.');
      }
    } catch {
      setPatternUnlockError('Impossible de vérifier le schéma sur cet appareil. Réessayez.');
    }
  };

  if (securityLoaded && securityPattern?.patternEnabled && securityPattern?.patternHash && !patternUnlocked) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-slate-950 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-6 space-y-5 text-center">
          <div className="flex justify-center">
            <SaVoirLogo size="md" />
          </div>
          <PatternLockPad
            mode="verify"
            title="Déverrouillez votre espace SaVoir"
            subtitle={`Bonjour ${displayName}. Tracez votre schéma personnel pour continuer.`}
            error={patternUnlockError}
            onComplete={(pat) => void handleVerifyPatternUnlock(pat)}
          />
          <button
            type="button"
            onClick={() => {
              clearPatternUnlockedInSession(user.uid);
              void logout();
            }}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Se déconnecter du compte Google
          </button>
        </div>
      </div>
    );
  }

  const mobilePrimaryItems = visibleNavItems.filter((item) => MOBILE_PRIMARY_IDS.includes(item.id));
  const mobileSecondaryItems = visibleNavItems.filter((item) => !MOBILE_PRIMARY_IDS.includes(item.id));
  const isSecondaryActive = mobileSecondaryItems.some((item) => item.id === activeTab);

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0B1220] flex">
      {/* DESKTOP SIDEBAR RAIL */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen print:hidden">
        <div className="px-6 h-16 flex items-center border-b border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            aria-label="Accueil SaVoir"
          >
            <SaVoirLogo size="md" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigation principale">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 mb-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/70 hover:border-blue-500 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
              <span className="truncate">Rechercher (Web &amp; IA)</span>
            </span>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-400 shrink-0">
              ⌘K
            </kbd>
          </button>
          {visibleNavItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-slate-100">
            <NotificationsPanel
              userId={user.uid}
              onNavigateTab={handleNavigate}
              variant="sidebar"
            />
          </div>

          {/* Course switcher in sidebar */}
          {accessibleCourses.length > 0 && (
            <div className="pt-5 mt-3 border-t border-slate-100 px-2 space-y-2">
              <p className="text-[11px] font-medium text-slate-400 px-1.5">Cours actif</p>
              <select
                aria-label="Cours actif"
                value={activeCourse?.id || ''}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F4F6F9] px-3 py-2 text-xs font-medium text-slate-800"
              >
                {accessibleCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.subject} · {c.roomCode}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Teacher role preview toggle */}
          {isTeacherAccount && (
            <div className="pt-5 px-2 space-y-2">
              <p className="text-[11px] font-medium text-slate-400 px-1.5">Point de vue</p>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPreviewAsStudent(false)}
                  className={`py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    !previewAsStudent ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Prof
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewAsStudent(true)}
                  className={`py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    previewAsStudent ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Étudiant
                </button>
              </div>
            </div>
          )}
        </nav>

        {/* User footer with theme toggle */}
        <div className="p-4 border-t border-slate-100 space-y-3">
          <ThemeToggleButton className="w-full justify-center" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-slate-900 dark:bg-blue-700 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                {getInitials(displayName)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">{displayName}</p>
                <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                  {isAdmin && !previewAsStudent
                    ? 'Espace Administration'
                    : effectiveRole === 'teacher'
                      ? 'Espace Enseignant'
                      : 'Espace Étudiant'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Déconnexion"
                aria-label="Déconnexion"
                onClick={() => {
                  clearPatternUnlockedInSession(user.uid);
                  void logout();
                }}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* CONTENT COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-clip">
        {/* MOBILE COMPACT TOP BAR (56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/92 backdrop-blur-md border-b border-slate-200 px-4 flex items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            aria-label="Accueil SaVoir"
          >
            <SaVoirLogo size="sm" />
          </button>

          <div className="flex items-center gap-1">
            {isTeacherAccount && (
              <button
                type="button"
                onClick={() => setPreviewAsStudent(!previewAsStudent)}
                className="min-h-[36px] px-2.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-800 whitespace-nowrap"
              >
                {previewAsStudent ? 'Étudiant' : 'Prof'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Rechercher sur Internet et Savoir IA"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <ThemeToggleButton compact />
            <NotificationsPanel
              userId={user.uid}
              onNavigateTab={handleNavigate}
              variant="mobile"
            />
            <button
              type="button"
              aria-label="Déconnexion"
              onClick={() => {
                clearPatternUnlockedInSession(user.uid);
                void logout();
              }}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-12 space-y-6">
          {(authError || appError) && (
            <div className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl print:hidden">
              {authError || appError}
            </div>
          )}

          {inviteNotice && (
            <div className="px-4 py-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 print:hidden">
              <span>{inviteNotice}</span>
              <button
                type="button"
                aria-label="Fermer le message"
                onClick={() => setInviteNotice(null)}
                className="text-emerald-700 hover:text-emerald-900 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div key={activeTab} className="animate-fade-in-up space-y-6">
          {activeTab === 'overview' ? (
            <OverviewView
              isAuthenticated={true}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
              courses={isStaffView ? courses : courses.filter((c) => c.isPublished)}
              enrolledCourseIds={enrolledCourseIds}
              isRegistered={Boolean(registration)}
              onNavigate={handleNavigate}
              onSelectCourseAndOpen={handleSelectCourseAndOpen}
              onLogin={() => void loginWithGoogle()}
              onSeedSample={handleSeedSample}
              seeding={seeding}
            />
          ) : activeTab === 'registration' ? (
            <StudentRegistrationView
              userId={user.uid}
              defaultDisplayName={displayName}
              userEmail={user.email || ''}
              existingRegistration={registration}
              availableCourses={isStaffView ? courses : courses.filter((c) => c.isPublished)}
              enrolledCourseIds={enrolledCourseIds}
              preselectedCourseId={preselectedCourseId}
              notice={inviteNotice}
              onSaved={(reg, nextIds) => {
                setRegistration(reg);
                setEnrolledCourseIds(nextIds);
                setPreselectedCourseId(null);
                setInviteNotice(null);
                if (nextIds.length > 0) {
                  const firstId = nextIds[0];
                  setSelectedCourseId(firstId);
                  setActiveTab('courses');
                  const targetCourse = courses.find((c) => c.id === firstId) || null;
                  if (targetCourse && !isStaffView) {
                    void fetchMyLevelTest(targetCourse.id, user.uid).then((existingTest) => {
                      if (!existingTest) {
                        setLevelTestCourse(targetCourse);
                      }
                    });
                  }
                }
              }}
              onGoToCourses={() => {
                setInviteNotice(null);
                setActiveTab('courses');
              }}
            />
          ) : !isStaffView && isCourseGatedTab && accessibleCourses.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center mx-auto">
                <UserPlus className="w-6 h-6" />
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                Choisissez vos cours pour participer
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Les étudiants participent aux cours, visioconférences, discussions et devoirs en fonction de leurs inscriptions (Cybersécurité, Pentesting, Codage, etc.).
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('registration')}
                className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
              >
                {registration ? 'Modifier mes cours inscrits' : 'Compléter mon inscription'}
              </button>
            </div>
          ) : activeTab === 'courses' ? (
            <CoursesView
              courses={accessibleCourses}
              selectedCourseId={selectedCourseId}
              onSelectCourse={setSelectedCourseId}
              onCoursesChanged={loadCourses}
              onOpenVideoRoom={(code) => {
                const match = accessibleCourses.find((c) => c.roomCode === code);
                if (match) setSelectedCourseId(match.id);
                setActiveTab('video');
              }}
              onLeadLessonLive={(course, lesson) => {
                setSelectedCourseId(course.id);
                setPendingSpotlightLesson(lesson);
                setActiveTab('video');
              }}
              onOpenAssignments={(courseId) => {
                setSelectedCourseId(courseId);
                setActiveTab('assignments');
              }}
              onStartLevelTest={(course) => setLevelTestCourse(course)}
              onGenerateFlashcards={(course, lessonId) => {
                setSelectedCourseId(course.id);
                setPendingFlashcardLessonId(lessonId);
                setActiveTab('flashcards');
              }}
              onSeedSample={handleSeedSample}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
              seeding={seeding}
            />
          ) : activeTab === 'video' ? (
            <VideoConferenceView
              courses={accessibleCourses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
              pendingSpotlightLesson={pendingSpotlightLesson}
              onSpotlightSent={() => setPendingSpotlightLesson(null)}
            />
          ) : activeTab === 'ai' ? (
            <SavoirIAPanel
              userId={user.uid}
              courses={accessibleCourses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              effectiveRole={effectiveRole}
            />
          ) : activeTab === 'flashcards' ? (
            <FlashcardsView
              userId={user.uid}
              userName={displayName}
              courses={accessibleCourses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              initialLessonId={pendingFlashcardLessonId}
              onClearInitialLesson={() => setPendingFlashcardLessonId(null)}
            />
          ) : activeTab === 'progress' ? (
            <GamificationView
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
              courses={accessibleCourses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
            />
          ) : activeTab === 'billing' ? (
            <BillingView
              userId={user.uid}
              userName={displayName}
              isAdmin={effectiveIsAdmin}
              courses={isStaffView ? courses : accessibleCourses}
            />
          ) : activeTab === 'calendar' ? (
            <CalendarScheduleView
              courses={accessibleCourses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
              workspaceToken={meetAccessToken}
              onConnectWorkspace={connectGoogleMeetAuth}
              onClearToken={clearMeetAccessToken}
              onJoinEmbeddedRoom={(courseId) => {
                setSelectedCourseId(courseId);
                setActiveTab('video');
              }}
            />
          ) : activeTab === 'messages' ? (
            <MessagesView
              courses={accessibleCourses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              onCoursesChanged={loadCourses}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
            />
          ) : activeTab === 'gradebook' ? (
            <GradebookView
              courses={accessibleCourses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
            />
          ) : activeTab === 'attendance' && effectiveRole === 'teacher' ? (
            <AttendanceView
              courses={courses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              isAdmin={effectiveIsAdmin}
            />
          ) : activeTab === 'admin' && effectiveIsAdmin ? (
            <AdminDashboardView
              adminUid={user.uid}
              adminName={displayName}
              courses={courses}
              onCoursesChanged={loadCourses}
              onOpenCourse={(courseId, target) => {
                setSelectedCourseId(courseId);
                setActiveTab(target);
              }}
            />
          ) : activeTab === 'settings' ? (
            <SettingsView
              userId={user.uid}
              userEmail={user.email || ''}
              displayName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
              securityPattern={securityPattern}
              onSecurityPatternChange={setSecurityPattern}
              courses={isStaffView ? courses : accessibleCourses}
              onRefreshCourses={loadCourses}
              onSignOut={() => {
                clearPatternUnlockedInSession(user.uid);
                void logout();
              }}
            />
          ) : (
            <AssignmentsView
              courses={accessibleCourses}
              selectedCourseId={selectedCourseId}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={effectiveIsAdmin}
              workspaceToken={meetAccessToken}
              onConnectWorkspace={connectGoogleMeetAuth}
              onClearToken={clearMeetAccessToken}
            />
          )}
          </div>
          {activeTab !== 'video' && <SiteFooter variant="app" />}
        </main>
      </div>

      {levelTestCourse && (
        <LevelTestModal
          course={levelTestCourse}
          studentId={user.uid}
          studentName={displayName}
          onClose={() => setLevelTestCourse(null)}
        />
      )}

      {/* Quick floating Savoir IA trigger on desktop (hidden on ai/video tabs) */}
      {activeTab !== 'ai' && activeTab !== 'video' && (
        <button
          type="button"
          onClick={() => handleNavigate('ai')}
          className="hidden lg:inline-flex items-center gap-2 fixed bottom-6 right-6 z-40 px-4 py-3 min-h-[46px] rounded-2xl bg-blue-700 text-white text-sm font-medium shadow-lg shadow-blue-900/20 hover:bg-blue-800 transition-colors cursor-pointer animate-float-subtle print:hidden"
        >
          <Sparkles className="w-4 h-4" />
          <span>Savoir IA</span>
        </button>
      )}

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        courses={isStaffView ? courses : courses.filter((c) => c.isPublished)}
        effectiveRole={effectiveRole}
        isAuthenticated={true}
        onOpenCourse={(courseId) => handleSelectCourseAndOpen(courseId, 'courses')}
        onOpenAiChat={() => handleNavigate('ai')}
      />

      {/* MOBILE FIXED BOTTOM TAB BAR (64px) — 4 core views + Plus sheet */}
      <nav
        aria-label="Navigation mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe print:hidden"
      >
        <div className="grid grid-cols-5 h-16">
          {mobilePrimaryItems.map(({ id, shortLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium tracking-tight leading-none">
                  {shortLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
              isSecondaryActive ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[11px] font-medium tracking-tight leading-none">Plus</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Plus" Bottom Sheet */}
      {mobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Plus de sections"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMoreOpen(false);
          }}
        >
          <div className="w-full max-h-[85vh] overflow-y-auto bg-white rounded-t-3xl p-5 pb-8 pb-safe space-y-4 border-t border-slate-200">
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold font-display text-slate-900">
                Autres outils
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setMobileMoreOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {mobileSecondaryItems.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavigate(id)}
                    className={`flex items-center gap-3 p-4 rounded-2xl border text-left min-h-[56px] transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-medium">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <ThemeProvider>
          <AuthProvider>
            <ClassroomShell />
          </AuthProvider>
        </ThemeProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
