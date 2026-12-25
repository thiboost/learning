import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCheck,
  ClipboardCheck,
  Megaphone,
  MessageSquare,
  UserPlus,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { markNotificationRead } from '../lib/extendedService';
import { formatShortTime } from '../lib/validation';
import type { NavTab, NotificationItem, NotificationKind } from '../types';

interface NotificationsPanelProps {
  userId: string;
  onNavigateTab: (tab: NavTab, courseId?: string) => void;
  variant?: 'sidebar' | 'mobile';
}

function toMillis(ts?: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function getKindMeta(kind: NotificationKind, title = ''): {
  label: string;
  target: NavTab;
  Icon: React.FC<{ className?: string }>;
} {
  switch (kind) {
    case 'assignment':
      return { label: 'Devoir', target: 'assignments', Icon: ClipboardCheck };
    case 'submission':
      return { label: 'Rendu', target: 'assignments', Icon: ClipboardCheck };
    case 'graded':
      return { label: 'Correction', target: 'assignments', Icon: CheckCheck };
    case 'session':
      return { label: 'Séance', target: 'calendar', Icon: Calendar };
    case 'announcement':
      return { label: 'Annonce', target: 'messages', Icon: Megaphone };
    case 'invite':
      return {
        label: 'Invitation',
        target: title.toLowerCase().includes('visio') ? 'video' : 'messages',
        Icon: UserPlus,
      };
    default:
      return { label: 'Notification', target: 'overview', Icon: MessageSquare };
  }
}

export function NotificationsPanel({
  userId,
  onNavigateTab,
  variant = 'sidebar',
}: NotificationsPanelProps) {
  const [open, setOpen] = useState(false);
  const [directItems, setDirectItems] = useState<NotificationItem[]>([]);
  const [globalItems, setGlobalItems] = useState<NotificationItem[]>([]);
  const [seenBroadcastIds, setSeenBroadcastIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`savoir_seen_ntf_${userId}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!userId) return;
    const path = 'notifications';

    const directQ = query(
      collection(db, path),
      where('recipientId', '==', userId),
      limit(25)
    );
    const globalQ = query(
      collection(db, path),
      where('recipientId', '==', 'all'),
      limit(25)
    );

    const unsubDirect = onSnapshot(
      directQ,
      (snap) => {
        setDirectItems(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NotificationItem, 'id'>),
          }))
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path)
    );

    const unsubGlobal = onSnapshot(
      globalQ,
      (snap) => {
        setGlobalItems(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NotificationItem, 'id'>),
          }))
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path)
    );

    return () => {
      unsubDirect();
      unsubGlobal();
    };
  }, [userId]);

  const items = useMemo(() => {
    const map = new Map<string, NotificationItem>();
    for (const item of [...directItems, ...globalItems]) {
      // Avoid showing a user's own broadcast actions back to themselves
      if (item.recipientId === 'all' && item.actorId === userId) continue;
      map.set(item.id, item);
    }
    return Array.from(map.values())
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
      .slice(0, 30);
  }, [directItems, globalItems, userId]);

  const isUnread = (item: NotificationItem): boolean => {
    if (item.recipientId === 'all') {
      return !seenBroadcastIds.includes(item.id);
    }
    return !item.isRead;
  };

  const unreadCount = items.filter(isUnread).length;

  const markBroadcastSeen = (ids: string[]) => {
    if (ids.length === 0) return;
    setSeenBroadcastIds((prev) => {
      const next = Array.from(new Set([...prev, ...ids])).slice(-100);
      try {
        window.localStorage.setItem(`savoir_seen_ntf_${userId}`, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const handleOpenItem = (item: NotificationItem) => {
    const meta = getKindMeta(item.kind, item.title);
    if (item.recipientId === 'all') {
      markBroadcastSeen([item.id]);
    } else if (!item.isRead) {
      void markNotificationRead(item);
    }
    setOpen(false);
    onNavigateTab(meta.target, item.courseId || undefined);
  };

  const handleMarkAllRead = () => {
    const broadcastIds = items.filter((i) => i.recipientId === 'all').map((i) => i.id);
    markBroadcastSeen(broadcastIds);
    items
      .filter((i) => i.recipientId !== 'all' && !i.isRead)
      .forEach((i) => {
        void markNotificationRead(i);
      });
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
        >
          <span className="flex items-center gap-3">
            <Bell className="w-[18px] h-[18px] shrink-0" />
            <span>Notifications</span>
          </span>
          {unreadCount > 0 && (
            <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-blue-700 text-white text-[11px] font-mono font-semibold flex items-center justify-center tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      ) : (
        <button
          type="button"
          aria-label="Notifications"
          onClick={() => setOpen(true)}
          className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
        >
          <Bell className="w-[18px] h-[18px]" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-blue-700 text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full sm:w-[400px] max-h-[82vh] sm:max-h-screen bg-white rounded-t-3xl sm:rounded-none sm:border-l border-slate-200 flex flex-col overflow-hidden">
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-2.5 sm:hidden" />

            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold font-display text-slate-900">
                  Notifications
                </h2>
                <p className="text-xs text-slate-500">
                  {unreadCount > 0
                    ? `${unreadCount} non lue${unreadCount > 1 ? 's' : ''}`
                    : 'Tout est à jour'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800 px-2 py-1"
                  >
                    Tout lire
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={() => setOpen(false)}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {items.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <Bell className="w-7 h-7 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-slate-700">
                    Aucune notification pour le moment
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Vous serez prévenu dès qu’un devoir, une copie, une correction, une séance ou une annonce est publié.
                  </p>
                </div>
              ) : (
                items.map((item) => {
                  const meta = getKindMeta(item.kind, item.title);
                  const unread = isUnread(item);
                  const Icon = meta.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className={`w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex items-start gap-3 ${
                        unread ? 'bg-blue-50/40' : 'bg-white'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          unread
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">{meta.label}</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {formatShortTime(item.createdAt)}
                          </span>
                        </div>
                        <p
                          className={`text-sm mt-0.5 ${
                            unread ? 'font-semibold text-slate-900' : 'font-medium text-slate-800'
                          }`}
                        >
                          {item.title}
                        </p>
                        {item.body && (
                          <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                            {item.body}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
