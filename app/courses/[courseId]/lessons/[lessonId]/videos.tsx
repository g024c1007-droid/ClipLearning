import { Stack, useLocalSearchParams } from 'expo-router';

import { ErrorState } from '@/src/components/learning/ScreenState';
import {
  getSingleRouteParam,
  getUuidRouteParam,
  isUuid,
} from '@/src/features/learning/params';
import { VideoFeedScreen } from '@/src/features/video/VideoFeedScreen';

export default function LessonVideosRoute() {
  const params = useLocalSearchParams<{
    courseId?: string | string[];
    lessonId?: string | string[];
    videoId?: string | string[];
  }>();
  const courseId = getUuidRouteParam(params.courseId);
  const lessonId = getUuidRouteParam(params.lessonId);
  const videoId = getSingleRouteParam(params.videoId);

  if (!courseId || !lessonId || (videoId !== null && !isUuid(videoId))) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <ErrorState
          title="動画を表示できません"
          message="URLのコースID、レッスンID、または動画IDが不足、または不正です。学習タブから開き直してください。"
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <VideoFeedScreen courseId={courseId} initialVideoId={videoId} lessonId={lessonId} />
    </>
  );
}
