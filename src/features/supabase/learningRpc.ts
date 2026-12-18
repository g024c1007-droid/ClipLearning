import { supabase } from '@/lib/supabase';

import {
  AppError,
  createAppError,
  createAppErrorFromRpcFailure,
  createAppErrorFromSupabaseError,
} from './appError';
import type {
  AnswerAttemptResultSuccess,
  AnswerResultChoice,
  AnswerResultQuestion,
  CourseCurriculumSuccess,
  CourseProgressSuccess,
  CurriculumLesson,
  CurriculumUnit,
  CurriculumVideo,
  LearningHomeCourse,
  LearningHomeSuccess,
  PublicQuestion,
  PublicQuestionChoice,
  PublicQuestionSetSuccess,
  ResumeTargetSuccess,
  SaveVideoProgressSuccess,
  SubmitAnswerInput,
  SubmitQuestionSetSuccess,
} from './rpcTypes';

type RpcArgs = Record<string, unknown>;
type Parser<T> = (value: unknown) => T;

export async function getLearningHome() {
  return callRpc('get_learning_home', undefined, parseLearningHome);
}

export async function getCourseCurriculum(courseId: string) {
  return callRpc(
    'get_course_curriculum',
    { p_course_id: courseId },
    parseCourseCurriculum,
  );
}

export async function getCourseProgress(courseId: string) {
  return callRpc(
    'get_course_progress',
    { p_course_id: courseId },
    parseCourseProgress,
  );
}

export async function getResumeTarget(courseId?: string | null) {
  return callRpc(
    'get_resume_target',
    { p_course_id: courseId ?? null },
    parseResumeTarget,
  );
}

export async function saveVideoProgress(params: {
  videoId: string;
  positionSeconds: number;
  eventTime: string;
  markViewed?: boolean;
  playStarted?: boolean;
}) {
  return callRpc(
    'save_video_progress',
    {
      p_video_id: params.videoId,
      p_position_seconds: params.positionSeconds,
      p_event_time: params.eventTime,
      p_mark_viewed: params.markViewed ?? false,
      p_play_started: params.playStarted ?? false,
    },
    parseSaveVideoProgress,
  );
}

export async function getPublicQuestionSet(lessonId: string) {
  return callRpc(
    'get_public_question_set',
    { p_lesson_id: lessonId },
    parsePublicQuestionSet,
  );
}

export async function submitQuestionSet(params: {
  lessonId: string;
  clientRequestId: string;
  answers: SubmitAnswerInput[];
}) {
  return callRpc(
    'submit_question_set',
    {
      p_lesson_id: params.lessonId,
      p_client_request_id: params.clientRequestId,
      p_answers: params.answers,
    },
    parseSubmitQuestionSet,
  );
}

export async function getAnswerAttemptResult(attemptId: string) {
  return callRpc(
    'get_answer_attempt_result',
    { p_attempt_id: attemptId },
    parseAnswerAttemptResult,
  );
}

async function callRpc<T>(
  rpcName: string,
  args: RpcArgs | undefined,
  parseSuccess: Parser<T>,
) {
  const { data, error } =
    args === undefined
      ? await supabase.rpc(rpcName)
      : await supabase.rpc(rpcName, args);

  if (error) {
    throw createAppErrorFromSupabaseError(error, rpcName);
  }

  const envelope = requireRecord(data, rpcName);
  const ok = requireBoolean(envelope, 'ok', rpcName);

  if (!ok) {
    throw createAppErrorFromRpcFailure(
      requireString(envelope, 'error_code', rpcName),
      rpcName,
    );
  }

  return parseSuccess(envelope);
}

function parseLearningHome(value: unknown): LearningHomeSuccess {
  const record = requireRecord(value, 'get_learning_home');
  return {
    ok: true,
    courses: requireArray(record, 'courses', 'get_learning_home').map(
      parseLearningHomeCourse,
    ),
    resume_target: parseResumeTarget(
      requireValue(record, 'resume_target', 'get_learning_home'),
    ),
  };
}

function parseLearningHomeCourse(value: unknown): LearningHomeCourse {
  const record = requireRecord(value, 'learning_home.course');
  return {
    course_id: requireString(record, 'course_id', 'learning_home.course'),
    title: requireString(record, 'title', 'learning_home.course'),
    description: optionalString(record, 'description', 'learning_home.course'),
    thumbnail_url: optionalString(record, 'thumbnail_url', 'learning_home.course'),
    category: optionalString(record, 'category', 'learning_home.course'),
    sort_order: requireNumber(record, 'sort_order', 'learning_home.course'),
    progress: parseCourseProgress(
      requireValue(record, 'progress', 'learning_home.course'),
    ),
  };
}

