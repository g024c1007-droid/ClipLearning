import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { EmptyState, ErrorState, LoadingState } from '@/src/components/learning/ScreenState';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { courseRoute, questionsRoute, videoRoute } from '@/src/features/learning/routes';
import { AppError, createAppErrorFromUnknown } from '@/src/features/supabase/appError';
import { getLearningHome } from '@/src/features/supabase/learningRpc';
import type { LearningHomeCourse, LearningHomeSuccess } from '@/src/features/supabase/rpcTypes';

export default function HomeScreen() {
  const router = useRouter();
  const { status, user } = useAuth();
  const [home, setHome] = useState<LearningHomeSuccess | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadHome = useCallback(async () => {
    if (status !== 'authenticated') {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const nextHome = await getLearningHome();
      setHome(nextHome);
    } catch (caughtError) {
      setError(createAppErrorFromUnknown(caughtError, 'home.getLearningHome'));
    } finally {
      setIsLoading(false);
    }
  }, [status]);

  useEffect(() => {
    let isMounted = true;

    if (!isMounted) {
      return;
    }

    loadHome();

    return () => {
      isMounted = false;
    };
  }, [loadHome]);

  function handleResume() {
    if (!home?.resume_target.ok) {
      return;
    }

    const target = home.resume_target;

    if (target.target_type === 'video') {
      router.push(
        videoRoute({
          courseId: target.course_id,
          lessonId: target.lesson_id,
          videoId: target.target_id,
        }) as never,
      );
      return;
    }

    if (target.target_type === 'questions') {
      router.push(
        questionsRoute({
          courseId: target.course_id,
          lessonId: target.lesson_id,
        }) as never,
      );
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadHome} />}>
      <View style={styles.header}>
        <View>
          <Text style={styles.appName}>ClipLearning</Text>
          <Text style={styles.title}>ホーム</Text>
        </View>
        <Text style={styles.userText}>{user?.email ?? 'ログイン済み'}</Text>
      </View>

      {isLoading && !home ? <LoadingState message="学習状況を読み込んでいます..." /> : null}

      {error ? (
        <ErrorState
          title="学習状況を取得できませんでした"
          message={error.message}
          actionLabel="再読み込み"
          onAction={loadHome}
        />
      ) : null}

      {home ? (
        <>
          <View style={styles.resumeCard}>
            <Text style={styles.cardLabel}>続きから学習</Text>
            <Text style={styles.resumeTitle}>{describeResume(home)}</Text>
            <Pressable
              disabled={!canResume(home)}
              onPress={handleResume}
              style={({ pressed }) => [
                styles.primaryButton,
                !canResume(home) && styles.disabledButton,
                pressed && canResume(home) && styles.pressed,
              ]}>
              <Text style={styles.primaryButtonText}>
                {canResume(home) ? '再開する' : '再開対象はありません'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>学習コース</Text>
            <Text style={styles.sectionCount}>{home.courses.length}件</Text>
          </View>

          {home.courses.length === 0 ? (
            <EmptyState
              title="公開中のコースはありません"
              message="教材が公開されるまでお待ちください。"
            />
          ) : (
            home.courses.map((course) => (
              <CourseCard
                key={course.course_id}
                course={course}
                onPress={() => router.push(courseRoute(course.course_id) as never)}
              />
            ))
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

function CourseCard({
  course,
  onPress,
}: {
  course: LearningHomeCourse;
  onPress: () => void;
}) {
  const progress = course.progress.ok ? course.progress : null;
  const progressRate =
    progress?.progress_rate === null || progress?.progress_rate === undefined
      ? 0
      : Number(progress.progress_rate);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.courseCard, pressed && styles.pressed]}>
      <View style={styles.courseThumb}>
        <Text style={styles.courseThumbText}>{course.category ?? '学習'}</Text>
      </View>
      <View style={styles.courseBody}>
        <Text style={styles.courseTitle}>{course.title}</Text>
        {course.description ? (
          <Text style={styles.courseDescription} numberOfLines={2}>
            {course.description}
          </Text>
        ) : null}
        <Text style={styles.courseMeta}>
          {progress
            ? `完了 ${progress.completed_lessons}/${progress.total_lessons} レッスン`
            : '進捗を取得できませんでした'}
        </Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressBar, { width: `${Math.min(progressRate, 100)}%` }]} />
        </View>
      </View>
    </Pressable>
  );
}

function canResume(home: LearningHomeSuccess) {
  return home.resume_target.ok && home.resume_target.target_type !== 'completed';
}

function describeResume(home: LearningHomeSuccess) {
  const target = home.resume_target;

  if (!target.ok) {
    return '再開位置を取得できませんでした。';
  }

  if (target.target_type === 'completed') {
    return '現在公開中の学習は完了しています。';
  }

  if (target.target_type === 'questions') {
    return '問題演習から再開できます。';
  }

  return '未視聴の動画から再開できます。';
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    gap: 18,
    paddingHorizontal: 18,
    paddingTop: 64,
    paddingBottom: 28,
    backgroundColor: '#f8fafc',
  },
  header: {
    gap: 6,
  },
  appName: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
  },
  title: {
    color: '#0f172a',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 0,
  },
  userText: {
    color: '#64748b',
    fontSize: 13,
  },
  resumeCard: {
    gap: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 16,
    backgroundColor: '#eff6ff',
  },
  cardLabel: {
    color: '#1e40af',
    fontSize: 13,
    fontWeight: '900',
  },
  resumeTitle: {
    color: '#0f172a',
    fontSize: 19,
    fontWeight: '900',
    lineHeight: 25,
  },
  primaryButton: {
    minHeight: 46,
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
    backgroundColor: '#94a3b8',
  },
  pressed: {
    opacity: 0.72,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: '#0f172a',
    fontSize: 18,
    fontWeight: '900',
  },
  sectionCount: {
    color: '#64748b',
    fontSize: 13,
  },
  courseCard: {
    flexDirection: 'row',
    gap: 14,
    borderWidth: 1,
    borderColor: '#dbeafe',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#fff',
  },
  courseThumb: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#0f3a5a',
  },
  courseThumbText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'center',
  },
  courseBody: {
    flex: 1,
    gap: 6,
  },
  courseTitle: {
    color: '#0f172a',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 22,
  },
  courseDescription: {
    color: '#475569',
    fontSize: 13,
    lineHeight: 18,
  },
  courseMeta: {
    color: '#1d4ed8',
    fontSize: 13,
    fontWeight: '800',
  },
  progressTrack: {
    height: 7,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
  },
  progressBar: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#38a7e0',
  },
});
