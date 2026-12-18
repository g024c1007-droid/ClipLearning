import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ErrorState } from '@/src/components/learning/ScreenState';
import { getUuidRouteParam } from '@/src/features/learning/params';
import { CourseProgressScreen } from '@/src/features/progress/CourseProgressScreen';

export default function ProgressRoute() {
  const params = useLocalSearchParams();
  const courseId = getUuidRouteParam(params.courseId);

  if (!courseId) {
    return (
      <>
        <Stack.Screen options={{ title: '学習進捗' }} />
        <View style={styles.centerScreen}>
          <ErrorState
            title="進捗を表示できません"
            message="必要なコース情報が不足、または不正です。"
          />
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '学習進捗' }} />
      <CourseProgressScreen courseId={courseId} />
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
