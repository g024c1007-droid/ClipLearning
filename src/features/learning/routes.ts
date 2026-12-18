export function courseRoute(courseId: string) {
  return `/courses/${courseId}`;
}

export function videoRoute(params: {
  courseId: string;
  lessonId: string;
  videoId?: string | null;
}) {
  const base = `/courses/${params.courseId}/lessons/${params.lessonId}/videos`;
  return params.videoId ? `${base}?videoId=${params.videoId}` : base;
}

export function questionsRoute(params: { courseId: string; lessonId: string }) {
  return `/courses/${params.courseId}/lessons/${params.lessonId}/questions`;
}

export function resultRoute(params: {
  courseId: string;
  lessonId: string;
  attemptId: string;
}) {
  return `/courses/${params.courseId}/lessons/${params.lessonId}/results/${params.attemptId}`;
}

export function progressRoute(courseId: string) {
  return `/progress/${courseId}`;
}
