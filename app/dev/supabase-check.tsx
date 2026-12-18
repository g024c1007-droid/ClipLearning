import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useAuth } from '@/src/features/auth/AuthProvider';
import { AppError, createAppErrorFromUnknown } from '@/src/features/supabase/appError';
import {
  getAnswerAttemptResult,
  getCourseCurriculum,
  getLearningHome,
  getPublicQuestionSet,
  saveVideoProgress,
  submitQuestionSet,
} from '@/src/features/supabase/learningRpc';
import { createClientRequestId } from '@/src/features/supabase/requestId';
import type {
  AnswerAttemptResultSuccess,
  CourseCurriculumSuccess,
  LearningHomeSuccess,
  PublicQuestionSetSuccess,
  SubmitQuestionSetSuccess,
} from '@/src/features/supabase/rpcTypes';

type StepStatus = {
  label: string;
  detail: string;
};

export default function SupabaseCheckScreen() {
  const { status } = useAuth();
  const [home, setHome] = useState<LearningHomeSuccess | null>(null);
  const [curriculum, setCurriculum] = useState<CourseCurriculumSuccess | null>(
    null,
  );
  const [questionSet, setQuestionSet] =
    useState<PublicQuestionSetSuccess | null>(null);
  const [submitResult, setSubmitResult] =
    useState<SubmitQuestionSetSuccess | null>(null);
  const [attemptResult, setAttemptResult] =
    useState<AnswerAttemptResultSuccess | null>(null);
  const [pendingClientRequestId, setPendingClientRequestId] = useState<
    string | null
  >(null);
  const [lastAttemptId, setLastAttemptId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [steps, setSteps] = useState<StepStatus[]>([]);

  if (!__DEV__) {
    return (
      <View style={styles.unavailable}>
        <Text style={styles.title}>開発専用画面</Text>
        <Text style={styles.bodyText}>
          このSupabase結合確認画面は開発環境でのみ利用できます。
        </Text>
      </View>
    );
  }

  const firstCourse = home?.courses[0] ?? null;
  const firstLesson =
    curriculum?.units.flatMap((unit) => unit.lessons)[0] ?? null;
  const firstLessonVideos = firstLesson?.videos ?? [];

  async function runStep(label: string, action: () => Promise<string>) {
    setIsBusy(true);
    setError(null);

    try {
      const detail = await action();
      setSteps((current) => [{ label, detail }, ...current].slice(0, 8));
    } catch (caughtError) {
      const appError = createAppErrorFromUnknown(caughtError, label);
      setError(appError);

      if (appError.code === 'IDEMPOTENCY_KEY_REUSED') {
        setPendingClientRequestId(null);
      }
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>DEV</Text>
        <Text style={styles.title}>Supabase結合確認</Text>
        <Text style={styles.bodyText}>
          画面表示用の要約だけを保持し、セッション・回答内容・正解・解説本文はログ出力しません。
        </Text>
      </View>

      <View style={styles.statusPanel}>
        <Text style={styles.sectionTitle}>認証状態</Text>
        <Text style={styles.bodyText}>
          {status === 'authenticated'
            ? 'ログイン済み'
            : '未ログインまたは確認中'}
        </Text>
      </View>

      {error ? (
        <View style={styles.errorPanel}>
          <Text style={styles.errorTitle}>エラー</Text>
          <Text style={styles.errorText}>{error.message}</Text>
          <Text style={styles.developerText}>{error.developerMessage}</Text>
        </View>
      ) : null}

      <View style={styles.buttonGrid}>
        <CheckButton
          disabled={status !== 'authenticated' || isBusy}
          label="1. Home取得"
          onPress={() =>
            runStep('get_learning_home', async () => {
              const nextHome = await getLearningHome();
              setHome(nextHome);
              setCurriculum(null);
              setQuestionSet(null);
              setSubmitResult(null);
              setAttemptResult(null);
              setLastAttemptId(null);
              setPendingClientRequestId(null);
              return `コース ${nextHome.courses.length}件`;
            })
          }
        />
        <CheckButton
          disabled={!firstCourse || isBusy}
          label="2. Curriculum取得"
          onPress={() =>
            runStep('get_course_curriculum', async () => {
              if (!firstCourse) {
                throw new Error('course is not loaded');
              }

              const nextCurriculum = await getCourseCurriculum(
                firstCourse.course_id,
              );
              setCurriculum(nextCurriculum);
              setQuestionSet(null);
              setSubmitResult(null);
              setAttemptResult(null);
              setLastAttemptId(null);
              setPendingClientRequestId(null);

              const lessonCount = nextCurriculum.units.reduce(
                (sum, unit) => sum + unit.lessons.length,
                0,
              );
              const videoCount = nextCurriculum.units.reduce(
                (sum, unit) =>
                  sum +
                  unit.lessons.reduce(
                    (lessonSum, lesson) => lessonSum + lesson.videos.length,
                    0,
                  ),
                0,
              );
              const playbackUrlCount = nextCurriculum.units.reduce(
                (sum, unit) =>
                  sum +
                  unit.lessons.reduce(
                    (lessonSum, lesson) =>
                      lessonSum +
                      lesson.videos.filter((video) => video.playback_url)
                        .length,
                    0,
                  ),
                0,
              );

              return `レッスン ${lessonCount}件 / 動画 ${videoCount}件 / playback_url ${playbackUrlCount}件`;
            })
          }
        />
        <CheckButton
          disabled={!firstLesson || firstLessonVideos.length === 0 || isBusy}
          label="3. 動画進捗保存"
          onPress={() =>
            runStep('save_video_progress', async () => {
              await Promise.all(
                firstLessonVideos.map((video) =>
                  saveVideoProgress({
                    videoId: video.video_id,
                    positionSeconds: video.duration_seconds,
                    eventTime: new Date().toISOString(),
                    markViewed: true,
                    playStarted: true,
                  }),
                ),
              );

              return `動画 ${firstLessonVideos.length}件をRPC経由で視聴済みに更新`;
            })
          }
        />
        <CheckButton
          disabled={!firstLesson || isBusy}
          label="4. 問題取得"
          onPress={() =>
            runStep('get_public_question_set', async () => {
              if (!firstLesson) {
                throw new Error('lesson is not loaded');
              }

              const nextQuestionSet = await getPublicQuestionSet(
                firstLesson.lesson_id,
              );
              setQuestionSet(nextQuestionSet);
              setSubmitResult(null);
              setAttemptResult(null);
              setLastAttemptId(null);
              setPendingClientRequestId(null);

              if (!nextQuestionSet.can_start) {
                return `開始不可 / 未視聴動画 ${nextQuestionSet.missing_video_id ?? '不明'}`;
              }

              return `問題 ${nextQuestionSet.questions.length}件 / 正解・解説は未取得`;
            })
          }
        />
        <CheckButton
          disabled={!questionSet?.can_start || !firstLesson || isBusy}
          label="5. 回答送信"
          onPress={() =>
            runStep('submit_question_set', async () => {
              if (!firstLesson || !questionSet?.can_start) {
                throw new Error('question set is not ready');
              }

              const requestId =
                pendingClientRequestId ?? createClientRequestId();
              setPendingClientRequestId(requestId);

              const result = await submitQuestionSet({
                lessonId: firstLesson.lesson_id,
                clientRequestId: requestId,
                answers: questionSet.questions.map((question) => ({
                  question_id: question.question_id,
                  choice_id: question.choices[0].choice_id,
                })),
              });

              setSubmitResult(result);
              setLastAttemptId(result.attempt_id);
              setPendingClientRequestId(null);

              return `送信完了 / attempt_no ${result.attempt_no} / idempotent=${String(
                result.idempotent,
              )}`;
            })
          }
        />
        <CheckButton
          disabled={!lastAttemptId || isBusy}
          label="6. 結果取得"
          onPress={() =>
            runStep('get_answer_attempt_result', async () => {
              if (!lastAttemptId) {
                throw new Error('attempt is not submitted');
              }

              const result = await getAnswerAttemptResult(lastAttemptId);
              setAttemptResult(result);

              const explanationCount = result.questions.reduce(
                (sum, question) =>
                  sum +
                  question.choices.filter((choice) => choice.explanation)
                    .length,
                0,
              );

              return `正答 ${result.correct_count}/${result.total_questions} / 解説 ${explanationCount}件`;
            })
          }
        />
      </View>

      {isBusy ? (
        <View style={styles.busyRow}>
          <ActivityIndicator />
          <Text style={styles.bodyText}>確認中...</Text>
        </View>
      ) : null}

      <View style={styles.summaryPanel}>
        <Text style={styles.sectionTitle}>現在の確認状態</Text>
        <Text style={styles.bodyText}>コース: {home?.courses.length ?? 0}件</Text>
        <Text style={styles.bodyText}>
          動画: {firstLessonVideos.length}件 / playback_url:{' '}
          {firstLessonVideos.filter((video) => video.playback_url).length}件
        </Text>
        <Text style={styles.bodyText}>
          問題: {questionSet?.can_start ? questionSet.questions.length : 0}件
        </Text>
        <Text style={styles.bodyText}>
          回答結果:{' '}
          {submitResult
            ? `${submitResult.correct_count}/${submitResult.total_questions}`
            : '未送信'}
        </Text>
        <Text style={styles.bodyText}>
          解説取得:{' '}
          {attemptResult
            ? `${attemptResult.questions.reduce(
                (sum, question) => sum + question.choices.length,
                0,
              )}選択肢分`
            : '未確認'}
        </Text>
      </View>

      <View style={styles.historyPanel}>
        <Text style={styles.sectionTitle}>実行履歴</Text>
        {steps.length === 0 ? (
          <Text style={styles.bodyText}>まだ確認を実行していません。</Text>
        ) : (
          steps.map((step) => (
            <View key={`${step.label}-${step.detail}`} style={styles.stepRow}>
              <Text style={styles.stepLabel}>{step.label}</Text>
              <Text style={styles.bodyText}>{step.detail}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function CheckButton({
  disabled,
  label,
  onPress,
}: {
  disabled: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.checkButton,
        disabled && styles.disabledButton,
        pressed && !disabled && styles.pressed,
      ]}>
      <Text style={styles.checkButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 32,
    backgroundColor: '#f8fafc',
  },
  unavailable: {
    flex: 1,
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
    backgroundColor: '#f8fafc',
  },
  header: {
    gap: 8,
  },
  eyebrow: {
    color: '#2563eb',
    fontSize: 13,
    fontWeight: '800',
  },
  title: {
    color: '#0f172a',
    fontSize: 28,
    fontWeight: '800',
  },
  bodyText: {
    color: '#475569',
    fontSize: 14,
    lineHeight: 20,
  },
  statusPanel: {
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dbeafe',
    padding: 14,
    backgroundColor: '#eff6ff',
  },
  sectionTitle: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
  },
  errorPanel: {
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 14,
    backgroundColor: '#fef2f2',
  },
  errorTitle: {
    color: '#991b1b',
    fontSize: 15,
    fontWeight: '800',
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 14,
    lineHeight: 20,
  },
  developerText: {
    color: '#7f1d1d',
    fontSize: 12,
    lineHeight: 18,
  },
  buttonGrid: {
    gap: 10,
  },
  checkButton: {
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: 14,
    backgroundColor: '#2563eb',
  },
  checkButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  disabledButton: {
    backgroundColor: '#94a3b8',
  },
  pressed: {
    opacity: 0.72,
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryPanel: {
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    backgroundColor: '#fff',
  },
  historyPanel: {
    gap: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    backgroundColor: '#fff',
  },
  stepRow: {
    gap: 3,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 10,
  },
  stepLabel: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '800',
  },
});
