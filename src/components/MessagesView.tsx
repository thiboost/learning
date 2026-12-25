import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { InteractiveMessagesPanel } from './InteractiveMessagesPanel';
import { InviteModal } from './InviteModal';
import { usePersistedMessages } from '../hooks/usePersistedMessages';
import { getReadableError } from '../lib/validation';
import type { Course, MessageKind, ReactionKey, UserRole } from '../types';

interface MessagesViewProps {
  courses: Course[];
  activeCourse: Course | null;
  onSelectCourse: (courseId: string) => void;
  userId: string;
  userName: string;
  effectiveRole: UserRole;
  isAdmin: boolean;
}

export function MessagesView({
  courses,
  activeCourse,
  onSelectCourse,
  userId,
  userName,
  effectiveRole,
  isAdmin,
}: MessagesViewProps) {
  const [error, setError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const persisted = usePersistedMessages({
    courseId: activeCourse?.id || null,
    userId,
    userName,
    role: effectiveRole,
    enabled: Boolean(activeCourse),
  });

  const runSafe = (action: () => Promise<void>) => {
    setError(null);
    action().catch((err) => {
      setError(getReadableError(err));
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Historique sauvegardé · Sondages · Questions résolubles
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold font-display text-slate-900 tracking-tight mt-1">
            Messages interactifs
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {courses.length > 0 && (
            <select
              aria-label="Choisir le salon du cours"
              value={activeCourse?.id || ''}
              onChange={(e) => onSelectCourse(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.subject} · {c.roomCode}
                </option>
              ))}
            </select>
          )}
          {activeCourse && (
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-xl hover:bg-blue-800 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              Inviter
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-red-900 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}

      {!activeCourse ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-600">
          Sélectionnez ou créez un cours pour accéder à ses messages et sondages sauvegardés.
        </div>
      ) : (
        <InteractiveMessagesPanel
          messages={persisted.messages}
          userId={userId}
          effectiveRole={effectiveRole}
          connected={!persisted.loading}
          onSendMessage={(payload: {
            text: string;
            kind?: MessageKind;
            replyToId?: string | null;
            poll?: { question: string; options: string[] };
          }) => runSafe(() => persisted.sendMessage(payload))}
          onReact={(id: string, reaction: ReactionKey) => runSafe(() => persisted.react(id, reaction))}
          onPin={(id: string) => runSafe(() => persisted.pin(id))}
          onToggleAnswered={(id: string) => runSafe(() => persisted.toggleAnswered(id))}
          onVote={(id: string, optId: string) => runSafe(() => persisted.vote(id, optId))}
          onClosePoll={(id: string) => runSafe(() => persisted.closePoll(id))}
        />
      )}

      {inviteOpen && activeCourse && (
        <InviteModal
          course={activeCourse}
          initialMode="messages"
          userId={userId}
          userName={userName}
          effectiveRole={effectiveRole}
          isAdmin={isAdmin}
          onClose={() => setInviteOpen(false)}
        />
      )}
    </div>
  );
}
