import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  FIELD_LIMITS,
  isValidOptionalHttpsUrl,
  normalizeRoomCode,
  sanitizeStringList,
  truncateText,
} from './validation';
import type {
  Assignment,
  AssignmentKind,
  AssignmentStatus,
  Course,
  CourseImageKey,
  Enrollment,
  Lesson,
  SimulationType,
  Submission,
  SubmissionStatus,
} from '../types';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

// -----------------------------------------------------------------------------
// Courses
// -----------------------------------------------------------------------------
export async function fetchCourses(userId: string, isTeacher: boolean, isAdmin: boolean): Promise<Course[]> {
  const path = 'courses';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(40))
      : isTeacher
        ? query(collection(db, path), where('teacherId', '==', userId), limit(40))
        : query(collection(db, path), where('isPublished', '==', true), limit(40));

    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }));

    // If teacher also wants published courses from others (when non-admin)
    if (isTeacher && !isAdmin) {
      const pubSnap = await getDocs(query(collection(db, path), where('isPublished', '==', true), limit(40)));
      const map = new Map<string, Course>();
      for (const c of items) map.set(c.id, c);
      for (const d of pubSnap.docs) {
        if (!map.has(d.id)) map.set(d.id, { id: d.id, ...(d.data() as Omit<Course, 'id'>) });
      }
      return Array.from(map.values());
    }

    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCourse(input: {
  title: string;
  subject: string;
  level: string;
  summary: string;
  roomCode: string;
  simulationType: SimulationType;
  imageKey: CourseImageKey;
  teacherId: string;
  teacherName: string;
  isPublished: boolean;
}): Promise<string> {
  const id = makeId('crs');
  const path = `courses/${id}`;
  const roomCode = normalizeRoomCode(input.roomCode) || `SALLE-${Math.floor(100 + Math.random() * 899)}`;

  const payload = {
    title: truncateText(input.title, FIELD_LIMITS.courseTitle.max),
    subject: truncateText(input.subject, FIELD_LIMITS.subject.max),
    level: truncateText(input.level, FIELD_LIMITS.level.max),
    summary: truncateText(input.summary, FIELD_LIMITS.summary.max),
    roomCode: roomCode.length >= 4 ? roomCode : `CL-${roomCode}01`,
    simulationType: input.simulationType,
    imageKey: input.imageKey,
    teacherId: input.teacherId,
    teacherName: truncateText(input.teacherName, FIELD_LIMITS.displayName.max),
    isPublished: input.isPublished,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (payload.title.length < 2 || payload.summary.length < 4) {
    throw new Error('Veuillez saisir un titre et un résumé valides.');
  }

  try {
    await setDoc(doc(db, 'courses', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCourseMeetLink(
  courseId: string,
  meetUri: string,
  meetCode: string
): Promise<void> {
  const path = `courses/${courseId}`;
  const cleanUri = meetUri.trim().slice(0, 300);
  if (cleanUri !== '' && !cleanUri.startsWith('https://')) {
    throw new Error('Le lien de la salle vidéo doit commencer par https://.');
  }
  const cleanCode = meetCode.trim().slice(0, 40);
  try {
    await updateDoc(doc(db, 'courses', courseId), {
      meetUri: cleanUri,
      meetCode: cleanCode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCoursePublishState(
  courseId: string,
  isPublished: boolean
): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    await updateDoc(doc(db, 'courses', courseId), {
      isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCourse(courseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}`);
  }
}

// -----------------------------------------------------------------------------
// Lessons
// -----------------------------------------------------------------------------
export async function fetchLessons(
  courseId: string,
  isTeacherOfCourse: boolean,
  userId: string,
  isAdmin = false
): Promise<Lesson[]> {
  const path = `courses/${courseId}/lessons`;
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(40))
      : isTeacherOfCourse
        ? query(collection(db, path), where('teacherId', '==', userId), limit(40))
        : query(collection(db, path), where('isVisible', '==', true), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Lesson, 'id'>) }))
      .sort((a, b) => a.orderIndex - b.orderIndex);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createLesson(input: {
  courseId: string;
  teacherId: string;
  title: string;
  orderIndex: number;
  objective: string;
  content: string;
  quizQuestion: string;
  quizOptions: string[];
  quizCorrectIndex: number;
}): Promise<string> {
  const id = makeId('lsn');
  const path = `courses/${input.courseId}/lessons/${id}`;
  const cleanOptions = sanitizeStringList(input.quizOptions, FIELD_LIMITS.quizOptionsMax, 240);
  const safeCorrect = Math.min(Math.max(Math.round(input.quizCorrectIndex), 0), Math.max(0, cleanOptions.length - 1));

  try {
    await setDoc(doc(db, 'courses', input.courseId, 'lessons', id), {
      courseId: input.courseId,
      teacherId: input.teacherId,
      title: truncateText(input.title, FIELD_LIMITS.lessonTitle.max),
      orderIndex: Math.min(Math.max(Math.round(input.orderIndex), 0), 100),
      objective: truncateText(input.objective, FIELD_LIMITS.objective.max),
      content: truncateText(input.content, FIELD_LIMITS.lessonContent.max),
      quizQuestion: truncateText(input.quizQuestion, FIELD_LIMITS.quizQuestion.max),
      quizOptions: cleanOptions,
      quizCorrectIndex: safeCorrect,
      isVisible: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// -----------------------------------------------------------------------------
// Enrollments & Lesson Progress
// -----------------------------------------------------------------------------
export async function fetchMyEnrollment(courseId: string, studentId: string): Promise<Enrollment | null> {
  const path = `courses/${courseId}/enrollments/${studentId}`;
  try {
    const snap = await getDoc(doc(db, 'courses', courseId, 'enrollments', studentId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Enrollment, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function toggleLessonCompletion(input: {
  courseId: string;
  teacherId: string;
  studentId: string;
  studentName: string;
  lessonId: string;
  existing: Enrollment | null;
}): Promise<Enrollment> {
  const ref = doc(db, 'courses', input.courseId, 'enrollments', input.studentId);
  const path = `courses/${input.courseId}/enrollments/${input.studentId}`;
  const currentIds = input.existing?.completedLessonIds || [];
  const nextIds = currentIds.includes(input.lessonId)
    ? currentIds.filter((id) => id !== input.lessonId)
    : [...currentIds, input.lessonId].slice(0, 50);

  try {
    if (!input.existing) {
      await setDoc(ref, {
        courseId: input.courseId,
        studentId: input.studentId,
        studentName: truncateText(input.studentName, FIELD_LIMITS.displayName.max),
        teacherId: input.teacherId,
        completedLessonIds: nextIds,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        studentName: truncateText(input.studentName, FIELD_LIMITS.displayName.max),
        completedLessonIds: nextIds,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: input.studentId,
      courseId: input.courseId,
      studentId: input.studentId,
      studentName: truncateText(input.studentName, FIELD_LIMITS.displayName.max),
      teacherId: input.teacherId,
      completedLessonIds: nextIds,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Assignments
// -----------------------------------------------------------------------------
export async function fetchAssignments(
  courseId: string,
  userId: string,
  isTeacherOfCourse: boolean,
  isAdmin: boolean
): Promise<Assignment[]> {
  const path = `courses/${courseId}/assignments`;
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(40))
      : isTeacherOfCourse
        ? query(collection(db, path), where('teacherId', '==', userId), limit(40))
        : query(collection(db, path), where('status', 'in', ['open', 'live', 'closed']), limit(40));

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAssignment(input: {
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
}): Promise<string> {
  const id = makeId('asg');
  const path = `courses/${input.courseId}/assignments/${id}`;

  try {
    await setDoc(doc(db, 'courses', input.courseId, 'assignments', id), {
      courseId: input.courseId,
      teacherId: input.teacherId,
      title: truncateText(input.title, FIELD_LIMITS.assignmentTitle.max),
      instructions: truncateText(input.instructions, FIELD_LIMITS.instructions.max),
      kind: input.kind,
      status: input.status,
      dueLabel: truncateText(input.dueLabel, FIELD_LIMITS.dueLabel.max),
      durationMinutes: Math.min(Math.max(Math.round(input.durationMinutes), 1), 180),
      maxScore: Math.min(Math.max(Math.round(input.maxScore), 1), 100),
      questions: sanitizeStringList(input.questions, FIELD_LIMITS.questionsMax, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAssignmentStatus(
  courseId: string,
  assignmentId: string,
  status: AssignmentStatus
): Promise<void> {
  const path = `courses/${courseId}/assignments/${assignmentId}`;
  try {
    await updateDoc(doc(db, 'courses', courseId, 'assignments', assignmentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Submissions & Teacher Grading
// -----------------------------------------------------------------------------
export async function submitExercise(input: {
  courseId: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  maxScore: number;
  answerText: string;
  reasoningSteps: string;
  attachmentUrl: string;
  liveAnswers: string[];
  existing: Submission | null;
}): Promise<void> {
  const path = `courses/${input.courseId}/assignments/${input.assignmentId}/submissions/${input.studentId}`;
  const cleanUrl = input.attachmentUrl.trim();
  if (!isValidOptionalHttpsUrl(cleanUrl)) {
    throw new Error('Le lien de pièce jointe doit commencer par https://.');
  }
  const cleanAnswer = truncateText(input.answerText, FIELD_LIMITS.answerText.max);
  if (cleanAnswer.length < 1) {
    throw new Error('Veuillez saisir votre réponse avant d’envoyer l’exercice.');
  }
  const cleanSteps = truncateText(input.reasoningSteps, FIELD_LIMITS.reasoningSteps.max);
  const cleanLive = sanitizeStringList(input.liveAnswers, FIELD_LIMITS.questionsMax, 600);

  const ref = doc(db, 'courses', input.courseId, 'assignments', input.assignmentId, 'submissions', input.studentId);

  try {
    if (!input.existing) {
      await setDoc(ref, {
        courseId: input.courseId,
        assignmentId: input.assignmentId,
        studentId: input.studentId,
        studentName: truncateText(input.studentName, FIELD_LIMITS.displayName.max),
        teacherId: input.teacherId,
        answerText: cleanAnswer,
        reasoningSteps: cleanSteps,
        attachmentUrl: cleanUrl,
        liveAnswers: cleanLive,
        status: 'submitted',
        score: 0,
        maxScore: Math.min(Math.max(Math.round(input.maxScore), 1), 100),
        rubricUnderstanding: 0,
        rubricMethod: 0,
        rubricPresentation: 0,
        teacherFeedback: '',
        isGraded: false,
        gradedBy: '',
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        answerText: cleanAnswer,
        reasoningSteps: cleanSteps,
        attachmentUrl: cleanUrl,
        liveAnswers: cleanLive,
        status: 'submitted',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function gradeSubmission(input: {
  courseId: string;
  assignmentId: string;
  submissionId: string;
  teacherId: string;
  status: Extract<SubmissionStatus, 'graded' | 'revision_requested'>;
  score: number;
  maxScore: number;
  rubricUnderstanding: number;
  rubricMethod: number;
  rubricPresentation: number;
  teacherFeedback: string;
}): Promise<void> {
  const path = `courses/${input.courseId}/assignments/${input.assignmentId}/submissions/${input.submissionId}`;
  const clampedScore = Math.min(Math.max(Number(input.score.toFixed(1)), 0), input.maxScore);
  try {
    await updateDoc(
      doc(db, 'courses', input.courseId, 'assignments', input.assignmentId, 'submissions', input.submissionId),
      {
        status: input.status,
        score: clampedScore,
        rubricUnderstanding: Math.min(Math.max(Math.round(input.rubricUnderstanding), 0), 5),
        rubricMethod: Math.min(Math.max(Math.round(input.rubricMethod), 0), 5),
        rubricPresentation: Math.min(Math.max(Math.round(input.rubricPresentation), 0), 5),
        teacherFeedback: truncateText(input.teacherFeedback, FIELD_LIMITS.teacherFeedback.max),
        isGraded: input.status === 'graded',
        gradedBy: input.teacherId,
        updatedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Explicit One-Shot Seed (<= 10 docs, triggered only by teacher button click)
// -----------------------------------------------------------------------------
export async function seedSampleCurriculum(teacherId: string, teacherName: string): Promise<void> {
  const safeTeacherName = truncateText(teacherName, FIELD_LIMITS.displayName.max);
  const batch = writeBatch(db);

  const mathId = 'crs-maths-fonctions';
  const physId = 'crs-physique-ohm';
  const litId = 'crs-methodo-synthese';

  batch.set(doc(db, 'courses', mathId), {
    title: 'Fonctions du second degré',
    subject: 'Mathématiques',
    level: 'Première',
    summary: 'Étudier le signe du discriminant, le sommet de la parabole et résoudre des équations quadratiques à l’aide du simulateur graphique.',
    roomCode: 'MATH-204',
    simulationType: 'quadratic',
    imageKey: 'math',
    teacherId,
    teacherName: safeTeacherName,
    isPublished: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'courses', physId), {
    title: 'Circuits électriques & Loi d’Ohm',
    subject: 'Physique-Chimie',
    level: 'Seconde',
    summary: 'Comprendre la relation U = R × I, mesurer la puissance dissipée et simuler l’impact de la résistance sur l’intensité.',
    roomCode: 'PHYS-108',
    simulationType: 'circuit',
    imageKey: 'physics',
    teacherId,
    teacherName: safeTeacherName,
    isPublished: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'courses', litId), {
    title: 'Méthodologie de la synthèse',
    subject: 'Français',
    level: 'Terminale',
    summary: 'Construire une problématique claire, structurer un plan argumenté et rédiger des transitions fluides pour l’épreuve écrite.',
    roomCode: 'FRAN-302',
    simulationType: 'steps',
    imageKey: 'literature',
    teacherId,
    teacherName: safeTeacherName,
    isPublished: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3 starter lessons (1 per course)
  batch.set(doc(db, 'courses', mathId, 'lessons', 'lsn-discriminant'), {
    courseId: mathId,
    teacherId,
    title: 'Forme canonique et discriminant',
    orderIndex: 0,
    objective: 'Déterminer le nombre de racines réelles selon le signe de Δ = b² - 4ac.',
    content: 'Une fonction polynôme du second degré s’écrit f(x) = ax² + bx + c avec a ≠ 0. Son sommet a pour abscisse α = -b / (2a). Le discriminant Δ = b² - 4ac indique immédiatement si la courbe coupe l’axe des abscisses en deux points (Δ > 0), un point tangent (Δ = 0) ou aucun point réel (Δ < 0).',
    quizQuestion: 'Combien de racines réelles possède f(x) = x² - 4x + 4 ?',
    quizOptions: ['Aucune racine réelle', 'Une racine double (x = 2)', 'Deux racines distinctes'],
    quizCorrectIndex: 1,
    isVisible: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'courses', physId, 'lessons', 'lsn-loi-ohm'), {
    courseId: physId,
    teacherId,
    title: 'Tension, résistance et intensité',
    orderIndex: 0,
    objective: 'Calculer l’intensité I et la puissance P à partir de U et R.',
    content: 'Dans un conducteur ohmique, la tension U (en Volts) est proportionnelle à l’intensité I (en Ampères) : U = R × I. Plus la résistance R (en Ohms) augmente à tension constante, plus le courant diminue. La puissance électrique dissipée vaut P = U × I (en Watts).',
    quizQuestion: 'Pour U = 12 V et R = 24 Ω, quelle est l’intensité du courant ?',
    quizOptions: ['0,5 A', '2 A', '288 A'],
    quizCorrectIndex: 0,
    isVisible: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'courses', litId, 'lessons', 'lsn-problematique'), {
    courseId: litId,
    teacherId,
    title: 'Formuler une problématique précise',
    orderIndex: 0,
    objective: 'Passer d’un thème général à une question directrice nuancée.',
    content: 'Une synthèse efficace évite le simple résumé de documents. Commencez par repérer les points de convergence et les tensions entre les textes du corpus, puis formulez une question ouverte qui invite à comparer les arguments en deux ou trois axes progressifs.',
    quizQuestion: 'Quelle est la qualité principale d’une bonne problématique ?',
    quizOptions: ['Se répondre par oui ou non', 'Reprendre le titre mot pour mot', 'Ouvrir un débat nuancé entre les documents'],
    quizCorrectIndex: 2,
    isVisible: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3 assignments (including 1 live assignment)
  batch.set(doc(db, 'courses', mathId, 'assignments', 'asg-live-parabole'), {
    courseId: mathId,
    teacherId,
    title: 'Devoir en live : Étude d’une parabole',
    instructions: 'Répondez aux trois questions ci-dessous pendant la session chronométrée. Utilisez le simulateur de courbe si besoin pour vérifier vos résultats.',
    kind: 'live',
    status: 'live',
    dueLabel: 'Session en direct',
    durationMinutes: 15,
    maxScore: 20,
    questions: [
      'Calculer le discriminant Δ de f(x) = 2x² - 8x + 6.',
      'Donner les coordonnées du sommet S(α ; β).',
      'Préciser les deux racines réelles x₁ et x₂.',
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'courses', mathId, 'assignments', 'asg-ex-trajectoire'), {
    courseId: mathId,
    teacherId,
    title: 'Exercice : Trajectoire d’un projectile',
    instructions: 'La hauteur d’un ballon lancé est modélisée par h(t) = -5t² + 10t + 2. Déterminez la hauteur maximale atteinte et détaillez chaque étape de votre raisonnement.',
    kind: 'exercise',
    status: 'open',
    dueLabel: 'À rendre cette semaine',
    durationMinutes: 30,
    maxScore: 20,
    questions: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'courses', physId, 'assignments', 'asg-ex-dimensionnement'), {
    courseId: physId,
    teacherId,
    title: 'Exercice : Dimensionner une résistance',
    instructions: 'Un montage fonctionne sous 9 V avec une intensité maximale souhaitée de 0,3 A. Calculez la résistance minimale à installer et la puissance dissipée.',
    kind: 'exercise',
    status: 'open',
    dueLabel: 'Prochain cours',
    durationMinutes: 20,
    maxScore: 20,
    questions: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'courses');
  }
}
