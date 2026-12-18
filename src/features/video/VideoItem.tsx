import { useEventListener } from 'expo';
import { useVideoPlayer, VideoPlayerStatus, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CurriculumLesson, CurriculumVideo } from '@/src/features/supabase/rpcTypes';

const MIN_PROGRESS_DELTA_SECONDS = 5;

export function VideoItem({
  index,
  isActive,
  lesson,
  onClose,
  onProgress,
  pageHeight,
  pageWidth,
  total,
  video,
}: {
  courseId: string;
  index: number;
  isActive: boolean;
  lesson: CurriculumLesson;
  onClose: () => void;
  onProgress: (params: {
    markViewed: boolean;
    playStarted: boolean;
    positionSeconds: number;
    videoId: string;
  }) => Promise<void>;
  pageHeight: number;
  pageWidth: number;
  total: number;
  video: CurriculumVideo;
}) {
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<VideoPlayerStatus>('idle');
  const hasStartedRef = useRef(false);
  const hasMarkedViewedRef = useRef(video.is_viewed);
  const isMarkingViewedRef = useRef(false);
  const latestPositionRef = useRef(Number(video.position_seconds ?? 0));
  const lastSavedPositionRef = useRef(Number(video.position_seconds ?? 0));
  const lastSentAtRef = useRef(0);
  const source = useMemo(
    () => (video.playback_url ? { uri: video.playback_url } : null),
    [video.playback_url],
  );
  const player = useVideoPlayer(source, (createdPlayer) => {
    createdPlayer.loop = true;
    createdPlayer.timeUpdateEventInterval = 1;
    createdPlayer.currentTime = Number(video.position_seconds ?? 0);
  });

  const sendProgress = useCallback(
    async (params: {
      markViewed: boolean;
      playStarted: boolean;
      positionSeconds: number;
    }) => {
      const roundedPosition = Math.max(0, Math.floor(params.positionSeconds));
      const now = Date.now();

      if (
        !params.markViewed &&
        !params.playStarted &&
        Math.abs(roundedPosition - lastSavedPositionRef.current) < MIN_PROGRESS_DELTA_SECONDS &&
        now - lastSentAtRef.current < 3000
      ) {
        return false;
      }

      lastSavedPositionRef.current = roundedPosition;
      lastSentAtRef.current = now;

      try {
        await onProgress({
          markViewed: params.markViewed,
          playStarted: params.playStarted,
          positionSeconds: roundedPosition,
          videoId: video.video_id,
        });
        return true;
      } catch {
        return false;
      }
    },
    [onProgress, video.video_id],
  );

  const saveCurrentPosition = useCallback(() => {
    const positionSeconds = latestPositionRef.current;
    if (Number.isFinite(positionSeconds) && positionSeconds > 0) {
      void sendProgress({
        markViewed: false,
        playStarted: false,
        positionSeconds,
      });
    }
  }, [sendProgress]);

  useEventListener(player, 'statusChange', ({ status: nextStatus }) => {
    setStatus(nextStatus);
  });

  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    latestPositionRef.current = player.currentTime;
    if (isPlaying && !hasStartedRef.current) {
      hasStartedRef.current = true;
      void sendProgress({
        markViewed: false,
        playStarted: true,
        positionSeconds: player.currentTime,
      });
    }
  });

  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    latestPositionRef.current = currentTime;

    if (!isActive) {
      return;
    }

    if (currentTime - lastSavedPositionRef.current >= MIN_PROGRESS_DELTA_SECONDS) {
      void sendProgress({
        markViewed: false,
        playStarted: false,
        positionSeconds: currentTime,
      });
    }
  });

  useEventListener(player, 'playToEnd', () => {
    if (hasMarkedViewedRef.current || isMarkingViewedRef.current) {
      return;
    }

    isMarkingViewedRef.current = true;
    latestPositionRef.current = video.duration_seconds;
    void sendProgress({
      markViewed: true,
      playStarted: false,
      positionSeconds: video.duration_seconds,
    }).then((didSave) => {
      hasMarkedViewedRef.current = didSave;
      isMarkingViewedRef.current = false;
    });
  });

  useEffect(() => {
    if (!source) {
      return;
    }

    if (isActive) {
      player.play();
      return;
    }

    player.pause();
    saveCurrentPosition();
  }, [isActive, player, saveCurrentPosition, source]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        player.pause();
        saveCurrentPosition();
      }
    });

    return () => {
      subscription.remove();
      saveCurrentPosition();
    };
  }, [player, saveCurrentPosition]);

  return (
    <View style={[styles.page, { height: pageHeight, width: pageWidth }]}>
      {source ? (
        <VideoView contentFit="cover" nativeControls={false} player={player} style={styles.video} />
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderTitle}>動画URLが設定されていません</Text>
          <Text style={styles.placeholderText}>カリキュラムへ戻って別の動画を選択してください。</Text>
        </View>
      )}

      <View style={[styles.topOverlay, { top: insets.top + 14 }]}>
        <Pressable onPress={onClose} style={styles.closeButton}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
        <View style={styles.topTextWrap}>
          <Text numberOfLines={1} style={styles.lessonTitle}>
            {lesson.title}
          </Text>
          <Text numberOfLines={2} style={styles.videoTitle}>
            {video.title}
          </Text>
        </View>
        <Text style={styles.countText}>
          {index + 1}/{total}
        </Text>
      </View>

      {status === 'loading' ? (
        <View style={styles.centerBadge}>
          <Text style={styles.centerBadgeText}>読み込み中...</Text>
        </View>
      ) : null}

      {status === 'error' ? (
        <View style={styles.centerBadge}>
          <Text style={styles.centerBadgeTitle}>動画を再生できませんでした</Text>
          <Text style={styles.centerBadgeText}>URLまたは通信状況を確認してください。</Text>
        </View>
      ) : null}

      <View style={[styles.bottomPanel, { bottom: insets.bottom + 72 }]}>
        <Text style={styles.bottomCourse}>ClipLearning</Text>
        <Text numberOfLines={2} style={styles.bottomTitle}>
          {video.title}
        </Text>
        {video.summary ? (
          <Text numberOfLines={3} style={styles.bottomSummary}>
            {video.summary}
          </Text>
        ) : null}
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressBar,
              {
                width: `${Math.min(
                  100,
                  (Number(video.position_seconds ?? 0) / video.duration_seconds) * 100,
                )}%`,
              },
            ]}
          />
        </View>
      </View>

      <Text style={[styles.swipeHint, { bottom: insets.bottom + 24 }]}>
        {index === total - 1 ? '上にスワイプで問題演習へ' : '上にスワイプで次の動画へ'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    overflow: 'hidden',
    backgroundColor: '#020617',
  },
  video: {
    ...StyleSheet.absoluteFillObject,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
    backgroundColor: '#0f172a',
  },
  placeholderTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  placeholderText: {
    color: '#cbd5e1',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  topOverlay: {
    position: 'absolute',
    right: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#fff',
    fontSize: 30,
    fontWeight: '300',
  },
  topTextWrap: {
    flex: 1,
    gap: 4,
  },
  lessonTitle: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '800',
  },
  videoTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
  },
  countText: {
    overflow: 'hidden',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
  },
  centerBadge: {
    position: 'absolute',
    top: '40%',
    right: 24,
    left: 24,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.55)',
    borderRadius: 14,
    padding: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
  },
  centerBadgeTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
  },
  centerBadgeText: {
    color: '#e2e8f0',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  bottomPanel: {
    position: 'absolute',
    right: 18,
    left: 18,
    gap: 7,
    borderRadius: 14,
    padding: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
  },
  bottomCourse: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '800',
  },
  bottomTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
  },
  bottomSummary: {
    color: '#e2e8f0',
    fontSize: 13,
    lineHeight: 18,
  },
  progressTrack: {
    height: 5,
    overflow: 'hidden',
    borderRadius: 999,
    backgroundColor: 'rgba(226, 232, 240, 0.5)',
  },
  progressBar: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#38a7e0',
  },
  swipeHint: {
    position: 'absolute',
    right: 0,
    left: 0,
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
});
