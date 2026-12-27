/**
 * Kho từ giống nhau cho mọi người (khoảng 2 MB khi nén): trình duyệt giữ lại và chỉ hỏi máy chủ xem có gì đổi.
 * Phần riêng của người học (đã thuộc, đánh dấu sao, sai, từ tự thêm) rất nhỏ, tải mỗi lần rồi ghép vào đây.
 * Kết quả giống hệt GET /api/vocabulary.
 */
export async function fetchMergedVocabulary(apiBase = '', headers = {}) {
  const [list, marks] = await Promise.all([
    fetch(`${apiBase}/api/vocabulary?master=1`, { cache: 'no-cache' }),
    fetch(`${apiBase}/api/user/word-states`, { headers, credentials: 'include', cache: 'no-store' })
  ]);
  if (!list.ok || !marks.ok) throw new Error('Không thể tải từ vựng từ API');
  const words = await list.json();
  const { states = {}, customWords = [] } = await marks.json();
  for (const word of words) {
    const bits = states[String(word.id ?? word._id ?? '')] || 0;
    word.isMemorized = !!(bits & 1);
    word.isStarred = !!(bits & 2);
    word.isWrong = !!(bits & 4);
    word.isStudied = !!(bits & 8);
  }
  for (const own of customWords) {
    if (own) words.push({ ...own, isCustom: true, isWrong: !!own.isWrong, isStudied: !!own.isStudied });
  }
  return words;
}

// for the pages whose own script is written straight into the HTML
window.htFetchVocabulary = fetchMergedVocabulary;
