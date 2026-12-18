export type AppErrorKind =
  | 'auth'
  | 'network'
  | 'permission'
  | 'rpc'
  | 'validation'
  | 'unknown';

export type AppErrorCode =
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
  | 'ANSWER_INVALID'
  | 'SUPABASE_CLIENT_ERROR'
  | 'RESPONSE_INVALID'
  | 'REQUEST_ID_UNAVAILABLE'
  | 'EMAIL_PASSWORD_REQUIRED'
  | 'SIGN_IN_FAILED'
  | 'SIGN_UP_FAILED'
  | 'SIGN_OUT_FAILED'
  | 'UNKNOWN_ERROR';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly kind: AppErrorKind;
  readonly developerMessage: string;

  constructor(params: {
    code: AppErrorCode;
    kind: AppErrorKind;
    message: string;
    developerMessage: string;
  }) {
    super(params.message);
    this.name = 'AppError';
    this.code = params.code;
    this.kind = params.kind;
    this.developerMessage = params.developerMessage;
  }
}

const rpcMessages: Partial<Record<AppErrorCode, string>> = {
  AUTH_REQUIRED: 'ログインが必要です。もう一度ログインしてください。',
  SESSION_NOT_FOUND: '対象の回答結果が見つかりません。',
  LESSON_NOT_FOUND: '対象のレッスンが見つかりません。',
  VIDEO_NOT_FOUND: '対象の動画が見つかりません。',
  QUESTION_DATA_INVALID:
    '教材データに問題があるため、現在この問題を開始できません。',
  VIDEO_NOT_COMPLETED: '先に必須動画をすべて視聴してください。',
  COURSE_NOT_FOUND: '対象のコースが見つかりません。',
  CLIENT_REQUEST_ID_REQUIRED:
    '回答送信の準備に失敗しました。もう一度お試しください。',
  IDEMPOTENCY_KEY_REUSED:
    'この回答送信IDは別のレッスンで使用済みです。問題画面を開き直してください。',
  ANSWER_COUNT_MISMATCH: 'すべての問題に回答してください。',
  DUPLICATE_QUESTION:
    '同じ問題への回答が重複しています。問題画面を開き直してください。',
  ANSWER_INVALID: '回答内容を確認できませんでした。問題画面を開き直してください。',
};

export function createAppError(params: {
  code: AppErrorCode;
  kind: AppErrorKind;
  message?: string;
  developerMessage: string;
}) {
  return new AppError({
    code: params.code,
    kind: params.kind,
    message:
      params.message ??
      rpcMessages[params.code] ??
      '処理に失敗しました。時間をおいてもう一度お試しください。',
    developerMessage: params.developerMessage,
  });
}

export function createAppErrorFromRpcFailure(
  errorCode: string,
  rpcName: string,
) {
  const knownCode = isKnownAppErrorCode(errorCode)
    ? errorCode
    : 'UNKNOWN_ERROR';

  return createAppError({
    code: knownCode,
    kind: classifyRpcErrorCode(knownCode),
    developerMessage: `${rpcName} returned ok=false (${errorCode})`,
  });
}

export function createAppErrorFromSupabaseError(
  error: { message?: string; code?: string; status?: number },
  context: string,
) {
  const status = error.status;
  const kind: AppErrorKind =
    status === 401
      ? 'auth'
      : status === 403
        ? 'permission'
        : status && status >= 500
          ? 'network'
          : 'rpc';

  return createAppError({
    code: 'SUPABASE_CLIENT_ERROR',
    kind,
    message:
      kind === 'auth'
        ? 'ログイン状態を確認できませんでした。もう一度ログインしてください。'
        : '通信に失敗しました。接続状況を確認してもう一度お試しください。',
    developerMessage: `${context}: ${error.message ?? 'Supabase request failed'}${
      error.code ? ` (${error.code})` : ''
    }`,
  });
}

export function createAppErrorFromUnknown(error: unknown, context: string) {
  if (error instanceof AppError) {
    return error;
  }

  const message = error instanceof Error ? error.message : 'Unknown error';

  return createAppError({
    code: 'UNKNOWN_ERROR',
    kind: 'unknown',
    developerMessage: `${context}: ${message}`,
  });
}

export function isKnownAppErrorCode(code: string): code is AppErrorCode {
  return [
    'AUTH_REQUIRED',
    'SESSION_NOT_FOUND',
    'LESSON_NOT_FOUND',
    'VIDEO_NOT_FOUND',
    'QUESTION_DATA_INVALID',
    'VIDEO_NOT_COMPLETED',
    'COURSE_NOT_FOUND',
    'CLIENT_REQUEST_ID_REQUIRED',
    'IDEMPOTENCY_KEY_REUSED',
    'ANSWER_COUNT_MISMATCH',
    'DUPLICATE_QUESTION',
    'ANSWER_INVALID',
    'SUPABASE_CLIENT_ERROR',
    'RESPONSE_INVALID',
    'REQUEST_ID_UNAVAILABLE',
    'EMAIL_PASSWORD_REQUIRED',
    'SIGN_IN_FAILED',
    'SIGN_UP_FAILED',
    'SIGN_OUT_FAILED',
    'UNKNOWN_ERROR',
  ].includes(code);
}

function classifyRpcErrorCode(code: AppErrorCode): AppErrorKind {
  if (code === 'AUTH_REQUIRED') {
    return 'auth';
  }

  if (code === 'IDEMPOTENCY_KEY_REUSED') {
    return 'validation';
  }

  if (
    [
      'ANSWER_COUNT_MISMATCH',
      'DUPLICATE_QUESTION',
      'ANSWER_INVALID',
      'CLIENT_REQUEST_ID_REQUIRED',
    ].includes(code)
  ) {
    return 'validation';
  }

  return 'rpc';
}
