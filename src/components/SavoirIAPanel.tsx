import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileCode, FileText, Globe, RotateCcw, Send, Sparkles } from 'lucide-react';
import { ExportMenuButton } from './ExportMenuButton';
import { exportAiMarkdown, exportAiPdf } from '../lib/exportService';
import type { Course, UserRole } from '../types';

interface WebSource {
  url: string;
  title: string;
}

interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: WebSource[];
}

function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface SavoirIAPanelProps {
  userId: string;
  courses: Course[];
  activeCourse: Course | null;
  onSelectCourse: (courseId: string) => void;
  effectiveRole: UserRole;
}

const STUDENT_PROMPTS = [
  'Explique-moi ce cours simplement avec un exemple',
  'Crée un quiz rapide de 3 questions pour réviser',
  'Comment résoudre un exercice étape par étape ?',
  'Résume les points essentiels à retenir',
];

const TEACHER_PROMPTS = [
  'Propose un plan de séance de 45 minutes',
  'Génère 3 questions courtes pour un devoir en live',
  'Rédige un exemple de commentaire de correction bienveillant',
  'Suggère un exercice pratique progressif avec barème /20',
];

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;

    // Heading
    if (trimmed.startsWith('### ')) {
      return (
        <h4 key={i} className="font-semibold font-display text-sm text-slate-900 dark:text-slate-100 mt-2">
          {renderInline(trimmed.slice(4))}
        </h4>
      );
    }
    if (trimmed.startsWith('## ')) {
      return (
        <h3 key={i} className="font-semibold font-display text-[15px] text-slate-900 dark:text-slate-100 mt-2.5">
          {renderInline(trimmed.slice(3))}
        </h3>
      );
    }
    // Bullet item
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      return (
        <div key={i} className="flex items-start gap-2 pl-1">
          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
          <span className="flex-1">{renderInline(trimmed.slice(2))}</span>
        </div>
      );
    }
    // Numbered item
    const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
    if (numMatch) {
      return (
        <div key={i} className="flex items-start gap-2 pl-1">
          <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 mt-0.5 shrink-0">
            {numMatch[1]}
          </span>
          <span className="flex-1">{renderInline(numMatch[2])}</span>
        </div>
      );
    }
    return <p key={i}>{renderInline(line)}</p>;
  });
}

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 font-mono text-[12px] text-slate-900 dark:text-blue-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function getStorageKey(userId: string): string {
  return `savoir_ai_history_${userId || 'anon'}`;
}

