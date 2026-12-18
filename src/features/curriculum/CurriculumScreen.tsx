import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, LoadingState } from '@/src/components/learning/ScreenState';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { progressRoute, questionsRoute, videoRoute } from '@/src/features/learning/routes';
import {
  getLatestCourseQuestionDraft,
  QuestionDraft,
} from '@/src/features/questions/questionDraftStorage';
import { AppError, createAppErrorFromUnknown } from '@/src/features/supabase/appError';
import { getCourseCurriculum, getCourseProgress } from '@/src/features/supabase/learningRpc';
import type {
  CourseCurriculumSuccess,
  CourseProgressSuccess,
  CurriculumLesson,
  CurriculumUnit,
} from '@/src/features/supabase/rpcTypes';

export function CurriculumScreen({ courseId }: { courseId: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [curriculum, setCurriculum] = useState<CourseCurriculumSuccess | null>(null);
  const [progress, setProgress] = useState<CourseProgressSuccess | null>(null);
  const [expandedLessonId, setExpandedLessonId] = useState<string | null>(null);
  const [latestDraft, setLatestDraft] = useState<QuestionDraft | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadCurriculum = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [nextCurriculum, nextProgress] = await Promise.all([
        getCourseCurriculum(courseId),
        getCourseProgress(courseId),
      ]);
      setCurriculum(nextCurriculum);
      setProgress(nextProgress);
      setExpandedLessonId(null);

      if (userId) {
        setLatestDraft(
          getLatestCourseQuestionDraft({
            completedLessonIds: new Set(
              nextCurriculum.units
                .flatMap((unit) => unit.lessons)
                .filter((lesson) => lesson.has_first_attempt || lesson.status === 'completed')
                .map((lesson) => lesson.lesson_id),
            ),
            courseId,
            userId,
          }),
        );
      } else {
        setLatestDraft(null);
      }
    } catch (caughtError) {
      setError(createAppErrorFromUnknown(caughtError, 'curriculum.load'));
    } finally {
      setIsLoading(false);
    }
  }, [courseId, userId]);

  useFocusEffect(
    useCallback(() => {
      loadCurriculum();
    }, [loadCurriculum]),
  );

  const lessonCount = useMemo(
    () => curriculum?.units.reduce((sum, unit) => sum + unit.lessons.length, 0) ?? 0,
    [curriculum],
  );

  return (
    <View style={styles.screen}>
      <ScrollView
      contentContainerStyle={[
        styles.container,
        latestDraft ? { paddingBottom: insets.bottom + 112 } : null,
      ]}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadCurriculum} />}>
      {isLoading && !curriculum ? (
        <LoadingState message="カリキュラムを読み込んでいます..." />
      ) : null}

      {error ? (
        <ErrorState
          title="カリキュラムを取得できませんでした"
          message={error.message}
          actionLabel="再読み込み"
          onAction={loadCurriculum}
        />
      ) : null}

      {curriculum ? (
        <>
          <View style={styles.header}>
            <Text style={styles.title}>{curriculum.course.title}</Text>
            <Text style={styles.subtitle}>
              単元 {curriculum.units.length} / レッスン {lessonCount}
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>学習進捗</Text>
            <Text style={styles.summaryMain}>
              {progress
                ? `${progress.completed_lessons}/${progress.total_lessons} レッスン完了`
                : '進捗を取得中'}
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressBar,
                  { width: `${Math.min(Number(progress?.progress_rate ?? 0), 100)}%` },
                ]}
              />
            </View>
            <Pressable
              onPress={() => router.push(progressRoute(courseId) as never)}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
              <Text style={styles.secondaryButtonText}>進捗を詳しく見る</Text>
            </Pressable>
          </View>

          {curriculum.units.length === 0 ? (
            <EmptyState
              title="単元がありません"
              message="このコースの教材は準備中です。"
            />
          ) : (
            curriculum.units.map((unit) => (
              <UnitSection
                key={unit.unit_id}
                courseId={courseId}
                expandedLessonId={expandedLessonId}
                onToggleLesson={(lessonId) =>
                  setExpandedLessonId((current) => (current === lessonId ? null : lessonId))
                }
                unit={unit}
              />
            ))
          )}
        </>
      ) : null}
      </ScrollView>

      {latestDraft ? (
        <View style={[styles.draftBar, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable
            onPress={() =>
              router.push(
                questionsRoute({
                  courseId,
                  lessonId: latestDraft.lessonId,
                }) as never,
              )
            }
            style={({ pressed }) => [styles.draftButton, pressed && styles.pressed]}
          >
            <Text style={styles.draftButtonText}>問題演習の続きから始める</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function UnitSection({
  courseId,
  expandedLessonId,
  onToggleLesson,
  unit,
}: {
  courseId: string;
  expandedLessonId: string | null;
  onToggleLesson: (lessonId: string) => void;
  unit: CurriculumUnit;
}) {
  return (
    <View style={styles.unitSection}>
      <View style={styles.unitHeader}>
        <Text style={styles.unitTitle}>{unit.title}</Text>
        {unit.description ? <Text style={styles.unitDescription}>{unit.description}</Text> : null}
      </View>
      {unit.lessons.length === 0 ? (
        <Text style={styles.emptyText}>この単元のレッスンは準備中です。</Text>
      ) : (
        unit.lessons.map((lesson) => (
          <LessonAccordion
            key={lesson.lesson_id}
            courseId={courseId}
            isExpanded={expandedLessonId === lesson.lesson_id}
            lesson={lesson}
            onToggle={() => onToggleLesson(lesson.lesson_id)}
          />
        ))
      )}
    </View>
  );
}

function LessonAccordion({
  courseId,
  isExpanded,
  lesson,
  onToggle,
}: {
  courseId: string;
  isExpanded: boolean;
  lesson: CurriculumLesson;
  onToggle: () => void;
}) {
  const router = useRouter();
  const requiredVideos = lesson.videos.filter((video) => video.is_required);
  const viewedRequiredCount = requiredVideos.filter((video) => video.is_viewed).length;
  const canStartQuestions =
    requiredVideos.length > 0 && viewedRequiredCount === requiredVideos.length;
  const isCompleted = lesson.status === 'completed';

  return (
    <View style={styles.lessonCard}>
      <Pressable onPress={onToggle} style={styles.lessonHeader}>
        <View style={styles.lessonHeaderText}>
          <Text style={styles.lessonTitle}>{lesson.title}</Text>
          <Text style={styles.lessonMeta}>
            動画 {lesson.viewed_video_count}/{lesson.video_count}・問題{' '}
            {lesson.has_first_attempt ? lesson.question_count : 0}/{lesson.question_count}
          </Text>
        </View>
        <Text style={[styles.statusBadge, isCompleted && styles.completedBadge]}>
          {isCompleted ? '完了' : lesson.status === 'in_progress' ? '学習中' : '未着手'}
        </Text>
      </Pressable>

      {isExpanded ? (
        <View style={styles.lessonDetails}>
          {lesson.videos.length === 0 ? (
            <Text style={styles.emptyText}>動画は準備中です。</Text>
          ) : (
            lesson.videos.map((video, index) => (
              <Pressable
                key={video.video_id}
                onPress={() =>
                  router.push(
                    videoRoute({
                      courseId,
                      lessonId: lesson.lesson_id,
                      videoId: video.video_id,
                    }) as never,
                  )
                }
                style={({ pressed }) => [styles.detailRow, pressed && styles.pressed]}>
                <View style={styles.detailIcon}>
                  <Text style={styles.detailIconText}>{index + 1}</Text>
                </View>
                <View style={styles.detailBody}>
                  <Text style={styles.detailTitle}>動画 {video.title}</Text>
                  <Text style={styles.detailMeta}>{video.duration_seconds}秒</Text>
                </View>
                <Text style={video.is_viewed ? styles.doneText : styles.pendingText}>
                  {video.is_viewed ? '視聴済み' : '未視聴'}
                </Text>
              </Pressable>
            ))
          )}

          <Pressable
            disabled={!canStartQuestions}
            onPress={() =>
              router.push(
                questionsRoute({
                  courseId,
                  lessonId: lesson.lesson_id,
                }) as never,
              )
            }
            style={({ pressed }) => [
              styles.questionRow,
              !canStartQuestions && styles.disabledRow,
              pressed && canStartQuestions && styles.pressed,
            ]}>
            <View style={styles.detailIcon}>
              <Text style={styles.detailIconText}>問</Text>
            </View>
            <View style={styles.detailBody}>
              <Text style={styles.detailTitle}>問題演習</Text>
              <Text style={styles.detailMeta}>
                {canStartQuestions
                  ? `${lesson.question_count}問に回答できます`
                  : `必須動画を先に視聴してください（${viewedRequiredCount}/${requiredVideos.length}）`}
              </Text>
            </View>
            <Text style={lesson.has_first_attempt ? styles.doneText : styles.pendingText}>
              {lesson.has_first_attempt ? '回答済み' : '未回答'}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  container: {
    flexGrow: 1,
    gap: 16,
    paddingHorizontal: 18,
    paddingTop: 56,
    paddingBottom: 28,
    backgroundColor: '#f8fafc',
  },
  header: {
    gap: 8,
  },
  title: {
    color: '#0f172a',
    fontSize: 26,
    fontWeight: '900',
  },
  subtitle: {
    color: '#64748b',
    fontSize: 14,
  },
  summaryCard: {
    gap: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
    borderRadius: 12,
    padding: 16,
    backgroundColor: '#eff6ff',
  },
  summaryTitle: {
    color: '#1e40af',
    fontSize: 14,
    fontWeight: '900',
  },
  summaryMain: {
    color: '#0f172a',
    fontSize: 19,
    fontWeight: '900',
  },
  progressTrack: {
    height: 8,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: '#dbeafe',
  },
  progressBar: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#38a7e0',
  },
  secondaryButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#93c5fd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#fff',
  },
  secondaryButtonText: {
    color: '#1d4ed8',
    fontSize: 13,
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.72,
  },
  unitSection: {
    gap: 10,
  },
  unitHeader: {
    gap: 4,
    paddingTop: 6,
  },
  unitTitle: {
    color: '#0f172a',
    fontSize: 18,
    fontWeight: '900',
  },
  unitDescription: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 18,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
  },
  lessonCard: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  lessonHeader: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  lessonHeaderText: {
    flex: 1,
    gap: 4,
  },
  lessonTitle: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '900',
  },
  lessonMeta: {
    color: '#64748b',
    fontSize: 12,
  },
  statusBadge: {
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#e2e8f0',
    color: '#334155',
    fontSize: 12,
    fontWeight: '900',
  },
  completedBadge: {
    backgroundColor: '#dcfce7',
    color: '#166534',
  },
  lessonDetails: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  detailRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  questionRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  disabledRow: {
    opacity: 0.58,
  },
  detailIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#e2e8f0',
  },
  detailIconText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '900',
  },
  detailBody: {
    flex: 1,
    gap: 3,
  },
  detailTitle: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '800',
  },
  detailMeta: {
    color: '#64748b',
    fontSize: 12,
    lineHeight: 17,
  },
  doneText: {
    color: '#16a34a',
    fontSize: 12,
    fontWeight: '900',
  },
  pendingText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '900',
  },
  draftBar: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    backgroundColor: '#ffffff',
  },
  draftButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#1d4ed8',
  },
  draftButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '900',
  },
});
