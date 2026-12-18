import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  ListRenderItemInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState, LoadingState } from '@/src/components/learning/ScreenState';
import { questionsRoute } from '@/src/features/learning/routes';
import { AppError, createAppErrorFromUnknown } from '@/src/features/supabase/appError';
import { getCourseCurriculum, saveVideoProgress } from '@/src/features/supabase/learningRpc';
import type { CurriculumLesson, CurriculumVideo } from '@/src/features/supabase/rpcTypes';

import { VideoItem } from './VideoItem';

type LessonVideoState =
  | { status: 'loading' }
  | { status: 'error'; error: AppError }
  | { status: 'ready'; lesson: CurriculumLesson; videos: CurriculumVideo[] };

type FeedItem =
  | { type: 'video'; video: CurriculumVideo }
  | { type: 'question-cta'; id: 'question-cta' };

export function VideoFeedScreen({
  courseId,
  initialVideoId,
  lessonId,
}: {
  courseId: string;
  initialVideoId: string | null;
  lessonId: string;
}) {
  const router = useRouter();
  const listRef = useRef<FlatList<FeedItem>>(null);
  const didInitialScrollRef = useRef(false);
  const isMountedRef = useRef(false);
  const [state, setState] = useState<LessonVideoState>({ status: 'loading' });
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [pageSize, setPageSize] = useState({ height: 0, width: 0 });
  const [progressError, setProgressError] = useState<AppError | null>(null);

  const loadLesson = useCallback(async () => {
    setState({ status: 'loading' });
    setProgressError(null);
    didInitialScrollRef.current = false;

    try {
      const curriculum = await getCourseCurriculum(courseId);
      const lesson = curriculum.units
        .flatMap((unit) => unit.lessons)
        .find((candidate) => candidate.lesson_id === lessonId);

      if (!lesson) {
        setState({
          status: 'error',
          error: createAppErrorFromUnknown(
            new Error('lesson not found in course curriculum'),
            'video.lessonNotFound',
          ),
        });
        return;
      }

      const requestedIndex = lesson.videos.findIndex(
        (video) => video.video_id === initialVideoId,
      );
      const initialIndex = requestedIndex >= 0 ? requestedIndex : 0;

      if (!isMountedRef.current) {
        return;
      }

      setActiveIndex(initialIndex);
      setState({ status: 'ready', lesson, videos: lesson.videos });
    } catch (caughtError) {
      if (!isMountedRef.current) {
        return;
      }

      setState({
        status: 'error',
        error: createAppErrorFromUnknown(caughtError, 'video.loadLesson'),
      });
    }
  }, [courseId, initialVideoId, lessonId]);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      loadLesson();

      return undefined;
    }, [loadLesson]),
  );

  const feedItems = useMemo<FeedItem[]>(() => {
    if (state.status !== 'ready') {
      return [];
    }

    return [
      ...state.videos.map((video) => ({ type: 'video' as const, video })),
      { type: 'question-cta' as const, id: 'question-cta' },
    ];
  }, [state]);

  useEffect(() => {
    if (
      state.status !== 'ready' ||
      didInitialScrollRef.current ||
      pageSize.height <= 0 ||
      state.videos.length === 0
    ) {
      return;
    }

    didInitialScrollRef.current = true;
    requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({
        animated: false,
        index: activeIndex,
      });
    });
  }, [activeIndex, pageSize.height, state]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<FeedItem>[] }) => {
      const nextIndex = viewableItems[0]?.index;
      if (typeof nextIndex === 'number') {
        setActiveIndex(nextIndex);
      }
    },
  );

  const viewabilityConfig = useMemo(
    () => ({
      itemVisiblePercentThreshold: 80,
      minimumViewTime: 120,
    }),
    [],
  );

  const isQuestionReady =
    state.status === 'ready' &&
    state.videos
      .filter((video) => video.is_required)
      .every((video) => video.is_viewed);

  const saveProgress = useCallback(
    async (params: {
      markViewed: boolean;
      playStarted: boolean;
      positionSeconds: number;
      videoId: string;
    }) => {
      try {
        const savedProgress = await saveVideoProgress({
          videoId: params.videoId,
          positionSeconds: params.positionSeconds,
          eventTime: new Date().toISOString(),
          markViewed: params.markViewed,
          playStarted: params.playStarted,
        });

        if (!isMountedRef.current) {
          return;
        }

        setProgressError(null);
        setState((current) => {
          if (current.status !== 'ready') {
            return current;
          }

          const videos = current.videos.map((video) =>
            video.video_id === params.videoId
              ? {
                  ...video,
                  is_viewed: savedProgress.is_viewed,
                  position_seconds: savedProgress.position_seconds,
                  viewed_at: savedProgress.viewed_at,
                }
              : video,
          );

          return {
            status: 'ready',
            lesson: {
              ...current.lesson,
              viewed_video_count: videos.filter((video) => video.is_viewed).length,
              videos,
            },
            videos,
          };
        });
      } catch (caughtError) {
        if (!isMountedRef.current) {
          return;
        }

        const appError = createAppErrorFromUnknown(caughtError, 'video.saveProgress');
        setProgressError(appError);
        throw appError;
      }
    },
    [],
  );

  const renderFeedItem = useCallback(
    ({ item, index }: ListRenderItemInfo<FeedItem>) => {
      if (state.status !== 'ready') {
        return null;
      }

      if (item.type === 'question-cta') {
        return (
          <QuestionCtaPage
            courseId={courseId}
            isEnabled={isQuestionReady}
            lesson={state.lesson}
            lessonId={lessonId}
            pageHeight={pageSize.height}
            pageWidth={pageSize.width}
          />
        );
      }

      return (
        <VideoItem
          courseId={courseId}
          index={index}
          isActive={isFocused && index === activeIndex}
          lesson={state.lesson}
          onClose={() => router.back()}
          onProgress={saveProgress}
          pageHeight={pageSize.height}
          pageWidth={pageSize.width}
          total={state.videos.length}
          video={item.video}
        />
      );
    },
    [
      activeIndex,
      courseId,
      isFocused,
      isQuestionReady,
      lessonId,
      pageSize.height,
      pageSize.width,
      router,
      saveProgress,
      state,
    ],
  );

  if (state.status === 'loading') {
    return (
      <View style={styles.centerScreen}>
        <LoadingState message="動画を読み込んでいます..." />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.errorWrap}>
        <ErrorState
          title="動画を表示できません"
          message={state.error.message}
          actionLabel="再読み込み"
          onAction={loadLesson}
        />
      </View>
    );
  }

  return (
    <View
      onLayout={({ nativeEvent }) => {
        const { height, width } = nativeEvent.layout;
        setPageSize((current) =>
          current.height === height && current.width === width
            ? current
            : { height, width },
        );
      }}
      style={styles.screen}
    >
      {pageSize.height > 0 ? (
        <FlatList
          data={feedItems}
          decelerationRate="fast"
          disableIntervalMomentum
          getItemLayout={(_data, index) => ({
            index,
            length: pageSize.height,
            offset: pageSize.height * index,
          })}
          keyExtractor={(item) =>
            item.type === 'video' ? item.video.video_id : item.id
          }
          onViewableItemsChanged={onViewableItemsChanged.current}
          pagingEnabled
          ref={listRef}
          renderItem={renderFeedItem}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          snapToAlignment="start"
          snapToInterval={pageSize.height}
          style={{ height: pageSize.height, width: pageSize.width }}
          viewabilityConfig={viewabilityConfig}
        />
      ) : null}
      {progressError ? (
        <View style={styles.progressError}>
          <Text style={styles.progressErrorText}>{progressError.message}</Text>
        </View>
      ) : null}
    </View>
  );
}