export function SavoirIAPanel({
  userId,
  courses,
  activeCourse,
  onSelectCourse,
  effectiveRole,
}: SavoirIAPanelProps) {
  const isTeacher = effectiveRole === 'teacher';
  const suggestions = isTeacher ? TEACHER_PROMPTS : STUDENT_PROMPTS;

  const [messages, setMessages] = useState<AIMessage[]>(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as AIMessage[]) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [useWebSearch, setUseWebSearch] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(userId));
      const parsed = raw ? JSON.parse(raw) : [];
      setMessages(Array.isArray(parsed) ? (parsed as AIMessage[]) : []);
    } catch {
      setMessages([]);
    }
  }, [userId]);

  useEffect(() => {
    try {
      localStorage.setItem(getStorageKey(userId), JSON.stringify(messages.slice(-80)));
    } catch {
      // ignore storage quota errors
    }
  }, [messages, userId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const sendPrompt = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || loading) return;

    const userMsg: AIMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };

    const priorHistory = messages.slice(-10).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: priorHistory,
          role: effectiveRole,
          courseTitle: activeCourse?.title || '',
          courseSubject: activeCourse?.subject || '',
          useWebSearch,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        sources?: WebSource[];
        error?: string;
      };
      if (!res.ok || !data.reply) {
        setError(data.error || 'Savoir IA n’a pas pu répondre. Réessayez.');
        return;
      }

      const validSources = Array.isArray(data.sources)
        ? data.sources.filter((s) => s && typeof s.url === 'string' && isSafeExternalUrl(s.url))
        : [];

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
          ...(validSources.length > 0 ? { sources: validSources } : {}),
        },
      ]);
    } catch {
      setError('Connexion au serveur impossible. Vérifiez votre réseau et réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Assistant pédagogique intelligent · {isTeacher ? 'Mode enseignant' : 'Mode étudiant'} · Stocké localement sur cet appareil
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold font-display text-slate-900 dark:text-white tracking-tight mt-1 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <span>Savoir IA</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {courses.length > 0 && (
            <select
              aria-label="Choisir le cours pour le contexte"
              value={activeCourse?.id || ''}
              onChange={(e) => onSelectCourse(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-100"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.subject} · {c.title}
                </option>
              ))}
            </select>
          )}
          {messages.length > 0 && (
            <>
              <ExportMenuButton
                label="Exporter"
                size="md"
                options={[
                  ...(messages.some((m) => m.role === 'assistant')
                    ? [
                        {
                          label: 'Résumés IA (PDF)',
                          hint: 'Réponses de Savoir IA uniquement',
                          format: 'pdf' as const,
                          onSelect: () => exportAiPdf(messages, activeCourse, true),
                        },
                        {
                          label: 'Résumés IA (Markdown)',
                          hint: 'Fichier .md des synthèses',
                          format: 'md' as const,
                          onSelect: () => exportAiMarkdown(messages, activeCourse, true),
                        },
                      ]
                    : []),
                  {
                    label: 'Conversation complète (PDF)',
                    hint: 'Questions et réponses',
                    format: 'pdf' as const,
                    onSelect: () => exportAiPdf(messages, activeCourse, false),
                  },
                  {
                    label: 'Conversation complète (Markdown)',
                    hint: 'Fichier .md structuré',
                    format: 'md' as const,
                    onSelect: () => exportAiMarkdown(messages, activeCourse, false),
                  },
                ]}
              />
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                  try {
                    localStorage.removeItem(getStorageKey(userId));
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Effacer l&apos;historique
              </button>
            </>
          )}
        </div>
      </div>

      {/* Chat workspace */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col min-h-[480px] sm:min-h-[540px] overflow-hidden">
        <div className="flex-1 p-4 sm:p-6 space-y-5 overflow-y-auto max-h-[60vh]">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-6 space-y-6">
              <div className="space-y-2 max-w-[46ch]">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-semibold font-display text-slate-900 dark:text-white">
                  {isTeacher
                    ? 'Que souhaitez-vous préparer aujourd’hui ?'
                    : 'Posez votre question à Savoir IA'}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {activeCourse
                    ? `Je connais le contexte du cours « ${activeCourse.title} ». Choisissez une action rapide ou écrivez votre demande.`
                    : 'Choisissez une action rapide ci-dessous ou écrivez directement votre question.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
                {suggestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendPrompt(prompt)}
                    className="text-left px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F9] dark:bg-slate-800/70 hover:border-blue-600 dark:hover:border-blue-400 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors min-h-[52px]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex animate-fade-in-up ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-1.5 ${
                    msg.role === 'user'
                      ? 'bg-blue-700 text-white'
                      : 'bg-[#F4F6F9] dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="text-[11px] font-medium text-blue-700 dark:text-blue-300 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        <span>Savoir IA</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Exporter cette réponse en PDF"
                          aria-label="Exporter cette réponse en PDF"
                          onClick={() => exportAiPdf([msg], activeCourse, true)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-white dark:hover:bg-slate-700/80 border border-transparent hover:border-slate-200 dark:hover:border-slate-600 cursor-pointer transition-colors"
                        >
                          <FileText className="w-3 h-3" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          title="Exporter cette réponse en Markdown"
                          aria-label="Exporter cette réponse en Markdown"
                          onClick={() => exportAiMarkdown([msg], activeCourse, true)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-white dark:hover:bg-slate-700/80 border border-transparent hover:border-slate-200 dark:hover:border-slate-600 cursor-pointer transition-colors"
                        >
                          <FileCode className="w-3 h-3" />
                          <span>MD</span>
                        </button>
                      </div>
                    </div>
                  )}
                  {msg.role === 'assistant' ? (
                    <div className="space-y-2.5">
                      <div className="space-y-1">{renderFormattedText(msg.text)}</div>
                      {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            <span>Sources Internet</span>
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.sources
                              .filter((s) => isSafeExternalUrl(s.url))
                              .map((src) => (
                                <a
                                  key={src.url}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-blue-700 dark:text-blue-300 hover:border-blue-500 transition-colors max-w-[220px]"
                                >
                                  <span className="truncate">{src.title}</span>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                </a>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="whitespace-pre-line">{msg.text}</p>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start animate-fade-in">
              <div className="w-64 max-w-[85%] px-4 py-3 rounded-2xl bg-[#F4F6F9] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  {useWebSearch ? (
                    <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                  )}
                  <span>
                    {useWebSearch ? 'Recherche Web & Savoir IA…' : 'Savoir IA réfléchit…'}
                  </span>
                </div>
                <div className="h-2.5 rounded-full animate-shimmer w-11/12" />
                <div className="h-2.5 rounded-full animate-shimmer w-3/4" />
              </div>
            </div>
          )}

          {error && (
            <div className="px-4 py-3 text-xs sm:text-sm text-red-900 dark:text-red-200 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 rounded-xl">
              {error}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setUseWebSearch((v) => !v)}
              aria-pressed={useWebSearch}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                useWebSearch
                  ? 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{useWebSearch ? 'Recherche Internet active' : 'Activer la recherche Internet'}</span>
            </button>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              IA + sources web vérifiées
            </span>
          </div>
          <div className="flex items-end gap-2.5">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendPrompt(input);
                }
              }}
              placeholder={
                isTeacher
                  ? 'Demandez un plan de cours, une recherche web ou un quiz…'
                  : 'Posez une question sur votre cours ou recherchez sur Internet…'
              }
              className="flex-1 min-h-[46px] max-h-32 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Envoyer"
              className="min-h-[46px] min-w-[46px] sm:px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Envoyer</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
