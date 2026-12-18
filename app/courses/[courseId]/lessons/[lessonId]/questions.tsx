import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ErrorState } from '@/src/components/learning/ScreenState';
import { getUuidRouteParam } from '@/src/features/learning/params';
import { QuestionScreen } from '@/src/features/questions/QuestionScreen';

export default function LessonQuestionsRoute() {
  const params = useLocalSearchParams();
  const courseId = getUuidRouteParam(params.courseId);
  const lessonId = getUuidRouteParam(params.lessonId);

  if (!courseId || !lessonId) {
    return (
      <>
        <Stack.Screen options={{ title: '問題演習' }} />
        <View style={styles.centerScreen}>
          <ErrorState
            title="問題を表示できません"
            message="必要なレッスン情報が不足、または不正です。"
          />
        </View>
      </>
    );
  }

  return <QuestionScreen courseId={courseId} lessonId={lessonId} />;
}

const styles = StyleSheet.create({
  centerScreen: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#f8fafc',
  },
});
