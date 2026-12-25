import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ClipboardCheck,
  MessageSquare,
  Shield,
  Sparkles,
  Table2,
  UserCheck,
  Video,
} from 'lucide-react';
import { ResilientImage } from './ResilientImage';
import { GoogleSignInButton } from './GoogleSignInButton';
import { getCourseImageUrl } from '../lib/validation';
import type { Course, NavTab, UserRole } from '../types';

interface OverviewViewProps {
  isAuthenticated: boolean;
  userName: string;
  effectiveRole: UserRole;
  isAdmin?: boolean;
  courses: Course[];
  onNavigate: (tab: NavTab) => void;
  onSelectCourseAndOpen: (
    courseId: string,
    target: 'courses' | 'video' | 'messages' | 'assignments'
  ) => void;
  onLogin: () => void;
  onSeedSample: () => Promise<void>;
  seeding: boolean;
  enrolledCourseIds?: string[];
  isRegistered?: boolean;
}

const HERO_IMG = '/src/assets/images/hero_classroom_studio_1798159766519.jpg';

export function OverviewView({
  isAuthenticated,
  userName,
  effectiveRole,
  isAdmin = false,
  courses,
  onNavigate,
  onSelectCourseAndOpen,
  onLogin,
  onSeedSample,
  seeding,
  enrolledCourseIds = [],
  isRegistered = false,
}: OverviewViewProps) {
  return (
    <div className="space-y-10 sm:space-y-12">
      {/* Hero section — balanced 2-col on desktop, stacked touch-friendly on mobile */}
      <section className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <p className="text-xs font-medium text-slate-500">
            Intelligence Artificielle · Programmation · Montage vidéo · Visio en direct
          </p>
          <h1 className="mt-3 text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.1] font-semibold font-display tracking-tight text-slate-900 [text-wrap:balance]">
            {isAuthenticated
              ? `Bonjour ${userName}, tout est prêt pour votre cours`
              : 'Maîtrisez l’IA, la programmation et le montage vidéo'}
          </h1>
          <p className="mt-4 text-[15px] leading-7 text-slate-600 max-w-[54ch]">
            {isAuthenticated
              ? 'Suivez vos classes, passez votre test de niveau, participez aux troncs communs en direct et progressez avec Savoir IA.'
              : 'Connectez-vous pour rejoindre votre classe, évaluer votre niveau et suivre vos cours d’IA, programmation, montage vidéo, cybersécurité et pentesting.'}
          </p>

          <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-3">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('video')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] text-sm font-medium text-white bg-blue-700 rounded-xl hover:bg-blue-800 transition-colors whitespace-nowrap"
                >
                  <Video className="w-4 h-4" />
                  Ouvrir la visio
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('ai')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-blue-700" />
                  Demander à Savoir IA
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <GoogleSignInButton onClick={onLogin} />
            )}
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[220px] lg:min-h-[340px] bg-slate-100">
          <ResilientImage
            src={HERO_IMG}
            alt="Séminaire lumineux avec étudiant travaillant sur ordinateur portable et cahier"
            fallbackTitle="Studio SaVoir"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Quick Action Cards (responsive grid) */}
      {isAuthenticated && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            ...(effectiveRole === 'student'
              ? [
                  {
                    tab: 'registration' as NavTab,
                    title: 'Mon inscription',
                    desc: isRegistered ? 'Modifier mes cours' : 'À compléter',
                    Icon: UserCheck,
                  },
                ]
              : []),
            {
              tab: 'courses' as NavTab,
              title: 'Cours',
              desc: `${effectiveRole === 'student' ? enrolledCourseIds.length : courses.length} module${(effectiveRole === 'student' ? enrolledCourseIds.length : courses.length) > 1 ? 's' : ''} actif${(effectiveRole === 'student' ? enrolledCourseIds.length : courses.length) > 1 ? 's' : ''}`,
              Icon: BookOpen,
            },
            {
              tab: 'video' as NavTab,
              title: 'Visio',
              desc: 'Cours vidéo en direct',
              Icon: Video,
            },
            {
              tab: 'ai' as NavTab,
              title: 'Savoir IA',
              desc: effectiveRole === 'teacher' ? 'Préparer & corriger' : 'Tuteur personnel',
              Icon: Sparkles,
            },
            {
              tab: 'calendar' as NavTab,
              title: 'Calendrier',
              desc: 'Séances planifiées',
              Icon: Calendar,
            },
            {
              tab: 'messages' as NavTab,
              title: 'Messages',
              desc: 'Sondages & questions',
              Icon: MessageSquare,
            },
            {
              tab: 'assignments' as NavTab,
              title: 'Devoirs',
              desc: effectiveRole === 'teacher' ? 'Lancer & corriger' : 'Rendre & suivre',
              Icon: ClipboardCheck,
            },
            {
              tab: 'gradebook' as NavTab,
              title: 'Notes',
              desc: 'Moyennes & export CSV',
              Icon: Table2,
            },
            ...(effectiveRole === 'teacher'
              ? [
                  {
                    tab: 'attendance' as NavTab,
                    title: 'Présence',
                    desc: 'Feuille d’appel',
                    Icon: UserCheck,
                  },
                ]
              : []),
            ...(isAdmin
              ? [
                  {
                    tab: 'admin' as NavTab,
                    title: 'Admin',
                    desc: 'Inscrits & classes',
                    Icon: Shield,
                  },
                ]
              : []),
          ].map(({ tab, title, desc, Icon }) => (
            <button
              key={tab}
              type="button"
              onClick={() => onNavigate(tab)}
              className="text-left bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 hover:border-blue-600/60 savoir-card-hover flex flex-col gap-3 min-h-[112px] cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm sm:text-base font-semibold font-display text-slate-900">
                  {title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
              </div>
            </button>
          ))}
        </section>
      )}

      {/* Guided 3-step explanation (when signed out) */}
      {!isAuthenticated && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold font-display text-slate-900">
            Simple et prêt en 3 étapes
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: '1',
                title: 'Rejoignez un cours',
                desc: 'Accédez à vos chapitres interactifs, exercices et simulations en un clic.',
                Icon: BookOpen,
              },
              {
                step: '2',
                title: 'Suivez en visio directe',
                desc: 'Caméra, partage d’écran, tableau blanc et sondages directement dans SaVoir.',
                Icon: Video,
              },
              {
                step: '3',
                title: 'Progressez avec Savoir IA',
                desc: 'Posez vos questions, révisez avec des quiz et recevez vos corrections.',
                Icon: Sparkles,
              },
            ].map(({ step, title, desc, Icon }) => (
              <div
                key={step}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex items-start gap-3.5"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-mono font-medium text-blue-700">Étape {step}</p>
                  <h3 className="text-sm font-semibold font-display text-slate-900 mt-0.5">{title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Active Courses Section */}
      {isAuthenticated && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-semibold font-display text-slate-900">
                Vos cours
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Accédez au contenu, à la salle vidéo en direct ou aux devoirs.
              </p>
            </div>
            {effectiveRole === 'teacher' && courses.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={onSeedSample}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-xl hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                {seeding ? 'Chargement…' : 'Charger le programme d’exemple'}
              </button>
            )}
          </div>

          {courses.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-600">
              {effectiveRole === 'teacher'
                ? 'Aucun cours publié. Chargez le programme d’exemple ou créez votre premier cours dans l’onglet Cours.'
                : 'Votre enseignant n’a pas encore publié de cours.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {courses.map((course) => (
                <article
                  key={course.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col savoir-card-hover"
                >
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                    <ResilientImage
                      src={getCourseImageUrl(course.imageKey)}
                      alt={course.title}
                      fallbackTitle={course.subject}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                        <span>{course.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.level}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{course.roomCode}</span>
                      </div>
                      <h3 className="text-base font-semibold font-display text-slate-900 mt-1.5">
                        {course.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
                        Visio intégrée · Salle {course.roomCode}
                      </p>
                    </div>

                    {effectiveRole === 'student' && !enrolledCourseIds.includes(course.id) ? (
                      <div className="pt-3 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => onNavigate('registration')}
                          className="w-full py-2.5 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors"
                        >
                          S’inscrire à ce cours
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-100 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => onSelectCourseAndOpen(course.id, 'courses')}
                          className="py-2 rounded-lg bg-blue-50 text-blue-800 hover:bg-blue-100 transition-colors"
                        >
                          Cours
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectCourseAndOpen(course.id, 'video')}
                          className="py-2 rounded-lg bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors"
                        >
                          Visio
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectCourseAndOpen(course.id, 'messages')}
                          className="py-2 rounded-lg bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors"
                        >
                          Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectCourseAndOpen(course.id, 'assignments')}
                          className="py-2 rounded-lg bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors"
                        >
                          Devoirs
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
