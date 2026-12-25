export type UserRole = 'teacher' | 'student';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SimulationType = 'quadratic' | 'circuit' | 'steps';
export type CourseImageKey = 'math' | 'physics' | 'literature' | 'studio';

export interface Course {
  id: string;
  title: string;
  subject: string;
  level: string;
  summary: string;
  roomCode: string;
  simulationType: SimulationType;
  imageKey: CourseImageKey;
  teacherId: string;
  teacherName: string;
  meetUri?: string;
  meetCode?: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Lesson {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  orderIndex: number;
  objective: string;
  content: string;
  quizQuestion: string;
  quizOptions: string[];
  quizCorrectIndex: number;
  isVisible: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Enrollment {
  id: string;
  courseId: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  completedLessonIds: string[];
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export type AssignmentKind = 'exercise' | 'live';
export type AssignmentStatus = 'draft' | 'open' | 'live' | 'closed';

export interface Assignment {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  instructions: string;
  kind: AssignmentKind;
  status: AssignmentStatus;
  dueLabel: string;
  durationMinutes: number;
  maxScore: number;
  questions: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SubmissionStatus = 'submitted' | 'revision_requested' | 'graded';

export interface Submission {
  id: string;
  courseId: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  answerText: string;
  reasoningSteps: string;
  attachmentUrl: string;
  liveAnswers: string[];
  status: SubmissionStatus;
  score: number;
  maxScore: number;
  rubricUnderstanding: number;
  rubricMethod: number;
  rubricPresentation: number;
  teacherFeedback: string;
  isGraded: boolean;
  gradedBy: string;
  submittedAt?: unknown;
  updatedAt?: unknown;
}

export interface Participant {
  clientId: string;
  userId: string;
  name: string;
  role: UserRole;
  handRaised: boolean;
  inCall?: boolean;
  audioMuted?: boolean;
  videoOff?: boolean;
  screenSharing?: boolean;
  joinedAt: number;
}

export type RtcSignalType = 'offer' | 'answer' | 'ice';

export interface RtcSignalMessage {
  fromClientId: string;
  signalType: RtcSignalType;
  data: unknown;
}

export type MessageKind = 'text' | 'question' | 'announcement' | 'poll';

export type ReactionKey = 'like' | 'check' | 'question' | 'applause';

export interface PollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface InteractivePoll {
  question: string;
  options: PollOption[];
  closed: boolean;
}

export interface ChatMessage {
  id: string;
  clientId: string;
  userId: string;
  senderName: string;
  role: UserRole;
  kind: MessageKind;
  text: string;
  pinned: boolean;
  answered: boolean;
  replyToId: string | null;
  reactions: Record<string, string[]>;
  poll: InteractivePoll | null;
  createdAt: number;
}

export interface BoardPoint {
  x: number;
  y: number;
}

export interface BoardStroke {
  id: string;
  color: string;
  width: number;
  points: BoardPoint[];
  authorId: string;
}

export interface LiveResponseSummary {
  studentId: string;
  studentName: string;
  answeredCount: number;
  totalQuestions: number;
  submitted: boolean;
  updatedAt: number;
}

export interface LiveSessionState {
  assignmentId: string;
  title: string;
  durationMinutes: number;
  totalQuestions: number;
  startedAt: number;
  endsAt: number;
  status: 'live' | 'ended';
  responses: Record<string, LiveResponseSummary>;
}

export type AttendanceStatus = 'present' | 'late' | 'absent';

export interface AttendanceRecord {
  studentId: string;
  studentName: string;
  status: AttendanceStatus;
}

export interface AttendanceSession {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  dateLabel: string;
  records: AttendanceRecord[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScheduledSession {
  id: string;
  courseId: string;
  teacherId: string;
  title: string;
  startIso: string;
  endIso: string;
  meetUri: string;
  calendarEventId: string;
  calendarHtmlLink: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NotificationKind = 'assignment' | 'graded' | 'submission' | 'announcement' | 'session' | 'invite';

export interface NotificationItem {
  id: string;
  recipientId: string;
  courseId: string;
  actorId: string;
  actorName: string;
  kind: NotificationKind;
  title: string;
  body: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface PersistedCourseMessage {
  id: string;
  courseId: string;
  senderId: string;
  senderName: string;
  role: UserRole;
  kind: MessageKind;
  text: string;
  pinned: boolean;
  answered: boolean;
  replyToId: string;
  reactions: Record<string, string[]>;
  pollQuestion: string;
  pollOptions: string[];
  pollVotes: Record<string, number>;
  pollClosed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUserEntry extends UserProfile {
  email: string;
  hasTeacherRecord: boolean;
}

export interface SpotlightLesson {
  id: string;
  courseId: string;
  title: string;
  objective: string;
}

export interface ActiveRoomSummary {
  roomCode: string;
  participantCount: number;
  inCallCount: number;
  raisedHandsCount: number;
  videoLocked: boolean;
  activeLesson: SpotlightLesson | null;
}

export type NavTab =
  | 'overview'
  | 'courses'
  | 'video'
  | 'ai'
  | 'calendar'
  | 'messages'
  | 'assignments'
  | 'gradebook'
  | 'attendance'
  | 'admin';
