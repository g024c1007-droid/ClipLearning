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
import { courseRoute } from '@/src/features/learning/routes';
import { AppError, createAppErrorFromUnknown } from '@/src/features/supabase/appError';
import { getLearningHome } from '@/src/features/supabase/learningRpc';
import type { LearningHomeSuccess } from '@/src/features/supabase/rpcTypes';

export default function LearnScreen() {
  const router = useRouter();
  const { status } = useAuth();
  const [home, setHome] = useState<LearningHomeSuccess | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadCourses = useCallback(async () => {
    if (status !== 'authenticated') {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      setHome(await getLearningHome());
    } catch (caughtError) {
      setError(createAppErrorFromUnknown(caughtError, 'learn.getLearningHome'));
    } finally {
      setIsLoading(false);
    }
  }, [status]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadCourses} />}>
      <View style={styles.header}>
        <Text style={styles.title}>学習</Text>
        <Text style={styles.subtitle}>コースを選んで、カリキュラムに沿って進めます。</Text>
      </View>

      {isLoading && !home ? <LoadingState message="コースを読み込んでいます..." /> : null}

      {error ? (
        <ErrorState
          title="コースを取得できませんでした"
          message={error.message}
          actionLabel="再読み込み"
          onAction={loadCourses}
        />
      ) : null}

      {home?.courses.length === 0 ? (
        <EmptyState
          title="公開中のコースはありません"
          message="教材が公開されるまでお待ちください。"
        />
      ) : null}

      {home?.courses.map((course) => {
        const progress = course.progress.ok ? course.progress : null;
        const progressRate =
          progress?.progress_rate === null || progress?.progress_rate === undefined
            ? 0
            : Number(progress.progress_rate);

        return (
          <Pressable
            key={course.course_id}
            onPress={() => router.push(courseRoute(course.course_id) as never)}
            style={({ pressed }) => [styles.courseCard, pressed && styles.pressed]}>
            <View style={styles.courseImage}>
              <Text style={styles.courseImageText}>{course.category ?? '学習'}</Text>
            </View>
            <View style={styles.courseInfo}>
              <Text style={styles.courseTitle}>{course.title}</Text>
              <Text style={styles.courseSub}>60〜90秒動画 + 問題演習</Text>
              <Text style={styles.courseStatus}>
                {progress
                  ? progress.completed_lessons > 0
                    ? '学習中'
                    : '未着手'
                  : '進捗未取得'}
              </Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressBar, { width: `${Math.min(progressRate, 100)}%` }]} />
              </View>
              <Text style={styles.progressText}>{Math.round(progressRate)}%</Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    gap: 14,
    paddingHorizontal: 18,
    paddingTop: 64,
    paddingBottom: 28,
    backgroundColor: '#f8fafc',
  },
  header: {
    gap: 6,
    marginBottom: 6,
  },
  title: {
    color: '#0f172a',
    fontSize: 28,
    fontWeight: '900',
  },
  subtitle: {
    color: '#64748b',
    fontSize: 14,
    lineHeight: 20,
  },
  courseCard: {
    flexDirection: 'row',
    gap: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#fff',
  },
  pressed: {
    opacity: 0.72,
  },
  courseImage: {
    width: 92,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#0f3a5a',
  },
  courseImageText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
  },
  courseInfo: {
    flex: 1,
    gap: 7,
    justifyContent: 'center',
  },
  courseTitle: {
    color: '#0f172a',
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 23,
  },
  courseSub: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 18,
  },
  courseStatus: {
    color: '#1d4ed8',
    fontSize: 14,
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
    borderRadius: 999,
    backgroundColor: '#38a7e0',
  },
  progressText: {
    alignSelf: 'flex-end',
    color: '#64748b',
    fontSize: 12,
    fontWeight: '700',
  },
});
