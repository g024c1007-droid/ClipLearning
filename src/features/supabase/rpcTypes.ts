export type JsonNumber = number | string;

export type RpcErrorCode =
  | 'AUTH_REQUIRED'
  | 'SESSION_NOT_FOUND'
  | 'LESSON_NOT_FOUND'
  | 'VIDEO_NOT_FOUND'
  | 'QUESTION_DATA_INVALID'
  | 'VIDEO_NOT_COMPLETED'
  | 'COURSE_NOT_FOUND'
  | 'CLIENT_REQUEST_ID_REQUIRED'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'ANSWER_COUNT_MISMATCH'
  | 'DUPLICATE_QUESTION'
  | 'ANSWER_INVALID';

export type RpcFailure = {
  ok: false;
  error_code: RpcErrorCode | string;
  idempotent?: boolean;
};

export type CourseProgressSuccess = {
  ok: true;
  course_id: string;
  total_lessons: number;
  completed_lessons: number;
  progress_rate: JsonNumber | null;
  total_videos: number;
  viewed_videos: number;
  total_questions: number;
  answered_questions: number;
  correct_answers: number;
  accuracy_rate: JsonNumber | null;
};

export type CourseProgressResponse = CourseProgressSuccess | RpcFailure;

export type ResumeTargetSuccess =
  | {
      ok: true;
      target_type: 'video';
      target_id: string;
      lesson_id: string;
      course_id: string;
    }
  | {
      ok: true;
      target_type: 'questions';
      target_id: null;
      lesson_id: string;
      course_id: string;
    }
  | {
      ok: true;
      target_type: 'completed';
    };

export type ResumeTargetResponse = ResumeTargetSuccess | RpcFailure;

export type LearningHomeCourse = {
  course_id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  category: string | null;
  sort_order: number;
  progress: CourseProgressResponse;
};

export type LearningHomeSuccess = {
  ok: true;
  courses: LearningHomeCourse[];
  resume_target: ResumeTargetResponse;
};

export type LearningHomeResponse = LearningHomeSuccess | RpcFailure;

export type CurriculumVideo = {
  video_id: string;
  title: string;
  summary: string | null;
  playback_url: string;
  duration_seconds: number;
  sort_order: number;
  is_required: boolean;
  is_viewed: boolean;
  position_seconds: JsonNumber;
  viewed_at: string | null;
};

export type CurriculumLesson = {
  lesson_id: string;
  title: string;
  description: string | null;
  sort_order: number;
  status: 'not_started' | 'in_progress' | 'completed' | string;
  video_count: number;
  viewed_video_count: number;
  videos: CurriculumVideo[];
  question_count: number;
  has_first_attempt: boolean;
};

export type CurriculumUnit = {
  unit_id: string;
  title: string;
  description: string | null;
  sort_order: number;
  lessons: CurriculumLesson[];
};

export type CourseCurriculumSuccess = {
  ok: true;
  course: {
    course_id: string;
    title: string;
    description: string | null;
    thumbnail_url: string | null;
    category: string | null;
  };
  units: CurriculumUnit[];
};

export type CourseCurriculumResponse = CourseCurriculumSuccess | RpcFailure;

export type SaveVideoProgressSuccess = {
  ok: true;
  video_id: string;
  is_viewed: boolean;
  position_seconds: JsonNumber;
  play_count: number;
  viewed_at: string | null;
  last_played_at: string | null;
};

export type SaveVideoProgressResponse = SaveVideoProgressSuccess | RpcFailure;

export type PublicQuestionChoice = {
  choice_id: string;
  choice_text: string;
  sort_order: number;
};

export type PublicQuestion = {
  question_id: string;
  question_text: string;
  sort_order: number;
  choices: PublicQuestionChoice[];
};

export type PublicQuestionSetSuccess =
  | {
      ok: true;
      can_start: false;
      missing_video_id: string | null;
      questions: [];
    }
  | {
      ok: true;
      can_start: true;
      missing_video_id: null;
      question_count: number;
      questions: PublicQuestion[];
    };

export type PublicQuestionSetResponse = PublicQuestionSetSuccess | RpcFailure;

export type AnswerResultChoice = {
  choice_id: string;
  choice_text: string;
  is_correct: boolean;
  explanation: string;
  sort_order: number;
};

export type AnswerResultQuestion = {
  question_id: string;
  question_text: string;
  sort_order: number;
  selected_choice_id: string;
  is_correct: boolean;
  correct_choice_id: string;
  choices: AnswerResultChoice[];
};

export type AnswerAttemptResultSuccess = {
  ok: true;
  attempt_id: string;
  lesson_id: string;
  attempt_no: number;
  is_first_attempt: boolean;
  total_questions: number;
  correct_count: number;
  submitted_at: string;
  questions: AnswerResultQuestion[];
};

export type AnswerAttemptResultResponse = AnswerAttemptResultSuccess | RpcFailure;

export type SubmitQuestionSetSuccess = AnswerAttemptResultSuccess & {
  idempotent: boolean;
};

export type SubmitQuestionSetResponse = SubmitQuestionSetSuccess | RpcFailure;

export type SubmitAnswerInput = {
  question_id: string;
  choice_id: string;
};