function parseCourseProgress(value: unknown): CourseProgressSuccess {
  const record = requireSuccessRecord(value, 'get_course_progress');
  return {
    ok: true,
    course_id: requireString(record, 'course_id', 'get_course_progress'),
    total_lessons: requireNumber(record, 'total_lessons', 'get_course_progress'),
    completed_lessons: requireNumber(
      record,
      'completed_lessons',
      'get_course_progress',
    ),
    progress_rate: optionalNumberLike(
      record,
      'progress_rate',
      'get_course_progress',
    ),
    total_videos: requireNumber(record, 'total_videos', 'get_course_progress'),
    viewed_videos: requireNumber(record, 'viewed_videos', 'get_course_progress'),
    total_questions: requireNumber(
      record,
      'total_questions',
      'get_course_progress',
    ),
    answered_questions: requireNumber(
      record,
      'answered_questions',
      'get_course_progress',
    ),
    correct_answers: requireNumber(
      record,
      'correct_answers',
      'get_course_progress',
    ),
    accuracy_rate: optionalNumberLike(
      record,
      'accuracy_rate',
      'get_course_progress',
    ),
  };
}

function parseResumeTarget(value: unknown): ResumeTargetSuccess {
  const record = requireSuccessRecord(value, 'get_resume_target');
  const targetType = requireString(record, 'target_type', 'get_resume_target');

  if (targetType === 'completed') {
    return { ok: true, target_type: 'completed' };
  }

  if (targetType === 'video') {
    return {
      ok: true,
      target_type: 'video',
      target_id: requireString(record, 'target_id', 'get_resume_target'),
      lesson_id: requireString(record, 'lesson_id', 'get_resume_target'),
      course_id: requireString(record, 'course_id', 'get_resume_target'),
    };
  }

  if (targetType === 'questions') {
    return {
      ok: true,
      target_type: 'questions',
      target_id: null,
      lesson_id: requireString(record, 'lesson_id', 'get_resume_target'),
      course_id: requireString(record, 'course_id', 'get_resume_target'),
    };
  }

  throw invalidResponse('get_resume_target', 'Unexpected target_type');
}

function parseCourseCurriculum(value: unknown): CourseCurriculumSuccess {
  const record = requireSuccessRecord(value, 'get_course_curriculum');
  const course = requireRecord(
    requireValue(record, 'course', 'get_course_curriculum'),
    'get_course_curriculum.course',
  );

  return {
    ok: true,
    course: {
      course_id: requireString(course, 'course_id', 'get_course_curriculum'),
      title: requireString(course, 'title', 'get_course_curriculum'),
      description: optionalString(course, 'description', 'get_course_curriculum'),
      thumbnail_url: optionalString(
        course,
        'thumbnail_url',
        'get_course_curriculum',
      ),
      category: optionalString(course, 'category', 'get_course_curriculum'),
    },
    units: requireArray(record, 'units', 'get_course_curriculum').map(
      parseCurriculumUnit,
    ),
  };
}

function parseCurriculumUnit(value: unknown): CurriculumUnit {
  const record = requireRecord(value, 'curriculum.unit');
  return {
    unit_id: requireString(record, 'unit_id', 'curriculum.unit'),
    title: requireString(record, 'title', 'curriculum.unit'),
    description: optionalString(record, 'description', 'curriculum.unit'),
    sort_order: requireNumber(record, 'sort_order', 'curriculum.unit'),
    lessons: requireArray(record, 'lessons', 'curriculum.unit').map(
      parseCurriculumLesson,
    ),
  };
}

function parseCurriculumLesson(value: unknown): CurriculumLesson {
  const record = requireRecord(value, 'curriculum.lesson');
  return {
    lesson_id: requireString(record, 'lesson_id', 'curriculum.lesson'),
    title: requireString(record, 'title', 'curriculum.lesson'),
    description: optionalString(record, 'description', 'curriculum.lesson'),
    sort_order: requireNumber(record, 'sort_order', 'curriculum.lesson'),
    status: requireString(record, 'status', 'curriculum.lesson'),
    video_count: requireNumber(record, 'video_count', 'curriculum.lesson'),
    viewed_video_count: requireNumber(
      record,
      'viewed_video_count',
      'curriculum.lesson',
    ),
    videos: requireArray(record, 'videos', 'curriculum.lesson').map(
      parseCurriculumVideo,
    ),
    question_count: requireNumber(record, 'question_count', 'curriculum.lesson'),
    has_first_attempt: requireBoolean(
      record,
      'has_first_attempt',
      'curriculum.lesson',
    ),
  };
}

