import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { HeaderChevronButton } from '@/src/components/navigation/HeaderChevronButton';
import { ErrorState } from '@/src/components/learning/ScreenState';
import { getUuidRouteParam } from '@/src/features/learning/params';
import { courseRoute } from '@/src/features/learning/routes';
import { AnswerResultScreen } from '@/src/features/results/AnswerResultScreen';

export default function LessonResultRoute() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const attemptId = getUuidRouteParam(params.attemptId);
  const courseId = getUuidRouteParam(params.courseId);
  const lessonId = getUuidRouteParam(params.lessonId);
  const headerOptions = {
    title: '回答結果',
    headerTitleAlign: 'center' as const,
    headerBackVisible: false,
    headerLeft: () => (
      <HeaderChevronButton
        onPress={() =>
          router.replace(courseId ? (courseRoute(courseId) as never) : ('/learn' as never))
        }
      />
    ),
  };

  if (!attemptId || !courseId || !lessonId) {
    return (
      <>
        <Stack.Screen options={headerOptions} />
        <View style={styles.centerScreen}>
          <ErrorState
            title="結果を表示できません"
            message="必要な回答結果情報が不足、または不正です。"
          />
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={headerOptions} />
      <AnswerResultScreen
        attemptId={attemptId}
        courseId={courseId}
        lessonId={lessonId}
      />
    </>
  );
}

const styles = StyleSheet.create({
  centerScreen: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#f8fafc',
  },
});
