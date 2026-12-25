import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  Sparkles,
  Table2,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { ThemeProvider } from './lib/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { CoursesView } from './components/CoursesView';
import { VideoConferenceView } from './components/VideoConferenceView';
import { SavoirIAPanel } from './components/SavoirIAPanel';
import { CalendarScheduleView } from './components/CalendarScheduleView';
import { MessagesView } from './components/MessagesView';
import { AssignmentsView } from './components/AssignmentsView';
import { GradebookView } from './components/GradebookView';
import { AttendanceView } from './components/AttendanceView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { NotificationsPanel } from './components/NotificationsPanel';
import { SaVoirLogo } from './components/SaVoirLogo';
import { ThemeToggleButton } from './components/ThemeToggleButton';
import { fetchCourses, seedSampleCurriculum } from './lib/classroomService';
import { getInitials, getReadableError } from './lib/validation';
import type { Course, NavTab, SpotlightLesson } from './types';

interface NavItemDef {
  id: NavTab;
  label: string;
  shortLabel: string;
  Icon: React.FC<{ className?: string }>;
  teacherOnly?: boolean;
  adminOnly?: boolean;
}

const ALL_NAV_ITEMS: NavItemDef[] = [
  { id: 'overview', label: 'Aperçu', shortLabel: 'Aperçu', Icon: Home },
  { id: 'courses', label: 'Cours', shortLabel: 'Cours', Icon: BookOpen },
  { id: 'video', label: 'Visio', shortLabel: 'Visio', Icon: Video },
  { id: 'ai', label: 'Savoir IA', shortLabel: 'IA', Icon: Sparkles },
  { id: 'assignments', label: 'Devoirs', shortLabel: 'Devoirs', Icon: ClipboardCheck },
  { id: 'messages', label: 'Messages', shortLabel: 'Chat', Icon: MessageSquare },
  { id: 'calendar', label: 'Calendrier', shortLabel: 'Agenda', Icon: Calendar },
  { id: 'gradebook', label: 'Notes', shortLabel: 'Notes', Icon: Table2 },
  { id: 'attendance', label: 'Présence', shortLabel: 'Appel', Icon: UserCheck, teacherOnly: true },
  { id: 'admin', label: 'Administration', shortLabel: 'Admin', Icon: Shield, adminOnly: true },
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

  const displayName = profile?.displayName || user?.displayName || 'Participant';

  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => {
    if (item.adminOnly && !isAdmin) return false;
    if (item.teacherOnly && effectiveRole !== 'teacher') return false;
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
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('overview');
    }
  }, [effectiveRole, isAdmin, activeTab]);

  const loadCourses = useCallback(async () => {
    if (!user) {
      setCourses([]);
      return;
    }
    setAppError(null);
    try {
      const list = await fetchCourses(user.uid, isTeacherAccount, isAdmin);
      setCourses(list);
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

  // Apply pending invite once user & courses are loaded
  useEffect(() => {
    if (!user || courses.length === 0) return;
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
  }, [user, courses]);

  const activeCourse = courses.find((c) => c.id === selectedCourseId) || courses[0] || null;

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
          <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
            <SaVoirLogo size="md" />
            <ThemeToggleButton compact />
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-12">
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

        <footer className="border-t border-slate-200 bg-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <SaVoirLogo size="sm" />
            <span>Visioconférence · Calendrier · Documents · Messages interactifs</span>
          </div>
        </footer>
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

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Navigation principale">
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
          {courses.length > 0 && (
            <div className="pt-5 mt-3 border-t border-slate-100 px-2 space-y-2">
              <p className="text-[11px] font-medium text-slate-400 px-1.5">Cours actif</p>
              <select
                aria-label="Cours actif"
                value={activeCourse?.id || ''}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F4F6F9] px-3 py-2 text-xs font-medium text-slate-800"
              >
                {courses.map((c) => (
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
                <p className="text-[11px] text-slate-500">
                  {effectiveRole === 'teacher' ? 'Enseignant' : 'Étudiant'}
                </p>
              </div>
            </div>
            <button
              type="button"
              title="Déconnexion"
              aria-label="Déconnexion"
              onClick={() => void logout()}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* CONTENT COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col">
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
            <ThemeToggleButton compact />
            <NotificationsPanel
              userId={user.uid}
              onNavigateTab={handleNavigate}
              variant="mobile"
            />
            <button
              type="button"
              aria-label="Déconnexion"
              onClick={() => void logout()}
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

          {activeTab === 'overview' ? (
            <OverviewView
              isAuthenticated={true}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={isAdmin}
              courses={courses}
              onNavigate={handleNavigate}
              onSelectCourseAndOpen={handleSelectCourseAndOpen}
              onLogin={() => void loginWithGoogle()}
              onSeedSample={handleSeedSample}
              seeding={seeding}
            />
          ) : activeTab === 'courses' ? (
            <CoursesView
              courses={courses}
              selectedCourseId={selectedCourseId}
              onSelectCourse={setSelectedCourseId}
              onCoursesChanged={loadCourses}
              onOpenVideoRoom={(code) => {
                const match = courses.find((c) => c.roomCode === code);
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
              onSeedSample={handleSeedSample}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={isAdmin}
              seeding={seeding}
            />
          ) : activeTab === 'video' ? (
            <VideoConferenceView
              courses={courses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={isAdmin}
              pendingSpotlightLesson={pendingSpotlightLesson}
              onSpotlightSent={() => setPendingSpotlightLesson(null)}
            />
          ) : activeTab === 'ai' ? (
            <SavoirIAPanel
              courses={courses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              effectiveRole={effectiveRole}
            />
          ) : activeTab === 'calendar' ? (
            <CalendarScheduleView
              courses={courses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={isAdmin}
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
              courses={courses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={isAdmin}
            />
          ) : activeTab === 'gradebook' ? (
            <GradebookView
              courses={courses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              effectiveRole={effectiveRole}
              isAdmin={isAdmin}
            />
          ) : activeTab === 'attendance' && effectiveRole === 'teacher' ? (
            <AttendanceView
              courses={courses}
              activeCourse={activeCourse}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              isAdmin={isAdmin}
            />
          ) : activeTab === 'admin' && isAdmin ? (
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
          ) : (
            <AssignmentsView
              courses={courses}
              selectedCourseId={selectedCourseId}
              onSelectCourse={setSelectedCourseId}
              userId={user.uid}
              userName={displayName}
              effectiveRole={effectiveRole}
              isAdmin={isAdmin}
              workspaceToken={meetAccessToken}
              onConnectWorkspace={connectGoogleMeetAuth}
              onClearToken={clearMeetAccessToken}
            />
          )}
        </main>
      </div>

      {/* Quick floating Savoir IA trigger on desktop (hidden on ai/video tabs) */}
      {activeTab !== 'ai' && activeTab !== 'video' && (
        <button
          type="button"
          onClick={() => handleNavigate('ai')}
          className="hidden lg:inline-flex items-center gap-2 fixed bottom-6 right-6 z-40 px-4 py-3 min-h-[46px] rounded-2xl bg-blue-700 text-white text-sm font-medium shadow-lg shadow-blue-900/20 hover:bg-blue-800 transition-colors print:hidden"
        >
          <Sparkles className="w-4 h-4" />
          <span>Savoir IA</span>
        </button>
      )}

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
          <div className="w-full bg-white rounded-t-3xl p-5 pb-8 space-y-4 border-t border-slate-200">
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
      <ThemeProvider>
        <AuthProvider>
          <ClassroomShell />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