function parseCurriculumVideo(value: unknown): CurriculumVideo {
  const record = requireRecord(value, 'curriculum.video');
  return {
    video_id: requireString(record, 'video_id', 'curriculum.video'),
    title: requireString(record, 'title', 'curriculum.video'),
    summary: optionalString(record, 'summary', 'curriculum.video'),
    playback_url: requireString(record, 'playback_url', 'curriculum.video'),
    duration_seconds: requireNumber(
      record,
      'duration_seconds',
      'curriculum.video',
    ),
    sort_order: requireNumber(record, 'sort_order', 'curriculum.video'),
    is_required: requireBoolean(record, 'is_required', 'curriculum.video'),
    is_viewed: requireBoolean(record, 'is_viewed', 'curriculum.video'),
    position_seconds: requireNumberLike(
      record,
      'position_seconds',
      'curriculum.video',
    ),
    viewed_at: optionalString(record, 'viewed_at', 'curriculum.video'),
  };
}

function parseSaveVideoProgress(value: unknown): SaveVideoProgressSuccess {
  const record = requireSuccessRecord(value, 'save_video_progress');
  return {
    ok: true,
    video_id: requireString(record, 'video_id', 'save_video_progress'),
    is_viewed: requireBoolean(record, 'is_viewed', 'save_video_progress'),
    position_seconds: requireNumberLike(
      record,
      'position_seconds',
      'save_video_progress',
    ),
    play_count: requireNumber(record, 'play_count', 'save_video_progress'),
    viewed_at: optionalString(record, 'viewed_at', 'save_video_progress'),
    last_played_at: optionalString(
      record,
      'last_played_at',
      'save_video_progress',
    ),
  };
}

function parsePublicQuestionSet(value: unknown): PublicQuestionSetSuccess {
  const record = requireSuccessRecord(value, 'get_public_question_set');
  const canStart = requireBoolean(
    record,
    'can_start',
    'get_public_question_set',
  );

  if (!canStart) {
    return {
      ok: true,
      can_start: false,
      missing_video_id: optionalString(
        record,
        'missing_video_id',
        'get_public_question_set',
      ),
      questions: [],
    };
  }

  return {
    ok: true,
    can_start: true,
    missing_video_id: null,
    question_count: requireNumber(
      record,
      'question_count',
      'get_public_question_set',
    ),
    questions: requireArray(
      record,
      'questions',
      'get_public_question_set',
    ).map(parsePublicQuestion),
  };
}

function parsePublicQuestion(value: unknown): PublicQuestion {
  const record = requireRecord(value, 'public_question');

  return {
    question_id: requireString(record, 'question_id', 'public_question'),
    question_text: requireString(record, 'question_text', 'public_question'),
    sort_order: requireNumber(record, 'sort_order', 'public_question'),
    choices: requireArray(record, 'choices', 'public_question').map(
      parsePublicQuestionChoice,
    ),
  };
}

function parsePublicQuestionChoice(value: unknown): PublicQuestionChoice {
  const record = requireRecord(value, 'public_question.choice');

  return {
    choice_id: requireString(record, 'choice_id', 'public_question.choice'),
    choice_text: requireString(record, 'choice_text', 'public_question.choice'),
    sort_order: requireNumber(record, 'sort_order', 'public_question.choice'),
  };
}

function parseSubmitQuestionSet(value: unknown): SubmitQuestionSetSuccess {
  const result = parseAnswerAttemptResult(value);
  const record = requireRecord(value, 'submit_question_set');

  return {
    ...result,
    idempotent: requireBoolean(record, 'idempotent', 'submit_question_set'),
  };
}

function parseAnswerAttemptResult(value: unknown): AnswerAttemptResultSuccess {
  const record = requireSuccessRecord(value, 'get_answer_attempt_result');

  return {
    ok: true,
    attempt_id: requireString(record, 'attempt_id', 'get_answer_attempt_result'),
    lesson_id: requireString(record, 'lesson_id', 'get_answer_attempt_result'),
    attempt_no: requireNumber(record, 'attempt_no', 'get_answer_attempt_result'),
    is_first_attempt: requireBoolean(
      record,
      'is_first_attempt',
      'get_answer_attempt_result',
    ),
    total_questions: requireNumber(
      record,
      'total_questions',
      'get_answer_attempt_result',
    ),
    correct_count: requireNumber(
      record,
      'correct_count',
      'get_answer_attempt_result',
    ),
    submitted_at: requireString(
      record,
      'submitted_at',
      'get_answer_attempt_result',
    ),
    questions: requireArray(
      record,
      'questions',
      'get_answer_attempt_result',
    ).map(parseAnswerResultQuestion),
  };
}