function QuestionCtaPage({
  courseId,
  isEnabled,
  lesson,
  lessonId,
  pageHeight,
  pageWidth,
}: {
  courseId: string;
  isEnabled: boolean;
  lesson: CurriculumLesson;
  lessonId: string;
  pageHeight: number;
  pageWidth: number;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.ctaPage,
        {
          height: pageHeight,
          width: pageWidth,
          paddingTop: insets.top + 28,
          paddingBottom: insets.bottom + 28,
        },
      ]}
    >
      <View style={styles.ctaHeader}>
        <Text style={styles.ctaEyebrow}>問題演習</Text>
        <Text style={styles.ctaTitle}>{lesson.title}</Text>
        <Text style={styles.ctaBody}>
          {isEnabled
            ? '必須動画の視聴が完了しました。準備ができたら問題へ進みましょう。'
            : 'すべての必須動画を視聴すると問題演習へ進めます。'}
        </Text>
      </View>

      <View style={styles.ctaStatus}>
        <Text style={styles.ctaStatusLabel}>視聴状況</Text>
        <Text style={styles.ctaStatusValue}>
          {lesson.videos.filter((video) => video.is_required && video.is_viewed).length}/
          {lesson.videos.filter((video) => video.is_required).length}
        </Text>
      </View>

      <Pressable
        disabled={!isEnabled}
        onPress={() =>
          router.push(
            questionsRoute({
              courseId,
              lessonId,
            }) as never,
          )
        }
        style={[styles.ctaButton, !isEnabled && styles.ctaButtonDisabled]}
      >
        <Text style={styles.ctaButtonText}>問題演習へ進む</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#020617',
  },
  centerScreen: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#020617',
  },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#f8fafc',
  },
  progressError: {
    position: 'absolute',
    right: 16,
    bottom: 36,
    left: 16,
    borderRadius: 8,
    padding: 12,
    backgroundColor: 'rgba(127, 29, 29, 0.92)',
  },
  progressErrorText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  ctaPage: {
    justifyContent: 'space-between',
    overflow: 'hidden',
    paddingHorizontal: 24,
    backgroundColor: '#082f49',
  },
  ctaHeader: {
    gap: 12,
  },
  ctaEyebrow: {
    color: '#bae6fd',
    fontSize: 13,
    fontWeight: '900',
  },
  ctaTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 36,
  },
  ctaBody: {
    color: '#e0f2fe',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 24,
  },
  ctaStatus: {
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(186, 230, 253, 0.36)',
    borderRadius: 8,
    padding: 16,
    backgroundColor: 'rgba(7, 89, 133, 0.58)',
  },
  ctaStatusLabel: {
    color: '#bae6fd',
    fontSize: 13,
    fontWeight: '900',
  },
  ctaStatusValue: {
    color: '#fff',
    fontSize: 34,
    fontWeight: '900',
  },
  ctaButton: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#1d4ed8',
  },
  ctaButtonDisabled: {
    backgroundColor: '#64748b',
  },
  ctaButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
  },
});
