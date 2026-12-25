/**
 * Saves one dictation lesson (or one part of a long video) into the lesson list.
 * A user keeps one set of parts per video: saving a part again replaces that part, and saving the
 * video split into a different number of parts drops the old set.
 */
export function upsertDictationLesson(lessons, incoming) {
  const { isTimingUpdate, ...lesson } = incoming;
  const partOf = l => Number(l.part) || 1;
  const partCountOf = l => Number(l.partCount) || 1;
  const sameVideo = l => l.youtubeId === lesson.youtubeId && l.userEmail === lesson.userEmail;

  // Adjusting sentence times must never remove the other parts
  const list = lessons.filter(l => isTimingUpdate || !sameVideo(l) || partCountOf(l) === partCountOf(lesson));
  const index = list.findIndex(l => sameVideo(l) && partOf(l) === partOf(lesson));
  if (index >= 0) {
    list[index] = { ...list[index], ...lesson };
    return { lessons: list, lesson: list[index] };
  }
  if (!lesson.id) lesson.id = 'dict_custom_' + Date.now();
  list.unshift(lesson);
  return { lessons: list, lesson };
}