function parseAnswerResultQuestion(value: unknown): AnswerResultQuestion {
  const record = requireRecord(value, 'answer_result.question');

  return {
    question_id: requireString(record, 'question_id', 'answer_result.question'),
    question_text: requireString(
      record,
      'question_text',
      'answer_result.question',
    ),
    sort_order: requireNumber(record, 'sort_order', 'answer_result.question'),
    selected_choice_id: requireString(
      record,
      'selected_choice_id',
      'answer_result.question',
    ),
    is_correct: requireBoolean(record, 'is_correct', 'answer_result.question'),
    correct_choice_id: requireString(
      record,
      'correct_choice_id',
      'answer_result.question',
    ),
    choices: requireArray(record, 'choices', 'answer_result.question').map(
      parseAnswerResultChoice,
    ),
  };
}

function parseAnswerResultChoice(value: unknown): AnswerResultChoice {
  const record = requireRecord(value, 'answer_result.choice');

  return {
    choice_id: requireString(record, 'choice_id', 'answer_result.choice'),
    choice_text: requireString(record, 'choice_text', 'answer_result.choice'),
    is_correct: requireBoolean(record, 'is_correct', 'answer_result.choice'),
    explanation: requireString(record, 'explanation', 'answer_result.choice'),
    sort_order: requireNumber(record, 'sort_order', 'answer_result.choice'),
  };
}

function requireSuccessRecord(value: unknown, context: string) {
  const record = requireRecord(value, context);
  if (requireBoolean(record, 'ok', context) !== true) {
    throw invalidResponse(context, 'Expected ok=true');
  }
  return record;
}

function requireRecord(value: unknown, context: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalidResponse(context, 'Expected object response');
  }

  return value as Record<string, unknown>;
}

function requireValue(
  record: Record<string, unknown>,
  key: string,
  context: string,
) {
  if (!(key in record)) {
    throw invalidResponse(context, `Missing ${key}`);
  }

  return record[key];
}

function requireString(
  record: Record<string, unknown>,
  key: string,
  context: string,
) {
  const value = requireValue(record, key, context);

  if (typeof value !== 'string') {
    throw invalidResponse(context, `Expected ${key} to be string`);
  }

  return value;
}

function optionalString(
  record: Record<string, unknown>,
  key: string,
  context: string,
) {
  const value = requireValue(record, key, context);

  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw invalidResponse(context, `Expected ${key} to be string or null`);
  }

  return value;
}

function requireBoolean(
  record: Record<string, unknown>,
  key: string,
  context: string,
) {
  const value = requireValue(record, key, context);

  if (typeof value !== 'boolean') {
    throw invalidResponse(context, `Expected ${key} to be boolean`);
  }

  return value;
}

function requireNumber(
  record: Record<string, unknown>,
  key: string,
  context: string,
) {
  const value = requireValue(record, key, context);

  if (typeof value !== 'number') {
    throw invalidResponse(context, `Expected ${key} to be number`);
  }

  return value;
}

function requireNumberLike(
  record: Record<string, unknown>,
  key: string,
  context: string,
) {
  const value = requireValue(record, key, context);

  if (typeof value === 'number' || typeof value === 'string') {
    return value;
  }

  throw invalidResponse(context, `Expected ${key} to be number or string`);
}

function optionalNumberLike(
  record: Record<string, unknown>,
  key: string,
  context: string,
) {
  const value = requireValue(record, key, context);

  if (value === null || typeof value === 'number' || typeof value === 'string') {
    return value;
  }

  throw invalidResponse(context, `Expected ${key} to be number, string, or null`);
}

function requireArray(
  record: Record<string, unknown>,
  key: string,
  context: string,
) {
  const value = requireValue(record, key, context);

  if (!Array.isArray(value)) {
    throw invalidResponse(context, `Expected ${key} to be array`);
  }

  return value;
}

function invalidResponse(context: string, detail: string): AppError {
  return createAppError({
    code: 'RESPONSE_INVALID',
    kind: 'rpc',
    message: 'サーバーから想定外の応答を受け取りました。',
    developerMessage: `${context}: ${detail}`,
  });
}
