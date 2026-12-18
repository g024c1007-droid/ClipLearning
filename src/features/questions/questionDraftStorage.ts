import 'expo-sqlite/localStorage/install';

const DRAFT_PREFIX = 'cliplearning:question-draft';

export type QuestionDraft = {
  courseId: string;
  lessonId: string;
  currentIndex: number;
  selectedAnswers: Record<string, string>;
  savedAt: string;
};

export function saveQuestionDraft(params: {
  courseId: string;
  currentIndex: number;
  lessonId: string;
  selectedAnswers: Record<string, string>;
  userId: string;
}) {
  const draft: QuestionDraft = {
    courseId: params.courseId,
    lessonId: params.lessonId,
    currentIndex: Math.max(0, params.currentIndex),
    selectedAnswers: params.selectedAnswers,
    savedAt: new Date().toISOString(),
  };

  globalThis.localStorage.setItem(
    getQuestionDraftKey(params.userId, params.lessonId),
    JSON.stringify(draft),
  );
}

export function getQuestionDraft(userId: string, lessonId: string) {
  return parseDraft(
    globalThis.localStorage.getItem(getQuestionDraftKey(userId, lessonId)),
  );
}

export function deleteQuestionDraft(userId: string, lessonId: string) {
  globalThis.localStorage.removeItem(getQuestionDraftKey(userId, lessonId));
}

export function clearQuestionDraftsForUser(userId: string) {
  getAllDraftKeys()
    .filter((key) => key.startsWith(`${DRAFT_PREFIX}:${userId}:`))
    .forEach((key) => globalThis.localStorage.removeItem(key));
}

export function getLatestCourseQuestionDraft(params: {
  completedLessonIds: Set<string>;
  courseId: string;
  userId: string;
}) {
  const drafts = getAllDraftKeys()
    .filter((key) => key.startsWith(`${DRAFT_PREFIX}:${params.userId}:`))
    .map((key) => ({
      key,
      draft: parseDraft(globalThis.localStorage.getItem(key)),
    }))
    .filter(
      (
        entry,
      ): entry is {
        key: string;
        draft: QuestionDraft;
      } => entry.draft !== null && entry.draft.courseId === params.courseId,
    );

  drafts
    .filter((entry) => params.completedLessonIds.has(entry.draft.lessonId))
    .forEach((entry) => globalThis.localStorage.removeItem(entry.key));

  return (
    drafts
      .filter((entry) => !params.completedLessonIds.has(entry.draft.lessonId))
      .sort(
        (left, right) =>
          Date.parse(right.draft.savedAt) - Date.parse(left.draft.savedAt),
      )[0]?.draft ?? null
  );
}

export function getQuestionDraftKey(userId: string, lessonId: string) {
  return `${DRAFT_PREFIX}:${userId}:${lessonId}`;
}

function getAllDraftKeys() {
  const keys: string[] = [];

  for (let index = 0; index < globalThis.localStorage.length; index += 1) {
    const key = globalThis.localStorage.key(index);
    if (key?.startsWith(`${DRAFT_PREFIX}:`)) {
      keys.push(key);
    }
  }

  return keys;
}

function parseDraft(value: string | null): QuestionDraft | null {
  if (!value) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(value);
    if (!isRecord(parsed)) {
      return null;
    }

    const selectedAnswers = parsed.selectedAnswers;
    if (!isRecord(selectedAnswers)) {
      return null;
    }

    const answers = Object.fromEntries(
      Object.entries(selectedAnswers).filter(
        (entry): entry is [string, string] =>
          typeof entry[0] === 'string' && typeof entry[1] === 'string',
      ),
    );

    if (
      typeof parsed.courseId !== 'string' ||
      typeof parsed.lessonId !== 'string' ||
      typeof parsed.currentIndex !== 'number' ||
      typeof parsed.savedAt !== 'string'
    ) {
      return null;
    }

    return {
      courseId: parsed.courseId,
      lessonId: parsed.lessonId,
      currentIndex: parsed.currentIndex,
      selectedAnswers: answers,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
