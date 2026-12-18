import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  getCourseCurriculum,
  getCourseProgress,
} from '@/src/features/supabase/learningRpc';
import type {
  CourseCurriculumSuccess,
  CourseProgressSuccess,
} from '@/src/features/supabase/rpcTypes';

type ProgressState =
  | { status: 'loading' }
  | { status: 'error'; error: AppError }
  | {
      status: 'ready';
      curriculum: CourseCurriculumSuccess;
      progress: CourseProgressSuccess;
    };

export function CourseProgressScreen({ courseId }: { courseId: string }) {
  const router = useRouter();
  const isMountedRef = useRef(true);
  const [state, setState] = useState<ProgressState>({ status: 'loading' });

  const loadProgress = useCallback(async () => {
    setState({ status: 'loading' });

    try {
      const [curriculum, progress] = await Promise.all([
        getCourseCurriculum(courseId),
        getCourseProgress(courseId),
      ]);

      if (!isMountedRef.current) {
        return;
      }

      setState({ status: 'ready', curriculum, progress });
    } catch (caughtError) {
      if (!isMountedRef.current) {
        return;
      }

      setState({
        status: 'error',
        error: createAppErrorFromUnknown(caughtError, 'progress.load'),
      });
    }
  }, [courseId]);

  useEffect(() => {
    isMountedRef.current = true;
    loadProgress();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadProgress]);

  if (state.status === 'loading') {
    return (
      <View style={styles.centerScreen}>
        <LoadingState message="進捗を読み込んでいます..." />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.centerScreen}>
        <ErrorState
          title="進捗を表示できません"
          message={state.error.message}
          actionLabel="再読み込み"
          onAction={loadProgress}
        />
      </View>
    );
  }

  const { curriculum, progress } = state;

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={() => router.replace(courseRoute(courseId) as never)}>
          <Text style={styles.backText}>← カリキュラム</Text>
        </Pressable>
        <Text style={styles.title}>学習進捗</Text>
        <Text style={styles.courseTitle}>{curriculum.course.title}</Text>
      </View>

      <View style={styles.summary}>
        <Text style={styles.summaryLabel}>完了レッスン</Text>
        <Text style={styles.summaryValue}>
          {progress.completed_lessons}/{progress.total_lessons}
        </Text>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressBar,
              { width: `${Math.min(100, Number(progress.progress_rate ?? 0))}%` },
            ]}
          />
        </View>
        <Text style={styles.summaryMeta}>
          動画 {progress.viewed_videos}/{progress.total_videos}・問題{' '}
          {progress.answered_questions}/{progress.total_questions}
        </Text>
      </View>

      {curriculum.units.map((unit) => (
        <View key={unit.unit_id} style={styles.unitBlock}>
          <Text style={styles.unitTitle}>{unit.title}</Text>
          {unit.lessons.map((lesson) => (
            <View key={lesson.lesson_id} style={styles.lessonRow}>
              <View style={styles.lessonTextWrap}>
                <Text style={styles.lessonTitle}>{lesson.title}</Text>
                <Text style={styles.lessonMeta}>
                  動画 {lesson.viewed_video_count}/{lesson.video_count}・
                  {lesson.has_first_attempt ? '問題回答済み' : '問題未回答'}
                </Text>
              </View>
              <Text
                style={[
                  styles.status,
                  lesson.status === 'completed' && styles.statusCompleted,
                ]}
              >
                {lesson.status === 'completed' ? '完了' : '学習中'}
              </Text>
              <Pressable
                onPress={() =>
                  router.push(
                    videoRoute({
                      courseId,
                      lessonId: lesson.lesson_id,
                      videoId: lesson.videos[0]?.video_id ?? null,
                    }) as never,
                  )
                }
                style={styles.lessonButton}
              >
                <Text style={styles.lessonButtonText}>開く</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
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
  header: {
    gap: 8,
  },
  backText: {
    color: '#2563eb',
    fontSize: 14,
    fontWeight: '900',
  },
  title: {
    color: '#0f172a',
    fontSize: 30,
    fontWeight: '900',
  },
  courseTitle: {
    color: '#64748b',
    fontSize: 15,
    fontWeight: '700',
  },
  summary: {
    gap: 10,
    borderRadius: 8,
    padding: 18,
    backgroundColor: '#fff',
  },
  summaryLabel: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '900',
  },
  summaryValue: {
    color: '#0f172a',
    fontSize: 34,
    fontWeight: '900',
  },
  progressTrack: {
    height: 8,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#2563eb',
  },
  summaryMeta: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
  },
  unitBlock: {
    gap: 10,
  },
  unitTitle: {
    color: '#334155',
    fontSize: 16,
    fontWeight: '900',
  },
  lessonRow: {
    gap: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 14,
    backgroundColor: '#fff',
  },
  lessonTextWrap: {
    gap: 4,
  },
  lessonTitle: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '900',
  },
  lessonMeta: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '700',
  },
  status: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#e0f2fe',
    color: '#075985',
    fontSize: 12,
    fontWeight: '900',
  },
  statusCompleted: {
    backgroundColor: '#dcfce7',
    color: '#166534',
  },
  lessonButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#1d4ed8',
  },
  lessonButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
  },
});
