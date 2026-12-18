import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { HeaderChevronButton } from '@/src/components/navigation/HeaderChevronButton';
import { ErrorState, LoadingState } from '@/src/components/learning/ScreenState';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { courseRoute, resultRoute, videoRoute } from '@/src/features/learning/routes';
import {
  deleteQuestionDraft,
  getQuestionDraft,
  QuestionDraft,
  saveQuestionDraft,
} from '@/src/features/questions/questionDraftStorage';
import {
  AppError,
  createAppErrorFromUnknown,
} from '@/src/features/supabase/appError';
import {
  getPublicQuestionSet,
  submitQuestionSet,
} from '@/src/features/supabase/learningRpc';
import { createClientRequestId } from '@/src/features/supabase/requestId';
import type {
  PublicQuestion,
  PublicQuestionSetSuccess,
  SubmitAnswerInput,
} from '@/src/features/supabase/rpcTypes';

type QuestionState =
  | { status: 'loading' }
  | { status: 'error'; error: AppError }
  | { status: 'blocked'; missingVideoId: string | null }
  | { status: 'ready'; questions: PublicQuestion[] };

const EMPTY_QUESTIONS: PublicQuestion[] = [];

export function QuestionScreen({
  courseId,
  lessonId,
}: {
  courseId: string;
  lessonId: string;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const isMountedRef = useRef(true);
  const questionsRef = useRef<PublicQuestion[]>(EMPTY_QUESTIONS);
  const currentIndexRef = useRef(0);
  const selectedAnswersRef = useRef<Record<string, string>>({});
  const [state, setState] = useState<QuestionState>({ status: 'loading' });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>(
    {},
  );
  const [hasDraft, setHasDraft] = useState(false);
  const [pendingClientRequestId, setPendingClientRequestId] = useState<
    string | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const applyQuestionSet = useCallback(
    (questionSet: PublicQuestionSetSuccess) => {
      if (!questionSet.can_start) {
        setState({
          status: 'blocked',
          missingVideoId: questionSet.missing_video_id,
        });
        return;
      }

      const restoredDraft = userId ? getQuestionDraft(userId, lessonId) : null;
      const restoredState = restoreDraftState(restoredDraft, questionSet.questions);
      questionsRef.current = questionSet.questions;
      currentIndexRef.current = restoredState.currentIndex;
      selectedAnswersRef.current = restoredState.selectedAnswers;

      setCurrentIndex(restoredState.currentIndex);
      setSelectedAnswers(restoredState.selectedAnswers);
      setHasDraft(restoredDraft !== null);
      setState({ status: 'ready', questions: questionSet.questions });
    },
    [lessonId, userId],
  );

  const loadQuestions = useCallback(async () => {
    setState({ status: 'loading' });
    setSubmitError(null);

    try {
      const questionSet = await getPublicQuestionSet(lessonId);
      if (!isMountedRef.current) {
        return;
      }

      applyQuestionSet(questionSet);
    } catch (caughtError) {
      if (!isMountedRef.current) {
        return;
      }
      setState({
        status: 'error',
        error: createAppErrorFromUnknown(caughtError, 'questions.load'),
      });
    }
  }, [applyQuestionSet, lessonId]);

  useEffect(() => {
    isMountedRef.current = true;
    loadQuestions();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadQuestions]);

  const questions = state.status === 'ready' ? state.questions : EMPTY_QUESTIONS;
  const currentQuestion = questions[currentIndex] ?? null;
  const answeredCount = useMemo(
    () =>
      questions.filter((question) => Boolean(selectedAnswers[question.question_id]))
        .length,
    [questions, selectedAnswers],
  );
  const isAllAnswered = questions.length > 0 && answeredCount === questions.length;

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    selectedAnswersRef.current = selectedAnswers;
  }, [selectedAnswers]);

  const saveDraftSnapshot = useCallback(
    (params?: { currentIndex?: number; selectedAnswers?: Record<string, string> }) => {
      if (!userId || questionsRef.current.length === 0) {
        return;
      }

      saveQuestionDraft({
        courseId,
        currentIndex: params?.currentIndex ?? currentIndexRef.current,
        lessonId,
        selectedAnswers: params?.selectedAnswers ?? selectedAnswersRef.current,
        userId,
      });
      setHasDraft(true);
    },
    [courseId, lessonId, userId],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        saveDraftSnapshot();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [saveDraftSnapshot]);

  const goToCurriculum = useCallback(() => {
    saveDraftSnapshot();
    router.replace(courseRoute(courseId) as never);
  }, [courseId, router, saveDraftSnapshot]);
  const stackHeader = (
    <Stack.Screen
      options={{
        title: '問題演習',
        headerTitleAlign: 'center',
        headerBackVisible: false,
        headerLeft: () => <HeaderChevronButton onPress={goToCurriculum} />,
      }}
    />
  );

  function selectChoice(questionId: string, choiceId: string) {
    setSelectedAnswers((current) => {
      const nextAnswers = {
        ...current,
        [questionId]: choiceId,
      };
      selectedAnswersRef.current = nextAnswers;
      saveDraftSnapshot({ selectedAnswers: nextAnswers });
      return nextAnswers;
    });
    setSubmitError(null);
  }

  function moveToQuestion(nextIndex: number) {
    const boundedIndex = Math.max(0, Math.min(questions.length - 1, nextIndex));
    currentIndexRef.current = boundedIndex;
    setCurrentIndex(boundedIndex);
    saveDraftSnapshot({ currentIndex: boundedIndex });
  }

  function restartAnswers() {
    if (userId) {
      deleteQuestionDraft(userId, lessonId);
    }

    currentIndexRef.current = 0;
    selectedAnswersRef.current = {};
    setCurrentIndex(0);
    setSelectedAnswers({});
    setPendingClientRequestId(null);
    setSubmitError(null);
    setHasDraft(false);
  }

  async function submitAnswers() {
    if (state.status !== 'ready' || isSubmitting) {
      return;
    }

    if (!isAllAnswered) {
      setSubmitError('未回答の問題があります。すべて選択してから送信してください。');
      return;
    }

    const answers = createSubmitAnswers(state.questions, selectedAnswers);
    const clientRequestId = pendingClientRequestId ?? createClientRequestId();

    setPendingClientRequestId(clientRequestId);
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const result = await submitQuestionSet({
        lessonId,
        clientRequestId,
        answers,
      });

      if (!isMountedRef.current) {
        return;
      }

      setPendingClientRequestId(null);
      if (userId) {
        deleteQuestionDraft(userId, lessonId);
      }
      setHasDraft(false);
      router.replace(
        resultRoute({
          attemptId: result.attempt_id,
          courseId,
          lessonId,
        }) as never,
      );
    } catch (caughtError) {
      if (!isMountedRef.current) {
        return;
      }

      const appError = createAppErrorFromUnknown(caughtError, 'questions.submit');
      if (appError.code === 'IDEMPOTENCY_KEY_REUSED') {
        setPendingClientRequestId(null);
      }
      setSubmitError(appError.message);
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  }

  if (state.status === 'loading') {
    return (
      <>
        {stackHeader}
        <View style={styles.centerScreen}>
          <LoadingState message="問題を読み込んでいます..." />
        </View>
      </>
    );
  }

  if (state.status === 'error') {
    return (
      <>
        {stackHeader}
        <View style={styles.centerScreen}>
          <ErrorState
            title="問題を表示できません"
            message={state.error.message}
            actionLabel="再読み込み"
            onAction={loadQuestions}
          />
        </View>
      </>
    );
  }

  if (state.status === 'blocked') {
    return (
      <>
        {stackHeader}
        <View style={styles.centerScreen}>
          <ErrorState
            title="まだ問題を開始できません"
            message="先に必須動画をすべて視聴してください。"
            actionLabel="動画へ戻る"
            onAction={() =>
              router.replace(
                videoRoute({
                  courseId,
                  lessonId,
                  videoId: state.missingVideoId,
                }) as never,
              )
            }
          />
        </View>
      </>
    );
  }

  if (!currentQuestion) {
    return (
      <>
        {stackHeader}
        <View style={styles.centerScreen}>
          <ErrorState
            title="問題がありません"
            message="このレッスンの問題を取得できませんでした。"
            actionLabel="カリキュラムへ戻る"
            onAction={() => router.replace(courseRoute(courseId) as never)}
          />
        </View>
      </>
    );
  }

  const selectedChoiceId = selectedAnswers[currentQuestion.question_id] ?? null;

  return (
    <View style={styles.screen}>
      {stackHeader}
      <View style={styles.header}>
        <View style={styles.headerTextWrap}>
          <Text style={styles.progressText}>
            {currentIndex + 1}/{questions.length}問
          </Text>
          <Text style={styles.eyebrow}>
            {hasDraft ? '保存済みの続きから再開しています' : '回答を選択してください'}
          </Text>
        </View>
      </View>

      <View style={styles.questionProgressTrack}>
        <View
          style={[
            styles.questionProgressBar,
            { width: `${((currentIndex + 1) / questions.length) * 100}%` },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.questionText}>{currentQuestion.question_text}</Text>

        <View style={styles.choiceList}>
          {currentQuestion.choices.map((choice, choiceIndex) => {
            const isSelected = selectedChoiceId === choice.choice_id;
            return (
              <Pressable
                key={choice.choice_id}
                onPress={() =>
                  selectChoice(currentQuestion.question_id, choice.choice_id)
                }
                style={[styles.choiceButton, isSelected && styles.choiceSelected]}
              >
                <Text
                  style={[
                    styles.choiceIndex,
                    isSelected && styles.choiceIndexSelected,
                  ]}
                >
                  {choiceIndex + 1}
                </Text>
                <Text
                  style={[
                    styles.choiceText,
                    isSelected && styles.choiceTextSelected,
                  ]}
                >
                  {choice.choice_text}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
        {answeredCount > 0 || hasDraft ? (
          <Pressable onPress={restartAnswers} style={styles.restartButton}>
            <Text style={styles.restartButtonText}>回答を最初からやり直す</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          disabled={currentIndex === 0 || isSubmitting}
          onPress={() => moveToQuestion(currentIndex - 1)}
          style={[
            styles.secondaryButton,
            (currentIndex === 0 || isSubmitting) && styles.disabledButton,
          ]}
        >
          <Text style={styles.secondaryButtonText}>前へ</Text>
        </Pressable>

        {currentIndex < questions.length - 1 ? (
          <Pressable
            disabled={isSubmitting}
            onPress={() => moveToQuestion(currentIndex + 1)}
            style={[styles.primaryButton, isSubmitting && styles.disabledButton]}
          >
            <Text style={styles.primaryButtonText}>次へ</Text>
          </Pressable>
        ) : (
          <Pressable
            disabled={!isAllAnswered || isSubmitting}
            onPress={submitAnswers}
            style={[
              styles.primaryButton,
              (!isAllAnswered || isSubmitting) && styles.disabledButton,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {isSubmitting ? '送信中...' : '回答送信'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function createSubmitAnswers(
  questions: PublicQuestion[],
  selectedAnswers: Record<string, string>,
): SubmitAnswerInput[] {
  return questions.map((question) => ({
    question_id: question.question_id,
    choice_id: selectedAnswers[question.question_id],
  }));
}

function restoreDraftState(
  draft: QuestionDraft | null,
  questions: PublicQuestion[],
) {
  if (!draft) {
    return {
      currentIndex: 0,
      selectedAnswers: {},
    };
  }

  const questionIds = new Set(questions.map((question) => question.question_id));
  const choiceIdsByQuestion = new Map(
    questions.map((question) => [
      question.question_id,
      new Set(question.choices.map((choice) => choice.choice_id)),
    ]),
  );
  let didDropInvalidItem = false;

  const selectedAnswers = Object.fromEntries(
    Object.entries(draft.selectedAnswers).filter(([questionId, choiceId]) => {
      const isValid =
        questionIds.has(questionId) &&
        (choiceIdsByQuestion.get(questionId)?.has(choiceId) ?? false);
      if (!isValid) {
        didDropInvalidItem = true;
      }
      return isValid;
    }),
  );

  const canRestoreIndex =
    Number.isInteger(draft.currentIndex) &&
    draft.currentIndex >= 0 &&
    draft.currentIndex < questions.length &&
    !didDropInvalidItem;

  return {
    currentIndex: canRestoreIndex ? draft.currentIndex : 0,
    selectedAnswers,
  };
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingTop: 58,
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: '#fff',
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '800',
  },
  progressText: {
    color: '#0f172a',
    fontSize: 20,
    fontWeight: '900',
  },
  questionProgressTrack: {
    height: 5,
    backgroundColor: '#e2e8f0',
  },
  questionProgressBar: {
    height: '100%',
    backgroundColor: '#2563eb',
  },
  content: {
    gap: 20,
    padding: 20,
    paddingBottom: 130,
  },
  questionText: {
    color: '#0f172a',
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 32,
  },
  choiceList: {
    gap: 12,
  },
  choiceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#dbe4f0',
    borderRadius: 8,
    padding: 16,
    backgroundColor: '#fff',
  },
  choiceSelected: {
    borderColor: '#1d4ed8',
    backgroundColor: '#eff6ff',
  },
  choiceIndex: {
    width: 28,
    height: 28,
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: '#e2e8f0',
    color: '#334155',
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 28,
    textAlign: 'center',
  },
  choiceIndexSelected: {
    backgroundColor: '#1d4ed8',
    color: '#fff',
  },
  choiceText: {
    flex: 1,
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
  },
  choiceTextSelected: {
    color: '#1e3a8a',
  },
  errorText: {
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fee2e2',
    color: '#991b1b',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  restartButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
  },
  restartButtonText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '900',
  },
  footer: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 34,
    backgroundColor: '#fff',
  },
  secondaryButton: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  secondaryButtonText: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '900',
  },
  primaryButton: {
    flex: 1,
    minHeight: 50,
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
  disabledButton: {
    opacity: 0.48,
  },
});
