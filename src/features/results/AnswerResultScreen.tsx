import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ErrorState, LoadingState } from '@/src/components/learning/ScreenState';
import { courseRoute, videoRoute } from '@/src/features/learning/routes';
import {
  AppError,
  createAppErrorFromUnknown,
} from '@/src/features/supabase/appError';
import {
  getAnswerAttemptResult,
  getCourseCurriculum,
} from '@/src/features/supabase/learningRpc';
import type {
  AnswerAttemptResultSuccess,
  CurriculumLesson,
} from '@/src/features/supabase/rpcTypes';

type ResultState =
  | { status: 'loading' }
  | { status: 'error'; error: AppError }
  | {
      status: 'ready';
      result: AnswerAttemptResultSuccess;
      nextLesson: CurriculumLesson | null;
    };

export function AnswerResultScreen({
  attemptId,
  courseId,
  lessonId,
}: {
  attemptId: string;
  courseId: string;
  lessonId: string;
}) {
  const router = useRouter();
  const isMountedRef = useRef(true);
  const [state, setState] = useState<ResultState>({ status: 'loading' });

  const loadResult = useCallback(async () => {
    setState({ status: 'loading' });

    try {
      const [result, curriculum] = await Promise.all([
        getAnswerAttemptResult(attemptId),
        getCourseCurriculum(courseId),
      ]);

      if (!isMountedRef.current) {
        return;
      }

      const lessons = curriculum.units.flatMap((unit) => unit.lessons);
      const currentLessonIndex = lessons.findIndex(
        (lesson) => lesson.lesson_id === lessonId,
      );
      const nextLesson =
        currentLessonIndex >= 0 ? lessons[currentLessonIndex + 1] ?? null : null;

      setState({ status: 'ready', result, nextLesson });
    } catch (caughtError) {
      if (!isMountedRef.current) {
        return;
      }
      setState({
        status: 'error',
        error: createAppErrorFromUnknown(caughtError, 'results.load'),
      });
    }
  }, [attemptId, courseId, lessonId]);

  useEffect(() => {
    isMountedRef.current = true;
    loadResult();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadResult]);

  const scoreLabel = useMemo(() => {
    if (state.status !== 'ready') {
      return '';
    }

    return `${state.result.correct_count}/${state.result.total_questions}問 正解`;
  }, [state]);

  if (state.status === 'loading') {
    return (
      <View style={styles.centerScreen}>
        <LoadingState message="結果を読み込んでいます..." />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.centerScreen}>
        <ErrorState
          title="結果を表示できません"
          message={state.error.message}
          actionLabel="再読み込み"
          onAction={loadResult}
        />
      </View>
    );
  }

  const { result, nextLesson } = state;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>回答結果</Text>
          <Text style={styles.score}>{scoreLabel}</Text>
          <Text style={styles.subText}>
            {result.is_first_attempt
              ? '初回回答が保存され、レッスン完了条件に反映されました。'
              : `第${result.attempt_no}回の回答として保存されました。`}
          </Text>
        </View>

        {result.questions.map((question, questionIndex) => (
          <View key={question.question_id} style={styles.questionCard}>
            <View style={styles.questionHeader}>
              <Text style={styles.questionNumber}>Q{questionIndex + 1}</Text>
              <Text
                style={[
                  styles.resultBadge,
                  question.is_correct ? styles.correctBadge : styles.incorrectBadge,
                ]}
              >
                {question.is_correct ? '正解' : '不正解'}
              </Text>
            </View>
            <Text style={styles.questionText}>{question.question_text}</Text>

            <View style={styles.choiceList}>
              {question.choices.map((choice) => {
                const isSelected =
                  choice.choice_id === question.selected_choice_id;
                const isCorrect = choice.choice_id === question.correct_choice_id;

                return (
                  <View
                    key={choice.choice_id}
                    style={[
                      styles.choiceResult,
                      isCorrect && styles.choiceCorrect,
                      isSelected && styles.choiceSelected,
                    ]}
                  >
                    <View style={styles.choiceLabelRow}>
                      <Text style={styles.choiceText}>{choice.choice_text}</Text>
                      <Text style={styles.choiceMeta}>
                        {isSelected ? '選択 ' : ''}
                        {isCorrect ? '正解' : ''}
                      </Text>
                    </View>
                    <Text style={styles.explanation}>{choice.explanation}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        ))}

        <Pressable
          onPress={() => {
            if (nextLesson) {
              router.replace(
                videoRoute({
                  courseId,
                  lessonId: nextLesson.lesson_id,
                  videoId: nextLesson.videos[0]?.video_id ?? null,
                }) as never,
              );
              return;
            }

            router.replace(courseRoute(courseId) as never);
          }}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>
            {nextLesson ? '次のレッスンへ進む' : 'カリキュラムへ戻る'}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  centerScreen: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#f8fafc',
  },
  content: {
    gap: 18,
    paddingTop: 58,
    paddingHorizontal: 20,
    paddingBottom: 42,
  },
  hero: {
    gap: 8,
    borderRadius: 8,
    padding: 18,
    backgroundColor: '#123f8c',
  },
  eyebrow: {
    color: '#bfdbfe',
    fontSize: 13,
    fontWeight: '900',
  },
  score: {
    color: '#fff',
    fontSize: 30,
    fontWeight: '900',
  },
  subText: {
    color: '#dbeafe',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#1d4ed8',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '900',
  },
  questionCard: {
    gap: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 16,
    backgroundColor: '#fff',
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  questionNumber: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '900',
  },
  resultBadge: {
    overflow: 'hidden',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: '900',
  },
  correctBadge: {
    backgroundColor: '#dcfce7',
    color: '#166534',
  },
  incorrectBadge: {
    backgroundColor: '#fee2e2',
    color: '#991b1b',
  },
  questionText: {
    color: '#0f172a',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 25,
  },
  choiceList: {
    gap: 10,
  },
  choiceResult: {
    gap: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#f8fafc',
  },
  choiceCorrect: {
    borderColor: '#22c55e',
    backgroundColor: '#f0fdf4',
  },
  choiceSelected: {
    borderColor: '#2563eb',
  },
  choiceLabelRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  choiceText: {
    flex: 1,
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 21,
  },
  choiceMeta: {
    color: '#1d4ed8',
    fontSize: 12,
    fontWeight: '900',
  },
  explanation: {
    color: '#334155',
    fontSize: 14,
    lineHeight: 21,
  },
});
