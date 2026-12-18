import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { HeaderChevronButton } from '@/src/components/navigation/HeaderChevronButton';
import { ErrorState } from '@/src/components/learning/ScreenState';
import { CurriculumScreen } from '@/src/features/curriculum/CurriculumScreen';
import { getUuidRouteParam } from '@/src/features/learning/params';

export default function CourseRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string | string[] }>();
  const courseId = getUuidRouteParam(params.courseId);
  const headerOptions = {
    title: 'カリキュラム',
    headerTitleAlign: 'center' as const,
    headerBackVisible: false,
    headerLeft: () => (
      <HeaderChevronButton onPress={() => router.replace('/learn' as never)} />
    ),
  };

  if (!courseId) {
    return (
      <>
        <Stack.Screen options={headerOptions} />
        <ErrorState
          title="コースを表示できません"
          message="URLのコースIDが不足、または不正です。学習タブから開き直してください。"
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={headerOptions} />
      <CurriculumScreen courseId={courseId} />
    </>
  );
}
