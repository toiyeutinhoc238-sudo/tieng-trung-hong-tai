import { DICTATION_LESSONS } from './dictation_data.js';
import './particles.js';
import { fetchCloudAppState, queueCloudAppStateSave, getCurrentUserEmail as getCloudUserEmail } from './cloud_state.js';
import { PART_SIZE, isSubtitleFile, parseSubtitleCues, toTranslatableLines, timedLine, decodeSubtitleBytes, splitIntoParts, translateLines, listenInParts } from './dictation_subtitles.js';
import { estimateHskLevel, hskLevelFromTitle } from './hsk_level.js';
/**
 * Tiếng Trung HongTai - Video Dictation & Shadowing Engine (Luyện Nghe Chép Chính Tả & Shadowing Video)
 * Bản quyền thuộc về Tiếng Trung HongTai
 */

// Global State
let allLessons = [];
let filteredLessons = [];
let currentLesson = null;
let currentSentenceIdx = 0;
let currentMode = 'dictation'; // Mặc định là Nghe Chép Chính Tả (hỗ trợ chuyển đổi sang Shadowing)
let currentSpeed = 0.85;
let autoPauseEnabled = true;
// Nút "Nghe Lại Câu": chỉ phát đúng câu đó rồi dừng (kể cả khi đang ở chế độ video chạy liên tục)
let replayOnceMode = false;
let isVideoBlurred = false;
let isVideoHidden = false;
let userAnswers = {}; // { sentenceId: { isCorrect, score, userAnswer, blanks: [] } }
let totalScore = 0;
let currentStreak = 0;
let isSeekingSentence = false;
let seekTargetSentenceIdx = -1;
let seekUnlockTime = 0;
let partEndPaused = false;   // already stopped at the end of this part
let subtitlesBusy = false;   // the add-video form is extracting or translating
let aiHskLevel = null;       // { ytId, level } the AI found for the video being added

// A long video is saved as several lessons (part k of partCount), all playing the same video
function getPartEndTime(lesson) {
  if (!lesson || !(lesson.part < lesson.partCount)) return null;
  return lesson.sentences[lesson.sentences.length - 1]?.endTime ?? null;
}

function findNextPart(lesson) {
  if (!lesson || !(lesson.part < lesson.partCount)) return null;
  return allLessons.find(l => l.youtubeId === lesson.youtubeId && l.userEmail === lesson.userEmail &&
    l.partCount === lesson.partCount && l.part === lesson.part + 1) || null;
}

export function formatSecondsToDuration(totalSeconds) {
  if (!totalSeconds || isNaN(totalSeconds) || totalSeconds <= 0) return '00:00';
  const sec = Math.round(Number(totalSeconds));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getLessonFormattedDuration(lesson) {
  if (!lesson) return '00:00';

  if (typeof lesson.duration === 'number' && lesson.duration > 0) {
    return formatSecondsToDuration(lesson.duration);
  }

  if (typeof lesson.duration === 'string' && /^\d+$/.test(lesson.duration.trim())) {
    return formatSecondsToDuration(parseInt(lesson.duration.trim(), 10));
  }

  if (Array.isArray(lesson.sentences) && lesson.sentences.length > 0) {
    const maxEnd = lesson.sentences.reduce((max, s) => {
      const end = typeof s.endTime === 'number' ? s.endTime : (typeof s.startTime === 'number' ? s.startTime + 3 : 0);
      return Math.max(max, end);
    }, 0);
    if (maxEnd > 0) {
      return formatSecondsToDuration(maxEnd);
    }
  }

  if (typeof lesson.duration === 'string' && lesson.duration.trim() && lesson.duration.trim() !== '03:30' && lesson.duration.trim() !== '03:00') {
    return lesson.duration.trim();
  }

  return '02:00';
}
window.formatSecondsToDuration = formatSecondsToDuration;
window.getLessonFormattedDuration = getLessonFormattedDuration;

// Subtitles & Shadowing Visibility State
let shadowHidePinyin = false;
let shadowHideHanzi = false;
let shadowHideMeaning = false;
let shadowSubMode = 'sentence'; // 'sentence' | 'passage'
let shadowPassageHidePinyin = false;
let shadowPassageHideMeaning = false;
let transcriptHidePinyin = false;
let transcriptHideMeaning = false;
let selectedDubRole = 'all';

// Audio Recording & Pronunciation Assessment State
let isRecording = false;
let mediaRecorder = null;
let audioChunks = [];
let userRecordedBlob = null;
let userRecordedAudioUrl = null;
let activeRecognition = null;
let recognizedTranscript = '';
let recordingTimerInterval = null;
let recordingSeconds = 0;
let dubbingVideoSyncPlaying = false;
let dubbingPreviewPlaying = false;
let dubbingPreviewAudio = null;

// Passage Recording State
let isPassageRecording = false;
let passageMediaRecorder = null;
let passageAudioChunks = [];
let passageRecordedBlob = null;
let passageRecordedAudioUrl = null;
let passageActiveRecognition = null;
let passageRecognizedTranscript = '';
let passageRecordingTimerInterval = null;
let passageRecordingSeconds = 0;

// YouTube Player Instance & Polling
let ytPlayer = null;
// đang xem video thì không tính là máy bỏ treo (presence.js)
window.htMediaPlaying = () => {
  try { return ytPlayer?.getPlayerState?.() === 1; } catch { return false; }
};
let isPlayerReady = false;
let playbackWatcher = null;
let isSentencePlaying = false;
let lastPausedSentenceIdx = -1;
let activeHanziWriter = null;
let hasRecordedCompletionForCurrentSession = false;

// Built-in Fallback Lessons Data
// Built-in 8 Lessons from Excel + YouTube
const DEFAULT_LESSONS = DICTATION_LESSONS;

// Helper: Normalize String for comparison
function cleanStr(s) {
  if (!s) return '';
  return s.toString().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // Remove accents if pinyin
    .replace(/[，。？！, .?!'’"“”：:]/g, "")
    .trim();
}

// Helper: Extract speaker prefix (e.g. "妈妈：" or "gǒu （ nǚ ） ：" or "Chó (nữ):" or "A:")
function parseSpeakerAndText(text) {
  if (!text) return { speaker: '', text: '' };
  const str = text.trim();
  // Match các dạng dấu 2 chấm: ASCII :, full-width ：, middle dot ·, và khoảng trắng đặc biệt
  const match = str.match(/^([^\uff1a:\n]{1,35})[\uff1a:]\s*(.+)$/s);
  if (match) {
    const spk = match[1].trim();
    const txt = match[2].trim();
    // Chỉ nhận dạng speaker nếu phần trước dấu : ngắn hợp lý (không phải cả câu)
    if (spk.length >= 1 && spk.length <= 30 && txt.length > 0) {
      return { speaker: spk, text: txt };
    }
  }
  return { speaker: '', text: str };
}

// Helper: Extract speaker and clean content for a sentence across Hanzi, Pinyin, and Vietnamese Meaning
function getSentenceDisplayInfo(sent) {
  if (!sent) return { speaker: '', rawHanzi: '', rawPinyin: '', rawMeaning: '', cleanHanzi: '', cleanPinyin: '', cleanMeaning: '' };
  const parsedHanzi = parseSpeakerAndText(sent.hanzi);
  const parsedPinyin = parseSpeakerAndText(sent.pinyin);
  const parsedMeaning = parseSpeakerAndText(sent.meaning);

  const speaker = parsedHanzi.speaker || parsedMeaning.speaker || parsedPinyin.speaker || '';
  let cleanHanzi = parsedHanzi.text || sent.hanzi || '';
  let cleanPinyin = parsedPinyin.text || sent.pinyin || '';
  let cleanMeaning = parsedMeaning.text || sent.meaning || '';

  // Bỏ các chú thích hành động/âm thanh trong ngoặc đơn nếu có (như （大哭）, (Khóc), （独白）) và dấu chấm lửng
  const hanziWithoutBracket = cleanHanzi.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[……\.]{2,}/g, '').trim();
  if (hanziWithoutBracket.length > 0) {
    cleanHanzi = hanziWithoutBracket;
    cleanPinyin = cleanPinyin.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[……\.]{2,}/g, '').trim();
    cleanMeaning = cleanMeaning.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[……\.]{2,}/g, '').trim();
  }

  return {
    speaker,
    rawHanzi: sent.hanzi || '',
    rawPinyin: sent.pinyin || '',
    rawMeaning: sent.meaning || '',
    cleanHanzi,
    cleanPinyin,
    cleanMeaning
  };
}

// Videos in another language keep the words actually spoken; the hanzi is then a translation
function spokenOriginal(sent) {
  const original = String(sent?.original || '').trim();
  return original && original !== sent.hanzi ? original : '';
}

function showOriginalWords(boxId, sent, hidden = false) {
  const box = document.getElementById(boxId);
  if (!box) return;
  const original = spokenOriginal(sent);
  // in a Vietnamese video the original is the meaning line itself
  const show = !!original && original !== sent.meaning && !hidden;
  box.style.display = show ? '' : 'none';
  box.querySelector('.original-text').textContent = show ? original : '';
}

// Toast notification
function showToast(msg, isError = false) {
  let toast = document.getElementById('dict-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'dict-toast';
    // pointer-events: the faded-out toast stays in the page and must not swallow clicks
    toast.style.cssText = 'position: fixed; bottom: 24px; right: 24px; max-width: min(460px, calc(100vw - 48px)); padding: 14px 22px; border-radius: 12px; font-weight: 700; font-size: 0.95rem; z-index: 999999; box-shadow: 0 10px 30px rgba(0,0,0,0.4); display: flex; align-items: center; gap: 10px; transition: all 0.3s ease; pointer-events: none;';
    document.body.appendChild(toast);
  }
  toast.style.background = isError ? '#b91c1c' : '#047857';
  toast.style.color = '#ffffff';
  toast.innerHTML = `<i class="fa-solid ${isError ? 'fa-triangle-exclamation' : 'fa-circle-check'}"></i> <span>${msg}</span>`;
  toast.style.opacity = '1';
  toast.style.transform = 'translateY(0)';
  clearTimeout(window._dictToastTimer);
  window._dictToastTimer = setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
  }, Math.max(2500, String(msg).length * 45)); // long messages stay long enough to read
}

let activeSpeakChineseSessionId = 0;
let currentSpeakChineseAudio = null;

// Audio Player: Baidu TTS with Google TTS & Web Speech fallback
function speakChinese(text) {
  if (!text) return;
  const clean = text.replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s，。！？、…]/g, '').trim();
  if (!clean) return;

  activeSpeakChineseSessionId++;
  const sessionId = activeSpeakChineseSessionId;

  if (currentSpeakChineseAudio) {
    try {
      currentSpeakChineseAudio.pause();
      currentSpeakChineseAudio.currentTime = 0;
      currentSpeakChineseAudio.src = '';
    } catch (e) {}
    currentSpeakChineseAudio = null;
  }
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  }

  function useWebSpeech() {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}

    setTimeout(() => {
      if (sessionId !== activeSpeakChineseSessionId) return;
      try {
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = 'zh-CN';
        u.rate = 0.82;
        u.pitch = 1.05;
        const voices = window.speechSynthesis.getVoices();
        const mandarinVoice = voices.find(v =>
          v.lang.toLowerCase().startsWith('zh') ||
          v.name.toLowerCase().includes('chinese') ||
          v.name.toLowerCase().includes('mandarin')
        );
        if (mandarinVoice) u.voice = mandarinVoice;
        window.speechSynthesis.speak(u);
      } catch (err) {}
    }, 60);
  }

  // Try backend TTS first, fallback to Web Speech
  const audioUrl = `/api/tts?text=${encodeURIComponent(clean)}&voice=baidu-female&speed=3&_t=${Date.now()}`;
  const audio = new Audio(audioUrl);
  currentSpeakChineseAudio = audio;
  audio.playbackRate = 0.9;

  audio.onended = () => {
    if (currentSpeakChineseAudio === audio) currentSpeakChineseAudio = null;
  };
  audio.onerror = () => {
    if (sessionId !== activeSpeakChineseSessionId) return;
    currentSpeakChineseAudio = null;
    useWebSpeech();
  };
  audio.play().catch(e => {
    if (sessionId !== activeSpeakChineseSessionId) return;
    currentSpeakChineseAudio = null;
    useWebSpeech();
  });
}

// Convenience: speak the current lesson's sentence (used by inline onclick in HTML)
function speakCurrentSentence() {
  const sent = currentLesson?.sentences?.[currentSentenceIdx];
  if (sent) {
    const info = getSentenceDisplayInfo(sent);
    speakChinese(info.cleanHanzi);
  } else {
    showToast('Vui lòng chọn một bài học trước!', true);
  }
}

// ==========================================
// YOUTUBE PLAYER API INITIALIZATION
// ==========================================

function initYouTubeAPI() {
  if (window.YT && window.YT.Player) {
    return;
  }
  const tag = document.createElement('script');
  tag.src = "https://www.youtube.com/iframe_api";
  const firstScriptTag = document.getElementsByTagName('script')[0];
  firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
}

window.onYouTubeIframeAPIReady = function () {
  console.log("YouTube IFrame API Ready");
};

function setupPlayerForVideo(youtubeId) {
  if (ytPlayer && ytPlayer.destroy) {
    try { ytPlayer.destroy(); } catch (e) { console.warn(e); }
  }

  isPlayerReady = false;

  // Local Video Fallback (for videos with local MP4, e.g. jC1pJrrL5Tc or mKR73TvQuTo)
  const localVideoUrl = currentLesson?.localVideo || (youtubeId === 'jC1pJrrL5Tc' || youtubeId === 'mKR73TvQuTo' ? `/videos/${youtubeId}.mp4` : null);
  if (localVideoUrl) {
    const embedContainer = document.getElementById('yt-video-embed');
    if (embedContainer) {
      embedContainer.innerHTML = `
        <video id="html5-video-player" src="${localVideoUrl}" playsinline controls style="width: 100%; height: 100%; object-fit: contain; background: #000; border-radius: 16px;"></video>
      `;
      const vidEl = document.getElementById('html5-video-player');

      ytPlayer = {
        isHtml5: true,
        seekTo: (sec) => {
          if (vidEl) vidEl.currentTime = sec;
        },
        playVideo: () => {
          if (vidEl) vidEl.play().catch(e => console.warn(e));
        },
        pauseVideo: () => {
          if (vidEl) vidEl.pause();
        },
        getCurrentTime: () => {
          return vidEl ? vidEl.currentTime : 0;
        },
        setPlaybackRate: (rate) => {
          if (vidEl) vidEl.playbackRate = rate;
        },
        getPlayerState: () => {
          if (!vidEl) return 2;
          return vidEl.paused ? 2 : 1;
        },
        destroy: () => {
          if (vidEl) vidEl.pause();
          if (embedContainer) embedContainer.innerHTML = '';
        }
      };

      vidEl.playbackRate = currentSpeed;
      vidEl.onplay = () => startPlaybackWatcher();
      vidEl.onpause = () => stopPlaybackWatcher();
      vidEl.onended = () => {
        stopPlaybackWatcher();
        handleLessonVideoEnded();
      };

      const onReadyHandler = () => {
        isPlayerReady = true;
        console.log("HTML5 Video Player is Ready.");
        playCurrentSentence();
      };

      if (vidEl.readyState >= 1) {
        onReadyHandler();
      } else {
        vidEl.onloadedmetadata = onReadyHandler;
      }
      isPlayerReady = true;
      return;
    }
  }

  ytPlayer = new YT.Player('yt-video-embed', {
    videoId: youtubeId,
    playerVars: {
      autoplay: 0,
      controls: 1,
      rel: 0,
      modestbranding: 1,
      fs: 1,
      playsinline: 1,
      enablejsapi: 1,
      origin: window.location.origin
    },
    events: {
      onReady: (event) => {
        isPlayerReady = true;
        ytPlayer.setPlaybackRate(currentSpeed);
        console.log("YouTube Player is Ready.");
        // Play the first sentence on load
        playCurrentSentence();
      },
      onStateChange: (event) => {
        // YT.PlayerState.PLAYING = 1
        if (event.data === 1) {
          startPlaybackWatcher();
        } else {
          stopPlaybackWatcher();
        }
        // YT.PlayerState.ENDED = 0
        if (event.data === 0 || (window.YT && window.YT.PlayerState && event.data === window.YT.PlayerState.ENDED)) {
          handleLessonVideoEnded();
        }
      }
    }
  });
}

function startPlaybackWatcher() {
  stopPlaybackWatcher();

  function updateFrame() {
    if (ytPlayer && ytPlayer.getCurrentTime && currentLesson && currentLesson.sentences && currentLesson.sentences.length > 0) {
      try {
        const curTime = ytPlayer.getCurrentTime();
        const now = Date.now();

        // 0. Khi đang seek: Chờ YouTube hoàn tất tua về mốc startTime, không để curTime cũ gây nhảy câu
        if (isSeekingSentence) {
          const targetSent = currentLesson.sentences[seekTargetSentenceIdx];
          if (targetSent) {
            const hasLanded = (curTime >= targetSent.startTime - 0.25 && curTime < targetSent.endTime);
            if (hasLanded || now >= seekUnlockTime) {
              isSeekingSentence = false;
            } else {
              // Vẫn đang trong quá trình tua: Tiếp tục chờ, tuyệt đối không auto-sync hay auto-pause
              if (ytPlayer && ytPlayer.getPlayerState) {
                const state = ytPlayer.getPlayerState();
                if (state === 1 || (window.YT && window.YT.PlayerState && (state === YT.PlayerState.BUFFERING || state === YT.PlayerState.UNSTARTED))) {
                  playbackWatcher = requestAnimationFrame(updateFrame);
                  return;
                }
              }
              playbackWatcher = null;
              return;
            }
          } else {
            isSeekingSentence = false;
          }
        }

        const isPassageMode = (currentMode === 'shadowing' && shadowSubMode === 'passage');

        // 1. Chỉ auto-sync câu khi chạy liên tục (autoPauseEnabled = false hoặc chế độ cả đoạn passage)
        // Khi đang ở chế độ luyện từng câu (Chép chính tả / Shadowing từng câu), giữ cố định câu đang luyện, không nhảy loạn!
        if (!autoPauseEnabled || isPassageMode) {
          let activeIdx = currentLesson.sentences.findIndex(s => curTime >= s.startTime - 0.05 && curTime < s.endTime);
          if (activeIdx === -1) {
            const nextIdx = currentLesson.sentences.findIndex(s => s.startTime > curTime);
            if (nextIdx > 0 && curTime >= currentLesson.sentences[nextIdx - 1].endTime) {
              activeIdx = nextIdx - 1;
            } else if (nextIdx === -1 && curTime >= currentLesson.sentences[currentLesson.sentences.length - 1].startTime) {
              activeIdx = currentLesson.sentences.length - 1;
            }
          }

          if (activeIdx !== -1 && activeIdx !== currentSentenceIdx) {
            currentSentenceIdx = activeIdx;
            lastPausedSentenceIdx = -1;
            renderCurrentSentence();
          }
        }

        // 2. Highlight transcript and passage
        updateSubtitleHighlight(curTime);
        updateShadowPassageHighlight(curTime);

        // 3. Real-time Dubbing Karaoke & Pacing
        if (currentMode === 'dubbing' && (dubbingVideoSyncPlaying || dubbingPreviewPlaying)) {
          updateDubbingKaraoke(curTime);
        }

        // 4. Tự động dừng ở cuối mỗi câu (kể cả khi bấm Nghe Lại nhiều lần)
        if ((autoPauseEnabled || replayOnceMode) && !isPassageMode && currentLesson.sentences[currentSentenceIdx]) {
          const curSent = currentLesson.sentences[currentSentenceIdx];
          if (curTime >= curSent.endTime + 0.02 && lastPausedSentenceIdx !== currentSentenceIdx) {
            ytPlayer.pauseVideo();
            replayOnceMode = false;
            lastPausedSentenceIdx = currentSentenceIdx;
            isSentencePlaying = false;
            stopPlaybackWatcher();
            if (getPartEndTime(currentLesson) !== null && currentSentenceIdx === currentLesson.sentences.length - 1) {
              partEndPaused = true;
              handleLessonVideoEnded();
            }
            return;
          }
        }

        // 5. Dubbing recording auto-stop when reaching sentence end
        if (dubbingVideoSyncPlaying && currentLesson.sentences[currentSentenceIdx]) {
          const curSent = currentLesson.sentences[currentSentenceIdx];
          if (curTime >= curSent.endTime) {
            stopRecordingAudio();
            return;
          }
        }

        // 6. Dubbing preview auto-stop when reaching sentence end
        if (dubbingPreviewPlaying && currentLesson.sentences[currentSentenceIdx]) {
          const curSent = currentLesson.sentences[currentSentenceIdx];
          if (curTime >= curSent.endTime) {
            stopDubbingPreview();
            return;
          }
        }

        // 6b. Một phần của video dài: đoạn phía sau thuộc phần kế tiếp nên dừng ở cuối phần
        const partEnd = getPartEndTime(currentLesson);
        if (partEnd !== null && !partEndPaused && curTime >= partEnd + 0.02 && curTime < partEnd + 1.5) {
          partEndPaused = true;
          ytPlayer.pauseVideo();
          replayOnceMode = false;
          isSentencePlaying = false;
          stopPlaybackWatcher();
          handleLessonVideoEnded();
          return;
        }

        // 7. Auto record completion when video reaches near the end (>= duration - 0.6s)
        if (partEnd === null && ytPlayer && ytPlayer.getDuration && typeof ytPlayer.getDuration === 'function') {
          const dur = ytPlayer.getDuration();
          if (dur > 0 && curTime >= dur - 0.6) {
            handleLessonVideoEnded();
          }
        }

      } catch (e) {
        console.warn("Watcher frame error:", e);
      }
    }

    if (ytPlayer && ytPlayer.getPlayerState) {
      const state = ytPlayer.getPlayerState();
      if (state === 1 || (window.YT && window.YT.PlayerState && state === YT.PlayerState.BUFFERING)) {
        playbackWatcher = requestAnimationFrame(updateFrame);
        return;
      }
    }
    playbackWatcher = null;
  }

  playbackWatcher = requestAnimationFrame(updateFrame);
}

function stopPlaybackWatcher() {
  if (playbackWatcher) {
    if (typeof playbackWatcher === 'number') {
      cancelAnimationFrame(playbackWatcher);
    } else {
      clearInterval(playbackWatcher);
    }
    playbackWatcher = null;
  }
}

function playCurrentSentence() {
  replayOnceMode = false;
  if (!currentLesson || !currentLesson.sentences || !currentLesson.sentences[currentSentenceIdx]) return;
  const sentence = currentLesson.sentences[currentSentenceIdx];
  if (ytPlayer && ytPlayer.seekTo) {
    // 1. Reset pause guard để câu nghe lại luôn tự dừng chính xác ở cuối câu
    lastPausedSentenceIdx = -1;
    partEndPaused = false;

    // 2. Kích hoạt cờ khóa tua để tránh xung đột dữ liệu thời gian cũ khi YouTube tua lại
    isSeekingSentence = true;
    seekTargetSentenceIdx = currentSentenceIdx;
    seekUnlockTime = Date.now() + 500;

    // Lùi nhẹ 0.05s để không bao giờ bị nuốt phụ âm đầu
    const targetSeek = Math.max(0, sentence.startTime - 0.05);
    ytPlayer.seekTo(targetSeek, true);
    ytPlayer.setPlaybackRate(currentSpeed);
    ytPlayer.playVideo();
    isSentencePlaying = true;
    startPlaybackWatcher();
  }
}

function replaySnippet() {
  playCurrentSentence();
  replayOnceMode = true;
  showToast("Đang phát lại câu hiện tại 🔁");
}

function setPlaybackSpeed(rate) {
  currentSpeed = parseFloat(rate) || 1.0;
  if (ytPlayer && ytPlayer.setPlaybackRate) {
    ytPlayer.setPlaybackRate(currentSpeed);
  }
  document.querySelectorAll('.speed-pill').forEach(btn => {
    btn.classList.toggle('active', parseFloat(btn.dataset.speed) === currentSpeed);
  });
  showToast(`Tốc độ phát: ${currentSpeed}x`);
}

function updateAutoPauseButton() {
  const btn = document.getElementById('toggle-autopause-btn');
  if (btn) {
    btn.classList.toggle('active', autoPauseEnabled);
    btn.innerHTML = autoPauseEnabled
      ? '<i class="fa-solid fa-pause"></i> <span>Tự Dừng Câu: BẬT</span>'
      : '<i class="fa-solid fa-play"></i> <span>Tự Dừng Câu: TẮT</span>';
  }
}

// Mặc định theo chế độ: Shadowing = video chạy liên tục, câu hiển thị tự chạy theo video;
// Nghe chép / Lồng tiếng = dừng ở cuối mỗi câu để người học gõ/ghi âm.
function applyAutoPauseDefaultForMode(mode) {
  autoPauseEnabled = mode !== 'shadowing';
  replayOnceMode = false;
  updateAutoPauseButton();
}

function toggleAutoPause() {
  autoPauseEnabled = !autoPauseEnabled;
  updateAutoPauseButton();
  showToast(autoPauseEnabled ? "Đã BẬT tự động dừng ở cuối mỗi câu" : "Đã TẮT tự động dừng (Video chạy liên tục)");
}

function toggleVideoBlur() {
  isVideoBlurred = !isVideoBlurred;
  const wrapper = document.getElementById('yt-video-embed');
  const btn = document.getElementById('toggle-blur-btn');
  if (wrapper) {
    wrapper.style.filter = isVideoBlurred ? 'blur(16px)' : 'none';
  }
  if (btn) {
    btn.classList.toggle('active', isVideoBlurred);
    btn.innerHTML = isVideoBlurred
      ? '<i class="fa-solid fa-eye-slash"></i> <span>Làm Mờ Video: BẬT</span>'
      : '<i class="fa-solid fa-eye"></i> <span>Làm Mờ Video: TẮT</span>';
  }
  showToast(isVideoBlurred ? "Đã làm mờ video để tập trung luyện nghe" : "Đã hiển thị lại video rõ nét");
}

// ==========================================
// WORKSPACE & 3 MODES INTERACTIVE LOGIC
// ==========================================

function toggleHideVideo(checked) {
  isVideoHidden = !!checked;
  const curtain = document.getElementById('yt-video-curtain');
  if (curtain) {
    curtain.style.display = isVideoHidden ? 'flex' : 'none';
  }
  showToast(isVideoHidden ? "Đã bật chế độ luyện nghe (Ẩn màn hình video)" : "Đã hiển thị lại video");
}

function toggleShadowPinyin(checked) {
  shadowHidePinyin = !!checked;
  renderShadowingPanel(currentLesson?.sentences?.[currentSentenceIdx]);
}

function toggleShadowHanzi(checked) {
  shadowHideHanzi = !!checked;
  renderShadowingPanel(currentLesson?.sentences?.[currentSentenceIdx]);
}

function toggleShadowMeaning(checked) {
  shadowHideMeaning = !!checked;
  renderShadowingPanel(currentLesson?.sentences?.[currentSentenceIdx]);
}

function toggleTranscriptPinyin(checked) {
  transcriptHidePinyin = !!checked;
  renderTranscriptList();
}

function toggleTranscriptMeaning(checked) {
  transcriptHideMeaning = !!checked;
  renderTranscriptList();
}

function selectDubRole(role) {
  selectedDubRole = role;
  const roleDisplay = document.getElementById('dubbing-role-display');
  if (roleDisplay) {
    const map = {
      'role_a': 'Nhân vật A (Chính)',
      'role_b': 'Nhân vật B (Đối thoại)',
      'all': 'Tất cả nhân vật'
    };
    roleDisplay.textContent = map[role] || 'Nhân vật A';
  }
}

function toggleSideCard(cardId) {
  const card = document.getElementById(cardId);
  if (card) {
    card.classList.toggle('collapsed');
  }
}

function renderLessonVocabNotes() {
  const container = document.getElementById('lesson-vocab-notes-list');
  if (!container || !currentLesson) return;

  container.innerHTML = '';
  const items = [];

  // 1. Parse currentLesson.note if present
  if (currentLesson.note && currentLesson.note.trim()) {
    const lines = currentLesson.note.split('\n').map(l => l.trim()).filter(Boolean);
    lines.forEach(line => {
      const cleanLine = line.replace(/^[-*•]\s*/, '').trim();
      const match = cleanLine.match(/^([^\(:\-]+)(?:\s*\(([^)]+)\))?\s*[:\-–]\s*(.+)$/);
      if (match) {
        items.push({
          word: match[1].trim(),
          pinyin: match[2] ? match[2].trim() : '',
          meaning: match[3].trim()
        });
      } else {
        items.push({
          word: cleanLine.slice(0, 8),
          pinyin: '',
          meaning: cleanLine
        });
      }
    });
  }

  // 2. If no items from note, aggregate unique keywords from sentences
  if (items.length === 0 && currentLesson.sentences) {
    const seen = new Set();
    currentLesson.sentences.forEach(s => {
      if (Array.isArray(s.keywords)) {
        s.keywords.forEach(kw => {
          const kClean = kw.trim();
          if (kClean && !seen.has(kClean)) {
            seen.add(kClean);
            items.push({
              word: kClean,
              pinyin: '',
              meaning: `Trích xuất từ câu: "${s.meaning}"`
            });
          }
        });
      }
    });
  }

  if (items.length === 0) {
    container.innerHTML = `
      <div style="padding: 14px; text-align: center; color: var(--text-muted); font-size: 0.85rem;">
        <i class="fa-solid fa-circle-info"></i> Video này tập trung vào phản xạ luyện nghe khẩu ngữ trực tiếp.
      </div>
    `;
    return;
  }

  items.forEach(item => {
    const row = document.createElement('div');
    row.className = 'vocab-item-row';
    const escapedWord = item.word.replace(/'/g, "\\'");
    row.innerHTML = `
      <div class="vocab-item-main">
        <div class="vocab-item-header">
          <span class="vocab-item-hanzi">${item.word}</span>
          ${item.pinyin ? `<span class="vocab-item-pinyin">${item.pinyin}</span>` : ''}
        </div>
        <div class="vocab-item-meaning">${item.meaning}</div>
      </div>
      <div class="vocab-item-actions">
        <button class="btn-vocab-tool" onclick="window.speakChinese('${escapedWord}')" title="Nghe phát âm chuẩn">
          <i class="fa-solid fa-volume-high"></i>
        </button>
        <button class="btn-vocab-tool" onclick="window.saveVocabWordToNotebook('${escapedWord}', '${(item.pinyin||'').replace(/'/g, "\\'")}', '${(item.meaning||'').replace(/'/g, "\\'")}')" title="Thêm vào Sổ tay từ vựng / Flashcard">
          <i class="fa-solid fa-bookmark" style="color: #fbbf24;"></i>
        </button>
      </div>
    `;
    container.appendChild(row);
  });
}

function saveVocabWordToNotebook(word, pinyin, meaning) {
  if (!word) return;
  try {
    const email = getCurrentUserEmail();
    const storageKey = `my_saved_flashcards_${email}`;
    let saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!saved.some(item => item.word === word)) {
      saved.push({
        word: word,
        pinyin: pinyin || '',
        meaning: meaning || '',
        hskLevel: currentLesson?.levelText || 'Từ Vựng Video',
        addedAt: new Date().toISOString()
      });
      localStorage.setItem(storageKey, JSON.stringify(saved));
      showToast(`⭐ Đã thêm "${word}" vào Sổ tay từ vựng cá nhân!`);
    } else {
      showToast(`Từ "${word}" đã có trong Sổ tay từ vựng của bạn!`);
    }
  } catch (e) {
    showToast(`⭐ Đã thêm "${word}" vào sổ từ vựng!`);
  }
}

function loadLessonNotes() {
  if (!currentLesson) return;
  const email = getCurrentUserEmail();
  const storageKey = `video_notes_${currentLesson.id}_${email}`;
  const textarea = document.getElementById('lesson-notes-textarea');
  if (textarea) {
    textarea.value = localStorage.getItem(storageKey) || '';
  }
  const statusEl = document.getElementById('notes-save-status');
  if (statusEl) {
    statusEl.innerHTML = '<i class="fa-solid fa-cloud-check"></i> Đã tự động lưu';
  }
  renderLessonVocabNotes();
}

function handleNotesInput(val) {
  if (!currentLesson) return;
  const email = getCurrentUserEmail();
  const storageKey = `video_notes_${currentLesson.id}_${email}`;
  localStorage.setItem(storageKey, val);
  const statusEl = document.getElementById('notes-save-status');
  if (statusEl) {
    statusEl.innerHTML = '<i class="fa-solid fa-cloud-check"></i> Đã tự động lưu';
  }
}

function clearCurrentNotes() {
  if (!currentLesson) return;
  if (confirm('Bạn có chắc muốn xóa ghi chú cá nhân của video này không?')) {
    const email = getCurrentUserEmail();
    const storageKey = `video_notes_${currentLesson.id}_${email}`;
    localStorage.removeItem(storageKey);
    const textarea = document.getElementById('lesson-notes-textarea');
    if (textarea) textarea.value = '';
    showToast('Đã xóa ghi chú của bài học!');
  }
}

function switchMode(mode) {
  currentMode = mode || 'dictation';
  applyAutoPauseDefaultForMode(currentMode);
  document.querySelectorAll('.mode-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === currentMode);
  });

  const shadowingWrap = document.getElementById('mode-panel-shadowing');
  const dictationWrap = document.getElementById('mode-panel-dictation');
  const dubbingWrap = document.getElementById('mode-panel-dubbing');

  if (shadowingWrap) shadowingWrap.style.display = (currentMode === 'shadowing') ? 'block' : 'none';
  if (dictationWrap) dictationWrap.style.display = (currentMode === 'dictation') ? 'block' : 'none';
  if (dubbingWrap) dubbingWrap.style.display = (currentMode === 'dubbing') ? 'block' : 'none';

  renderCurrentSentence();
}

function renderCurrentSentence() {
  if (!currentLesson || !currentLesson.sentences[currentSentenceIdx]) return;
  const sent = currentLesson.sentences[currentSentenceIdx];
  const total = currentLesson.sentences.length;

  // Title & Level badge in workspace top bar
  const titleEl = document.getElementById('workspace-lesson-title');
  const levelEl = document.getElementById('workspace-lesson-level-badge');
  if (titleEl) titleEl.textContent = currentLesson.title || 'Bài học';
  if (levelEl) {
    levelEl.textContent = currentLesson.levelText || `HSK ${currentLesson.level || 1}`;
    levelEl.className = `level-badge level-${currentLesson.level || 1}`;
  }

  // Render mode-specific contents
  if (currentMode === 'shadowing') {
    renderShadowingPanel(sent);
  } else if (currentMode === 'dictation') {
    renderDictationPanel(sent);
  } else if (currentMode === 'dubbing') {
    renderDubbingPanel(sent);
  }

  // Render Columns
  renderTranscriptList();
  loadLessonNotes();
  updateTimingDisplay();
}

function renderShadowingPanel(sent) {
  if (!sent) return;
  const info = getSentenceDisplayInfo(sent);

  const speakerBadgeWrap = document.getElementById('shadow-speaker-badge-wrap');
  const speakerBadge = document.getElementById('shadow-speaker-badge');
  // Ẩn badge nhân vật trong shadowing - không cần hiển thị tên người nói
  if (speakerBadgeWrap) {
    speakerBadgeWrap.style.display = 'none';
  }

  const pinyinEl = document.getElementById('shadow-pinyin-display');
  const hanziEl = document.getElementById('shadow-hanzi-display');
  const meaningEl = document.getElementById('shadow-meaning-display');

  if (pinyinEl) {
    pinyinEl.textContent = shadowHidePinyin ? '• • • • • • • • •' : info.cleanPinyin;
    pinyinEl.style.opacity = shadowHidePinyin ? '0.4' : '1';
  }

  if (hanziEl) {
    if (shadowHideHanzi) {
      hanziEl.innerHTML = '<span style="color: var(--text-muted); letter-spacing: 0.1em;">[ Ẩn chữ Hán - Luyện nghe nói ]</span>';
    } else {
      // Chỉ hiển thị phần text của câu (bỏ prefix nhân vật nếu có)
      hanziEl.innerHTML = renderClickableHanziSpans(info.cleanHanzi);
    }
  }

  if (meaningEl) {
    meaningEl.textContent = shadowHideMeaning ? '[ Đã ẩn nghĩa tiếng Việt ]' : info.cleanMeaning;
    meaningEl.style.opacity = shadowHideMeaning ? '0.4' : '1';
  }
  // the original words give the meaning away, so they are hidden together with it
  showOriginalWords('shadow-original-display', sent, shadowHideMeaning);

  // Reset Assessment Card khi chuyển sang câu mới
  const assessmentCard = document.getElementById('shadow-assessment-card');
  if (assessmentCard) {
    assessmentCard.style.display = 'none';
    // Xóa nút Câu tiếp cũ nếu có
    const oldNextBtn = document.getElementById('shadow-assessment-next-wrap');
    if (oldNextBtn) oldNextBtn.remove();
  }
}

// Sub-mode Switcher stub (giữ lại để tương thích nếu có lời gọi ngoài)
function setShadowSubMode(mode) {
  shadowSubMode = 'sentence';
  renderCurrentSentence();
}

function toggleShadowPassagePinyin(checked) {
  shadowPassageHidePinyin = checked;
  renderShadowPassageList();
}

function toggleShadowPassageMeaning(checked) {
  shadowPassageHideMeaning = checked;
  renderShadowPassageList();
}

function renderShadowPassageList() {
  const container = document.getElementById('shadow-full-passage-list');
  if (!container || !currentLesson || !currentLesson.sentences) return;

  container.innerHTML = '';
  currentLesson.sentences.forEach((s, idx) => {
    const info = getSentenceDisplayInfo(s);
    const isActive = idx === currentSentenceIdx;

    const row = document.createElement('div');
    row.className = `passage-dialogue-row ${isActive ? 'active' : ''}`;
    row.id = `passage-row-${idx}`;

    const speakerHtml = info.speaker
      ? `<span class="passage-speaker-pill">${info.speaker}</span>`
      : `<span class="passage-speaker-pill" style="background: rgba(56,189,248,0.2); color:#38bdf8; border-color: rgba(56,189,248,0.4);">#${idx + 1}</span>`;

    const pinyinHtml = shadowPassageHidePinyin ? '' : `<div class="passage-pinyin-line">${info.cleanPinyin}</div>`;
    const meaningHtml = shadowPassageHideMeaning ? '' : `<div class="passage-meaning-line">${info.cleanMeaning}</div>`;

    row.innerHTML = `
      <div class="passage-speaker-col">
        ${speakerHtml}
      </div>
      <div class="passage-text-col">
        <div class="passage-hanzi-line">${renderClickableHanziSpans(info.cleanHanzi)}</div>
        ${pinyinHtml}
        ${meaningHtml}
      </div>
    `;

    row.addEventListener('click', () => {
      currentSentenceIdx = idx;
      lastPausedSentenceIdx = -1;
      renderCurrentSentence();
      playCurrentSentence();
    });

    container.appendChild(row);
  });
}

function updateShadowPassageHighlight(curTime) {
  if (!currentLesson || !currentLesson.sentences) return;
  const rows = document.querySelectorAll('.passage-dialogue-row');
  const container = document.getElementById('shadow-full-passage-list');
  let activeIdx = -1;
  currentLesson.sentences.forEach((s, idx) => {
    if (curTime >= s.startTime && curTime <= s.endTime) {
      rows[idx]?.classList.add('active');
      activeIdx = idx;
    } else {
      rows[idx]?.classList.remove('active');
    }
  });

  if (activeIdx !== -1 && container) {
    const activeRow = document.getElementById(`passage-row-${activeIdx}`);
    if (activeRow) {
      const relativeTop = activeRow.offsetTop - (container.clientHeight / 2) + (activeRow.offsetHeight / 2);
      container.scrollTo({ top: Math.max(0, relativeTop), behavior: 'smooth' });
    }
  }
}

function playFullPassage() {
  if (!currentLesson || !currentLesson.sentences || currentLesson.sentences.length === 0) return;
  const firstSent = currentLesson.sentences[0];
  if (ytPlayer && ytPlayer.seekTo) {
    partEndPaused = false;
    ytPlayer.seekTo(firstSent.startTime, true);
    ytPlayer.setPlaybackRate(currentSpeed);
    ytPlayer.playVideo();
    isSentencePlaying = true;
    startPlaybackWatcher();
    showToast("▶️ Đang phát video toàn bộ bài học!");
  }
}

async function togglePassageRecording() {
  if (isPassageRecording) {
    stopPassageRecording();
  } else {
    startPassageRecording();
  }
}

async function startPassageRecording() {
  if (isPassageRecording) return;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });

    passageAudioChunks = [];
    let options = {};
    if (typeof MediaRecorder !== 'undefined') {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        options = { mimeType: 'audio/webm;codecs=opus' };
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        options = { mimeType: 'audio/mp4' };
      }
    }

    passageMediaRecorder = new MediaRecorder(stream, options);
    passageMediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        passageAudioChunks.push(e.data);
      }
    };

    passageMediaRecorder.onstop = () => {
      if (passageAudioChunks.length > 0) {
        const mime = passageMediaRecorder.mimeType || 'audio/webm';
        passageRecordedBlob = new Blob(passageAudioChunks, { type: mime });
        if (passageRecordedAudioUrl) {
          try { URL.revokeObjectURL(passageRecordedAudioUrl); } catch (e) { }
        }
        passageRecordedAudioUrl = URL.createObjectURL(passageRecordedBlob);
      }
      stream.getTracks().forEach(t => t.stop());
    };

    passageMediaRecorder.start(100);
    isPassageRecording = true;
    passageRecognizedTranscript = '';

    if (SpeechRecognition) {
      try {
        const rec = new SpeechRecognition();
        rec.lang = 'zh-CN';
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 3;

        rec.onresult = (event) => {
          let str = '';
          for (let i = 0; i < event.results.length; i++) {
            str += event.results[i][0].transcript;
          }
          passageRecognizedTranscript = str;
        };

        rec.onerror = (err) => {
          console.warn('Passage SpeechRecognition error:', err);
        };

        rec.onend = () => {
          passageActiveRecognition = null;
        };

        passageActiveRecognition = rec;
        rec.start();
      } catch (e) { }
    }

    // UI
    const micBtn = document.getElementById('btn-passage-mic');
    if (micBtn) micBtn.classList.add('recording');
    const liveBar = document.getElementById('shadow-passage-recording-live-bar');
    const timerEl = document.getElementById('shadow-passage-recording-timer');
    if (liveBar) liveBar.style.display = 'flex';
    if (timerEl) timerEl.textContent = '00:00';

    passageRecordingSeconds = 0;
    clearInterval(passageRecordingTimerInterval);
    passageRecordingTimerInterval = setInterval(() => {
      passageRecordingSeconds++;
      const m = String(Math.floor(passageRecordingSeconds / 60)).padStart(2, '0');
      const s = String(passageRecordingSeconds % 60).padStart(2, '0');
      if (timerEl) timerEl.textContent = `${m}:${s}`;
    }, 1000);

    // Play full passage video simultaneously
    playFullPassage();
    showToast("🔴 Đang ghi âm toàn bài văn... Đọc theo video!");

  } catch (err) {
    console.error('Error passage recording:', err);
    isPassageRecording = false;
    showToast('Vui lòng cấp quyền Micro trên trình duyệt để ghi âm toàn bài!', true);
  }
}

function stopPassageRecording() {
  if (!isPassageRecording) return;
  isPassageRecording = false;
  clearInterval(passageRecordingTimerInterval);

  if (passageMediaRecorder && passageMediaRecorder.state !== 'inactive') {
    try { passageMediaRecorder.stop(); } catch (e) { }
  }

  if (passageActiveRecognition) {
    try { passageActiveRecognition.stop(); } catch (e) { }
    passageActiveRecognition = null;
  }

  const micBtn = document.getElementById('btn-passage-mic');
  if (micBtn) micBtn.classList.remove('recording');
  const liveBar = document.getElementById('shadow-passage-recording-live-bar');
  if (liveBar) liveBar.style.display = 'none';

  setTimeout(() => {
    evaluatePassagePronunciation();
  }, 250);
}

function playPassageRecordingAudio() {
  if (passageRecordedAudioUrl) {
    const audio = new Audio(passageRecordedAudioUrl);
    audio.play().catch(e => console.warn(e));
    showToast("▶️ Đang phát lại toàn bộ bài thu âm của bạn...");
  } else {
    showToast("Chưa có đoạn thu âm toàn bài nào! Bấm Mic để thu âm trước", true);
  }
}

function evaluatePassagePronunciation() {
  if (!currentLesson || !currentLesson.sentences || currentLesson.sentences.length === 0) return;

  const card = document.getElementById('shadow-passage-assessment-card');
  const scoreValEl = document.getElementById('passage-assessment-score-val');
  const verdictEl = document.getElementById('passage-assessment-verdict-text');
  const spokenEl = document.getElementById('passage-assessment-spoken-text');
  const targetEl = document.getElementById('passage-assessment-target-text');

  if (!card) return;

  // Build target passage text
  const targetPassage = currentLesson.sentences
    .map(s => getSentenceDisplayInfo(s).cleanHanzi)
    .join(' ');

  const spoken = (passageRecognizedTranscript || '').trim();

  let similarity = 0;
  if (spoken) {
    similarity = calculateSimilarity(spoken, targetPassage);
  } else {
    // Không có giọng nói được nhận diện -> 0 điểm
    similarity = 0;
  }

  const percent = Math.min(100, Math.max(0, Math.round(similarity * 100)));

  card.style.display = 'block';
  if (scoreValEl) scoreValEl.textContent = `${percent}%`;

  if (verdictEl) {
    if (!spoken) {
      verdictEl.innerHTML = '⚠️ Chưa nhận diện được giọng đọc tiếng Trung. Bạn hãy bấm Mic và đọc to rõ ràng theo bài nhé!';
    } else if (percent >= 85) {
      verdictEl.innerHTML = '🌟 Xuất sắc! Phát âm toàn bài rất lưu loát & tự nhiên!';
      totalScore += 25;
      currentStreak += 3;
    } else if (percent >= 70) {
      verdictEl.innerHTML = '👍 Tốt! Bài đọc của bạn khá hoàn chỉnh.';
      totalScore += 15;
      currentStreak += 1;
    } else {
      verdictEl.innerHTML = '💪 Cần luyện tập thêm độ liền mạch & ngữ điệu!';
    }
  }

  if (spokenEl) {
    spokenEl.textContent = spoken ? `"${spoken}"` : '(Đã ghi âm bài đọc của bạn - Bấm nút "Nghe Lại" để kiểm tra)';
  }

  if (targetEl) {
    targetEl.textContent = targetPassage;
  }

  renderCurrentSentenceHeaderStats();
  showToast(`📊 Điểm tổng thể cả bài: ${percent}%!`);
}

const isPunctuationChar = (c) => !/[\u4e00-\u9fa5\u3400-\u4dbfa-zA-Z0-9]/.test(c);

function renderDictationPanel(sent) {
  if (!sent) return;
  const info = getSentenceDisplayInfo(sent);

  const speakerWrap = document.getElementById('dictation-speaker-wrap');
  if (speakerWrap) speakerWrap.style.display = 'none';

  // Update Sentence Counter Badge (e.g. Câu 1/18)
  const counterBadge = document.getElementById('dictation-counter-badge');
  if (counterBadge && currentLesson && currentLesson.sentences) {
    counterBadge.textContent = `Câu ${currentSentenceIdx + 1}/${currentLesson.sentences.length}`;
  }

  const inputEl = document.getElementById('dictation-user-input');
  if (inputEl) {
    inputEl.value = '';
    inputEl.classList.remove('input-error', 'input-success');
  }

  const feedbackBox = document.getElementById('dictation-feedback-box');
  if (feedbackBox) {
    feedbackBox.style.display = 'none';
    feedbackBox.innerHTML = '';
  }

  const solutionBox = document.getElementById('dictation-solution-box');
  if (solutionBox) solutionBox.style.display = 'none';

  const foreignNote = document.getElementById('dictation-foreign-note');
  if (foreignNote) foreignNote.style.display = spokenOriginal(sent) ? '' : 'none';

  // Reset "HIỆN GỢI Ý MẪU" button to default state
  const hintBtn = document.getElementById('btn-dictation-toggle-hint') || document.querySelector('.btn-orange-hint');
  if (hintBtn) {
    hintBtn.innerHTML = '<i class="fa-regular fa-eye"></i> HIỆN GỢI Ý MẪU';
    hintBtn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
  }

  // Render character slot tiles with eye icon (Bấm từng ô để lật mở gợi ý)
  const tilesContainer = document.getElementById('dictation-char-tiles');
  if (tilesContainer) {
    tilesContainer.innerHTML = '';
    const rawChars = (info.cleanHanzi || '').split('');
    let hanziIndex = 0;

    rawChars.forEach((c, idx) => {
      const tile = document.createElement('div');
      const isPunct = isPunctuationChar(c);

      tile.id = `dict-tile-${idx}`;
      tile.dataset.char = c;
      tile.dataset.idx = idx;
      tile.dataset.isPunct = isPunct ? 'true' : 'false';

      if (isPunct) {
        tile.className = 'dict-tile-box punct';
        tile.textContent = c;
      } else {
        tile.className = 'dict-tile-box pending';
        tile.innerHTML = '<i class="fa-regular fa-eye tile-eye-icon"></i>';
        tile.dataset.hanziIdx = String(hanziIndex);
        tile.dataset.manualFlipped = 'false';
        tile.dataset.flipped = 'false';
        tile.title = 'Bấm để xem gợi ý chữ này';
        tile.onclick = function () {
          window.toggleDictationTileHint(this, c);
        };
        hanziIndex++;
      }

      tilesContainer.appendChild(tile);
    });
  }

  // Render Virtual Character Keyboard ONLY for cleanHanzi (no punctuation)
  renderVirtualKeyboard(info.cleanHanzi);
}

function toggleDictationTileHint(btnEl, char) {
  if (!btnEl) return;
  const isFlipped = btnEl.dataset.manualFlipped === 'true';
  const inputEl = document.getElementById('dictation-user-input');
  const currentVal = inputEl ? inputEl.value : '';

  if (isFlipped) {
    btnEl.dataset.manualFlipped = 'false';
  } else {
    btnEl.dataset.manualFlipped = 'true';
  }

  handleDictationRealtimeInput(currentVal);
}

function renderVirtualKeyboard(cleanHanziText) {
  const vkGrid = document.getElementById('dict-vk-grid');
  if (!vkGrid) return;

  vkGrid.innerHTML = '';

  // Extract Hanzi characters (filtering out punctuation)
  const hanziChars = (cleanHanziText || '').split('').filter(c => !isPunctuationChar(c) && /[\u4e00-\u9fa5a-zA-Z0-9]/.test(c));

  // Shuffled or arranged list of characters
  const displayChars = [...hanziChars];
  displayChars.sort(() => Math.random() - 0.5);

  displayChars.forEach((char, btnIdx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dict-vk-btn';
    btn.textContent = char;
    btn.dataset.char = char;
    btn.dataset.btnIdx = String(btnIdx);
    btn.onclick = (e) => {
      e.preventDefault();
      inputDictationChar(char);
    };
    vkGrid.appendChild(btn);
  });
}

function updateVirtualKeyboardUsage(currentInputVal) {
  const vkGrid = document.getElementById('dict-vk-grid');
  if (!vkGrid) return;

  const buttons = Array.from(vkGrid.querySelectorAll('.dict-vk-btn'));
  const inputChars = (currentInputVal || '').split('').filter(c => !isPunctuationChar(c) && /[\u4e00-\u9fa5a-zA-Z0-9]/.test(c));

  // Count instances of each character currently in input
  const usedCounts = {};
  inputChars.forEach(c => {
    usedCounts[c] = (usedCounts[c] || 0) + 1;
  });

  // Track consumed buttons so matching buttons hide
  const consumedCounts = {};
  buttons.forEach(btn => {
    const char = btn.dataset.char;
    const needed = usedCounts[char] || 0;
    const currentConsumed = consumedCounts[char] || 0;

    if (currentConsumed < needed) {
      btn.classList.add('used');
      consumedCounts[char] = currentConsumed + 1;
    } else {
      btn.classList.remove('used');
    }
  });
}

function inputDictationChar(char) {
  const inputEl = document.getElementById('dictation-user-input');
  if (!inputEl) return;

  inputEl.value += char;
  handleDictationRealtimeInput(inputEl.value);
}

function deleteLastDictationChar() {
  const inputEl = document.getElementById('dictation-user-input');
  if (!inputEl || !inputEl.value) return;

  inputEl.value = inputEl.value.slice(0, -1);
  handleDictationRealtimeInput(inputEl.value);
}

function clearDictationInput() {
  const inputEl = document.getElementById('dictation-user-input');
  if (inputEl) {
    inputEl.value = '';
    handleDictationRealtimeInput('');
  }
}

function handleDictationRealtimeInput(val) {
  if (!currentLesson || !currentLesson.sentences[currentSentenceIdx]) return;
  const sent = currentLesson.sentences[currentSentenceIdx];
  const info = getSentenceDisplayInfo(sent);

  // Extract only Hanzi characters from user input (ignoring punctuation)
  const userHanziChars = (val || '').split('').filter(c => !isPunctuationChar(c) && /[\u4e00-\u9fa5a-zA-Z0-9]/.test(c));

  // Update virtual keyboard visibility so used letters disappear (Duolingo style)
  updateVirtualKeyboardUsage(val);

  const tiles = Array.from(document.querySelectorAll('.dict-tile-box'));
  let correctCount = 0;
  let totalHanziCount = 0;
  let hasWrong = false;

  tiles.forEach(tile => {
    const isPunct = tile.dataset.isPunct === 'true';
    if (isPunct) {
      // Punctuation tile is a fixed separator, stays as punctuation
      tile.className = 'dict-tile-box punct';
      tile.textContent = tile.dataset.char;
      return;
    }

    totalHanziCount++;
    const hIdx = parseInt(tile.dataset.hanziIdx || '0', 10);
    const targetChar = tile.dataset.char;
    const isManual = tile.dataset.manualFlipped === 'true';

    if (hIdx < userHanziChars.length) {
      const userChar = userHanziChars[hIdx];
      if (userChar === targetChar) {
        tile.className = 'dict-tile-box correct';
        tile.dataset.flipped = 'true';
        tile.innerHTML = `<span>${targetChar}</span>`;
        correctCount++;
      } else {
        hasWrong = true;
        if (isManual) {
          tile.className = 'dict-tile-box wrong manual-flipped';
          tile.dataset.flipped = 'true';
          tile.innerHTML = `<span>${targetChar}</span>`;
        } else {
          tile.className = 'dict-tile-box wrong';
          tile.dataset.flipped = 'false';
          tile.innerHTML = `<i class="fa-solid fa-eye tile-eye-icon" style="color: #ef4444;"></i>`;
        }
      }
    } else {
      // Position not typed yet
      if (isManual) {
        tile.className = 'dict-tile-box manual-flipped';
        tile.dataset.flipped = 'true';
        tile.innerHTML = `<span>${targetChar}</span>`;
      } else {
        tile.className = 'dict-tile-box pending';
        tile.dataset.flipped = 'false';
        tile.innerHTML = '<i class="fa-regular fa-eye tile-eye-icon"></i>';
      }
    }
  });

  const inputEl = document.getElementById('dictation-user-input');
  const feedbackEl = document.getElementById('dictation-feedback-box');

  if (userHanziChars.length > 0) {
    if (hasWrong) {
      if (inputEl) {
        inputEl.classList.add('input-error');
        inputEl.classList.remove('input-success');
      }
      if (feedbackEl) {
        feedbackEl.style.display = 'flex';
        feedbackEl.className = 'dict-feedback-badge error';
        feedbackEl.innerHTML = '<i class="fa-solid fa-circle-xmark"></i> <span>Chưa đúng!</span>';
      }
    } else {
      if (inputEl) inputEl.classList.remove('input-error');
      if (correctCount >= totalHanziCount && totalHanziCount > 0) {
        if (inputEl) inputEl.classList.add('input-success');
        if (feedbackEl) {
          feedbackEl.style.display = 'flex';
          feedbackEl.className = 'dict-feedback-badge success';
          feedbackEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> <span>Chính xác! (+10 điểm) 🎉</span>';
        }
      } else {
        if (feedbackEl) feedbackEl.style.display = 'none';
      }
    }
  } else {
    if (inputEl) inputEl.classList.remove('input-error', 'input-success');
    if (feedbackEl) feedbackEl.style.display = 'none';
  }

  // Check if fully completed correctly
  const cleanInput = cleanStr(val);
  const cleanTarget = cleanStr(info.cleanHanzi);
  const cleanPinyinTarget = cleanStr(info.cleanPinyin);

  const isFullMatch = (cleanInput === cleanTarget) || (cleanInput === cleanPinyinTarget) || (totalHanziCount > 0 && correctCount >= totalHanziCount);

  if (isFullMatch) {
    onDictationCompletedSuccess(sent);
  }
}

function checkDictationAnswer() {
  if (!currentLesson || !currentLesson.sentences[currentSentenceIdx]) return;
  const sent = currentLesson.sentences[currentSentenceIdx];
  const info = getSentenceDisplayInfo(sent);
  const inputEl = document.getElementById('dictation-user-input');
  const feedbackEl = document.getElementById('dictation-feedback-box');
  const val = inputEl ? inputEl.value.trim() : '';

  if (!val) {
    showToast("Vui lòng gõ chữ hoặc chọn phím bên dưới!", true);
    return;
  }

  const cleanInput = cleanStr(val);
  const cleanTarget = cleanStr(info.cleanHanzi);
  const cleanPinyinTarget = cleanStr(info.cleanPinyin);

  const isFullMatch = (cleanInput === cleanTarget) || (cleanInput === cleanPinyinTarget);
  const sim = calculateSimilarity(cleanInput, cleanTarget) || calculateSimilarity(cleanInput, cleanPinyinTarget);

  if (isFullMatch || sim >= 0.85) {
    onDictationCompletedSuccess(sent);
  } else {
    handleDictationRealtimeInput(val);
    if (feedbackEl) {
      feedbackEl.style.display = 'flex';
      feedbackEl.className = 'dict-feedback-badge error';
      feedbackEl.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> <span>Chưa đúng! Hãy kiểm tra các ô màu đỏ để sửa lại nhé!</span>`;
      currentStreak = 0;
      userAnswers[sent.id] = { isCorrect: false, score: 0 };
      showToast("Chưa chính xác! Thử nghe lại nhé ⚠️", true);
    }
  }
}

function showDictationHint() {
  if (!currentLesson || !currentLesson.sentences[currentSentenceIdx]) return;
  const sent = currentLesson.sentences[currentSentenceIdx];
  const info = getSentenceDisplayInfo(sent);

  const tiles = Array.from(document.querySelectorAll('.dict-tile-box')).filter(t => t.dataset.isPunct !== 'true');
  const allFlipped = tiles.length > 0 && tiles.every(t => t.dataset.flipped === 'true' || t.dataset.manualFlipped === 'true');
  const hintBtn = document.getElementById('btn-dictation-toggle-hint') || document.querySelector('.btn-orange-hint');
  const solutionEl = document.getElementById('dictation-solution-box');
  const solutionHanzi = document.getElementById('dictation-sol-hanzi');
  const solutionPinyin = document.getElementById('dictation-sol-pinyin');
  const solutionMeaning = document.getElementById('dictation-sol-meaning');
  const inputEl = document.getElementById('dictation-user-input');

  if (allFlipped) {
    // ẨN GỢI Ý MẪU: Đóng lại các ô gợi ý
    tiles.forEach(tile => {
      tile.dataset.manualFlipped = 'false';
    });
    if (hintBtn) {
      hintBtn.innerHTML = '<i class="fa-regular fa-eye"></i> HIỆN GỢI Ý MẪU';
      hintBtn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
    }
    if (solutionEl) solutionEl.style.display = 'none';
    handleDictationRealtimeInput(inputEl ? inputEl.value : '');
    showToast("Đã ẩn gợi ý mẫu");
  } else {
    // HIỆN GỢI Ý MẪU: Mở tất cả các ô chữ gợi ý
    tiles.forEach(tile => {
      tile.dataset.manualFlipped = 'true';
      tile.dataset.flipped = 'true';
      tile.className = 'dict-tile-box manual-flipped';
      tile.innerHTML = `<span>${tile.dataset.char}</span>`;
    });
    if (hintBtn) {
      hintBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i> ẨN GỢI Ý MẪU';
      hintBtn.style.background = 'linear-gradient(135deg, #64748b, #475569)';
    }

    if (solutionEl && solutionHanzi) {
      const prefixHtml = info.speaker ? `<span class="dialogue-speaker-badge" style="margin-right: 8px;"><i class="fa-solid fa-user-tag"></i> ${info.speaker}</span>` : '';
      solutionHanzi.innerHTML = prefixHtml + renderClickableHanziSpans(info.cleanHanzi);
      if (solutionPinyin) solutionPinyin.textContent = info.cleanPinyin;
      if (solutionMeaning) solutionMeaning.textContent = info.cleanMeaning;
      showOriginalWords('dictation-sol-original', sent);
      solutionEl.style.display = 'block';
    }

    showToast("💡 Đã mở gợi ý mẫu!");
  }
}

function onDictationCompletedSuccess(sent) {
  const info = getSentenceDisplayInfo(sent);
  const feedbackEl = document.getElementById('dictation-feedback-box');
  const solutionEl = document.getElementById('dictation-solution-box');
  const solutionHanzi = document.getElementById('dictation-sol-hanzi');
  const solutionPinyin = document.getElementById('dictation-sol-pinyin');
  const solutionMeaning = document.getElementById('dictation-sol-meaning');

  // Turn all tiles green
  const tiles = document.querySelectorAll('.dict-tile-box');
  tiles.forEach(t => {
    t.textContent = t.dataset.char;
    t.className = 'dict-tile-box correct';
    t.dataset.flipped = 'true';
    t.dataset.manualFlipped = 'true';
  });

  if (feedbackEl) {
    feedbackEl.style.display = 'flex';
    feedbackEl.className = 'dict-feedback-badge success';
    feedbackEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>Chính xác tuyệt vời! (+10 điểm) 🎉</span>`;
  }

  // REVEAL SOLUTION & VIETNAMESE MEANING
  if (solutionEl && solutionHanzi) {
    const prefixHtml = info.speaker ? `<span class="dialogue-speaker-badge" style="margin-right: 8px;"><i class="fa-solid fa-user-tag"></i> ${info.speaker}</span>` : '';
    solutionHanzi.innerHTML = prefixHtml + renderClickableHanziSpans(info.cleanHanzi);
    if (solutionPinyin) solutionPinyin.textContent = info.cleanPinyin;
    if (solutionMeaning) solutionMeaning.textContent = info.cleanMeaning;
    showOriginalWords('dictation-sol-original', sent);
    solutionEl.style.display = 'block';
  }

  if (!userAnswers[sent.id] || !userAnswers[sent.id].isCorrect) {
    totalScore += 10;
    currentStreak++;
    userAnswers[sent.id] = { isCorrect: true, score: 10 };
    showToast("🎉 Hoàn toàn chính xác! (+10 điểm)");
    speakChinese(info.cleanHanzi);
  }

  renderCurrentSentenceHeaderStats();
}

function updateDubbingKaraoke(curTime) {
  if (!currentLesson || !currentLesson.sentences[currentSentenceIdx]) return;
  const sent = currentLesson.sentences[currentSentenceIdx];
  const info = getSentenceDisplayInfo(sent);
  const text = info.cleanHanzi;
  if (!text) return;

  const totalDuration = Math.max(0.1, sent.endTime - sent.startTime);
  const elapsed = Math.max(0, curTime - sent.startTime);
  const progress = Math.min(1, Math.max(0, elapsed / totalDuration));

  // Pacing bar fill
  const pacingFill = document.getElementById('dubbing-pacing-fill');
  if (pacingFill) {
    pacingFill.style.width = `${(progress * 100).toFixed(1)}%`;
  }

  // Character glowing karaoke
  const charCount = text.length;
  const activeCharIdx = Math.floor(progress * charCount);

  for (let i = 0; i < charCount; i++) {
    const charEl = document.getElementById(`dub-char-${i}`);
    if (!charEl) continue;

    if (i < activeCharIdx) {
      charEl.className = 'karaoke-char passed';
    } else if (i === activeCharIdx) {
      charEl.className = 'karaoke-char active-glow';
    } else {
      charEl.className = 'karaoke-char';
    }
  }
}

function stopDubbingPreview() {
  dubbingPreviewPlaying = false;
  if (dubbingPreviewAudio) {
    try {
      dubbingPreviewAudio.pause();
      dubbingPreviewAudio.currentTime = 0;
    } catch (e) { }
    dubbingPreviewAudio = null;
  }
  if (ytPlayer) {
    try {
      ytPlayer.pauseVideo();
      ytPlayer.unMute();
    } catch (e) { }
  }
  const pacingFill = document.getElementById('dubbing-pacing-fill');
  if (pacingFill) pacingFill.style.width = '0%';
}

function populateDubbingRoles(lesson) {
  const select = document.getElementById('dubbing-role-selector');
  if (!select || !lesson || !lesson.sentences) return;

  const speakers = [];
  lesson.sentences.forEach(s => {
    const info = getSentenceDisplayInfo(s);
    if (info.speaker && !speakers.includes(info.speaker)) {
      speakers.push(info.speaker);
    }
  });

  select.innerHTML = '<option value="all">Tất cả nhân vật</option>';

  speakers.forEach(spk => {
    const opt = document.createElement('option');
    opt.value = spk;
    opt.textContent = `Nhân vật: ${spk}`;
    select.appendChild(opt);
  });

  if (speakers.length === 0) {
    const optA = document.createElement('option');
    optA.value = 'role_a';
    optA.textContent = 'Nhân vật A (Nam/Nữ chính)';
    select.appendChild(optA);

    const optB = document.createElement('option');
    optB.value = 'role_b';
    optB.textContent = 'Nhân vật B (Đối thoại)';
    select.appendChild(optB);
  }
}

function renderDubbingPanel(sent) {
  if (!sent) return;
  const info = getSentenceDisplayInfo(sent);

  const speakerBadgeWrap = document.getElementById('dubbing-speaker-tag-wrap');
  const speakerBadge = document.getElementById('dubbing-speaker-badge');
  if (speakerBadgeWrap && speakerBadge) {
    if (info.speaker) {
      speakerBadge.innerHTML = `<i class="fa-solid fa-user-tag"></i> ${info.speaker}`;
      speakerBadgeWrap.style.display = 'block';
    } else {
      speakerBadgeWrap.style.display = 'none';
    }
  }

  const hanziEl = document.getElementById('dubbing-hanzi-text');
  const pinyinEl = document.getElementById('dubbing-pinyin-text');
  const meaningEl = document.getElementById('dubbing-meaning-text');

  if (hanziEl) {
    const chars = (info.cleanHanzi || '').split('');
    hanziEl.innerHTML = chars.map((c, idx) => `<span class="karaoke-char" id="dub-char-${idx}">${c}</span>`).join('');
  }
  if (pinyinEl) pinyinEl.textContent = info.cleanPinyin;
  if (meaningEl) meaningEl.textContent = info.cleanMeaning;

  const pacingFill = document.getElementById('dubbing-pacing-fill');
  if (pacingFill) pacingFill.style.width = '0%';

  const liveBar = document.getElementById('dubbing-status-bar');
  if (liveBar) liveBar.style.display = 'none';
}

function renderTranscriptList() {
  const container = document.getElementById('transcript-sentences-list');
  if (!container || !currentLesson) return;

  container.innerHTML = '';
  currentLesson.sentences.forEach((s, idx) => {
    const info = getSentenceDisplayInfo(s);
    const isDone = userAnswers[s.id] && userAnswers[s.id].isCorrect;
    const isActive = idx === currentSentenceIdx;

    const row = document.createElement('div');
    row.className = `transcript-row ${isActive ? 'active' : ''}`;
    row.id = `transcript-row-${idx}`;

    const speakerTag = info.speaker ? `<span class="dialogue-speaker-badge" style="font-size: 0.72rem; padding: 1px 6px; margin-bottom: 2px;"><i class="fa-solid fa-user-tag"></i> ${info.speaker}</span> ` : '';

    const pinyinHtml = transcriptHidePinyin ? '' : `<div class="transcript-row-pinyin">${info.cleanPinyin}</div>`;
    const meaningHtml = transcriptHideMeaning ? '' : `<div class="transcript-row-meaning">${info.cleanMeaning}</div>`;

    row.innerHTML = `
      <div class="transcript-row-head">
        <span class="transcript-row-idx">Câu ${idx + 1}</span>
        <span class="transcript-row-time"><i class="fa-regular fa-clock"></i> ${formatTime(s.startTime)} - ${formatTime(s.endTime)}</span>
      </div>
      <div class="transcript-row-hanzi">${speakerTag}${renderClickableHanziSpans(info.cleanHanzi)}</div>
      ${pinyinHtml}
      ${meaningHtml}
    `;

    row.addEventListener('click', () => {
      currentSentenceIdx = idx;
      lastPausedSentenceIdx = -1;
      renderCurrentSentence();
      playCurrentSentence();
    });

    container.appendChild(row);
  });

  // Smooth scroll active row ONLY inside the container without jumping the browser window
  const activeRow = document.getElementById(`transcript-row-${currentSentenceIdx}`);
  if (activeRow && container) {
    const relativeTop = activeRow.offsetTop - (container.clientHeight / 2) + (activeRow.offsetHeight / 2);
    container.scrollTo({ top: Math.max(0, relativeTop), behavior: 'smooth' });
  }
}

function renderCurrentSentenceHeaderStats() {
  const scoreText = document.getElementById('dict-score-counter');
  if (scoreText) scoreText.textContent = `${totalScore} điểm`;
  const streakText = document.getElementById('dict-streak-counter');
  if (streakText) streakText.textContent = `${currentStreak} 🔥`;
}

function nextSentence() {
  if (!currentLesson) return;
  if (currentSentenceIdx < currentLesson.sentences.length - 1) {
    currentSentenceIdx++;
    lastPausedSentenceIdx = -1;
    renderCurrentSentence();
    playCurrentSentence();
  } else {
    showLessonCompletedModal();
  }
}

function prevSentence() {
  if (!currentLesson) return;
  if (currentSentenceIdx > 0) {
    currentSentenceIdx--;
    lastPausedSentenceIdx = -1;
    renderCurrentSentence();
    playCurrentSentence();
  } else {
    showToast("Đây là câu đầu tiên của bài!");
  }
}

// ==========================================
// SENTENCE NAVIGATOR & SUBTITLES LIST
// ==========================================

function renderSentenceNavigator() {
  const listEl = document.getElementById('dict-sentence-navigator-list');
  const fullSubsListEl = document.getElementById('subs-mode-full-list');
  if (!currentLesson) return;

  if (listEl) {
    listEl.innerHTML = '';
    currentLesson.sentences.forEach((s, idx) => {
      const isDone = userAnswers[s.id] && userAnswers[s.id].isCorrect;
      const isActive = idx === currentSentenceIdx;

      const item = document.createElement('div');
      item.className = `dict-nav-item ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`;
      item.innerHTML = `
        <span class="nav-idx-badge">${idx + 1}</span>
        <span class="nav-time-badge">${formatTime(s.startTime)}</span>
        <span class="nav-snippet-text">${s.hanzi}</span>
        <i class="fa-solid ${isDone ? 'fa-circle-check text-success' : 'fa-play play-icon'}"></i>
      `;
      item.addEventListener('click', () => {
        currentSentenceIdx = idx;
        renderCurrentSentence();
        playCurrentSentence();
      });
      listEl.appendChild(item);
    });
  }

  // Full Subtitles Mode View
  if (fullSubsListEl) {
    fullSubsListEl.innerHTML = '';
    currentLesson.sentences.forEach((s, idx) => {
      const row = document.createElement('div');
      row.className = `subs-full-row ${idx === currentSentenceIdx ? 'highlight-row' : ''}`;
      row.innerHTML = `
        <div class="subs-row-header">
          <span class="subs-row-num">#${idx + 1}</span>
          <span class="subs-row-time"><i class="fa-regular fa-clock"></i> ${formatTime(s.startTime)} - ${formatTime(s.endTime)}</span>
          <button class="btn btn-outline btn-xs" onclick="window.jumpToSentence(${idx})">
            <i class="fa-solid fa-play"></i> Nghe câu này
          </button>
        </div>
        <div class="subs-row-hanzi">${renderClickableHanziSpans(s.hanzi)}</div>
        <div class="subs-row-pinyin">${s.pinyin}</div>
        <div class="subs-row-meaning">${s.meaning}</div>
      `;
      fullSubsListEl.appendChild(row);
    });
  }
}

function updateSubtitleHighlight(curTime) {
  if (!currentLesson) return;
  const rows = document.querySelectorAll('.subs-full-row');
  currentLesson.sentences.forEach((s, idx) => {
    if (curTime >= s.startTime && curTime <= s.endTime) {
      rows[idx]?.classList.add('highlight-row');
    } else {
      rows[idx]?.classList.remove('highlight-row');
    }
  });
}

function updateInPlayerDualSubtitles(curTime) {
  if (!currentLesson || !currentLesson.sentences) return;
  const overlayHanzi = document.getElementById('yt-overlay-hanzi');
  const overlayPinyin = document.getElementById('yt-overlay-pinyin');
  const overlayMeaning = document.getElementById('yt-overlay-meaning');
  if (!overlayHanzi) return;

  const activeSentence = currentLesson.sentences.find(s => curTime >= s.startTime && curTime <= s.endTime);
  if (activeSentence) {
    overlayHanzi.innerHTML = renderInteractiveWords(activeSentence.hanzi, activeSentence.words, curTime);
    if (overlayPinyin) overlayPinyin.textContent = activeSentence.pinyin || '';
    if (overlayMeaning) overlayMeaning.textContent = activeSentence.meaning || '';
  } else {
    // Only display subtitle when video playback time is within sentence active timing bounds
    overlayHanzi.innerHTML = '';
    if (overlayPinyin) overlayPinyin.textContent = '';
    if (overlayMeaning) overlayMeaning.textContent = '';
  }
}

let currentPopoverData = null;

function renderInteractiveWords(text, wordsArray = [], curTime = 0) {
  if (!text) return '';
  if (/[\u4e00-\u9fa5]/.test(text)) {
    return text.split('').map((char, idx) => {
      if (/[\u4e00-\u9fa5]/.test(char)) {
        let isActive = false;
        if (Array.isArray(wordsArray) && wordsArray.length > 0) {
          const matched = wordsArray.find(w => {
            const wClean = (w.word || '').trim();
            return wClean.includes(char) && curTime >= (w.start - 0.05) && curTime <= (w.end + 0.1);
          });
          if (matched) isActive = true;
        }
        const activeClass = isActive ? ' karaoke-word-active' : '';
        return `<span class="yt-sub-hanzi-word${activeClass}" onclick="window.lookupWord(this, '${char}')" title="Bấm để tra từ 1-click">${char}</span>`;
      }
      return char;
    }).join('');
  } else {
    return text.split(/(\s+|[^\w\s'])/).map(part => {
      if (/^[a-zA-Z0-9']+$/.test(part)) {
        const escaped = part.replace(/'/g, "\\'");
        let isActive = false;
        if (Array.isArray(wordsArray) && wordsArray.length > 0) {
          const matched = wordsArray.find(w => {
            const wClean = (w.word || '').trim().toLowerCase();
            return wClean.includes(part.toLowerCase()) && curTime >= (w.start - 0.05) && curTime <= (w.end + 0.1);
          });
          if (matched) isActive = true;
        }
        const activeClass = isActive ? ' karaoke-word-active' : '';
        return `<span class="yt-sub-hanzi-word${activeClass}" onclick="window.lookupWord(this, '${escaped}')" title="Bấm để tra từ 1-click">${part}</span>`;
      }
      return part;
    }).join('');
  }
}

window.lookupWord = async function (element, word) {
  if (!word || !word.trim()) return;
  const cleanWord = word.trim();
  currentPopoverData = { word: cleanWord, pinyin: '', meaning: '' };

  const popover = document.getElementById('dict-word-popover');
  const wordText = document.getElementById('popover-word-text');
  const pinyinText = document.getElementById('popover-pinyin-text');
  const meaningText = document.getElementById('popover-meaning-text');
  const hskBadge = document.getElementById('popover-hsk-badge');

  if (!popover) return;

  if (wordText) wordText.textContent = cleanWord;
  if (pinyinText) pinyinText.textContent = '...';
  if (meaningText) meaningText.textContent = 'Đang tra từ điển...';
  if (hskBadge) hskBadge.textContent = 'HSK';

  // Position popover near element
  const rect = element.getBoundingClientRect();
  popover.style.display = 'block';
  popover.style.top = `${Math.min(window.innerHeight - 190, rect.bottom + 8)}px`;
  popover.style.left = `${Math.max(10, Math.min(window.innerWidth - 310, rect.left - 40))}px`;

  // Fetch dictionary
  try {
    const res = await fetch('/api/dict/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ word: cleanWord })
    });
    if (res.ok) {
      const data = await res.json();
      currentPopoverData = data;
      if (wordText) wordText.textContent = data.word || cleanWord;
      if (pinyinText) pinyinText.textContent = data.pinyin || '';
      if (meaningText) meaningText.textContent = data.meaning || 'Không tìm thấy định nghĩa';
      if (hskBadge) hskBadge.textContent = data.hskLevel || 'Từ Vựng';
    }
  } catch (err) {
    if (meaningText) meaningText.textContent = 'Lỗi tra từ.';
  }
};

window.speakPopoverWord = function () {
  if (currentPopoverData && currentPopoverData.word) {
    speakChinese(currentPopoverData.word);
  }
};

window.savePopoverWordToFlashcard = function () {
  if (!currentPopoverData || !currentPopoverData.word) return;
  try {
    const email = getCurrentUserEmail();
    const storageKey = `my_saved_flashcards_${email}`;
    let saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!saved.some(item => item.word === currentPopoverData.word)) {
      saved.push({
        word: currentPopoverData.word,
        pinyin: currentPopoverData.pinyin,
        meaning: currentPopoverData.meaning,
        hskLevel: currentPopoverData.hskLevel,
        addedAt: new Date().toISOString()
      });
      localStorage.setItem(storageKey, JSON.stringify(saved));
      showToast(`⭐ Đã lưu "${currentPopoverData.word}" vào Flashcard cá nhân!`);
    } else {
      showToast(`Từ "${currentPopoverData.word}" đã có trong Flashcard!`);
    }
  } catch (e) {
    showToast(`Đã lưu "${currentPopoverData.word}" vào sổ từ vựng!`);
  }
};

function renderClickableHanziSpans(text) {
  return renderInteractiveWords(text);
}

function formatTime(secs) {
  if (isNaN(secs)) return '00:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

// Simple Levenshtein distance for fuzzy matching
function calculateStringSimilarity(s1, s2) {
  if (!s1 || !s2) return 0;
  let longer = s1.length > s2.length ? s1 : s2;
  let shorter = s1.length > s2.length ? s2 : s1;
  if (longer.length === 0) return 1.0;
  let costs = [];
  for (let i = 0; i <= longer.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= shorter.length; j++) {
      if (i === 0) costs[j] = j;
      else {
        if (j > 0) {
          let newValue = costs[j - 1];
          if (longer.charAt(i - 1) !== shorter.charAt(j - 1))
            newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
          costs[j - 1] = lastValue;
          lastValue = newValue;
        }
      }
    }
    if (i > 0) costs[shorter.length] = lastValue;
  }
  return (longer.length - costs[shorter.length]) / longer.length;
}

// ==========================================
// HANZI WRITER POPUP INTEGRATION
// ==========================================

function openHanziModal(character) {
  if (!character) return;
  const modal = document.getElementById('dict-hanzi-writer-modal');
  const targetCharEl = document.getElementById('hanzi-modal-char-title');
  const tabsDiv = document.getElementById('hanzi-modal-char-tabs');
  const targetDiv = document.getElementById('hanzi-writer-target');

  if (!modal || !targetDiv) return;

  // Extract all Chinese characters from string
  const hanziChars = (character.match(/[\u4e00-\u9fa5]/g) || [character.charAt(0)]);
  let selectedChar = hanziChars[0] || '你';

  function renderSingleChar(char) {
    selectedChar = char;
    targetDiv.innerHTML = '';
    if (targetCharEl) targetCharEl.textContent = `Tập Viết Chữ: ${char}`;

    if (window.HanziWriter) {
      try {
        const isDark = document.documentElement.classList.contains('dark');
        activeHanziWriter = HanziWriter.create('hanzi-writer-target', char, {
          width: 180,
          height: 180,
          padding: 10,
          showOutline: true,
          strokeColor: '#2563eb',
          radicalColor: '#ef4444',
          outlineColor: isDark ? '#475569' : '#94a3b8',
          strokeAnimationSpeed: 1.2
        });
        activeHanziWriter.animateCharacter();
      } catch (e) {
        targetDiv.innerHTML = `<span style="font-size: 5rem; font-weight: 900; color: #ef4444;">${char}</span>`;
      }
    } else {
      targetDiv.innerHTML = `<span style="font-size: 5rem; font-weight: 900; color: #ef4444;">${char}</span>`;
    }

    // Highlight active tab button
    if (tabsDiv) {
      tabsDiv.querySelectorAll('.hanzi-tab-btn').forEach(btn => {
        const isActive = btn.dataset.char === char;
        btn.classList.toggle('btn-primary', isActive);
        btn.classList.toggle('btn-outline', !isActive);
      });
    }
  }

  // Render character tabs if multiple Hanzi characters
  if (tabsDiv) {
    tabsDiv.innerHTML = '';
    if (hanziChars.length > 1) {
      hanziChars.forEach((c) => {
        const btn = document.createElement('button');
        btn.className = `btn btn-xs ${c === selectedChar ? 'btn-primary' : 'btn-outline'} hanzi-tab-btn`;
        btn.dataset.char = c;
        btn.textContent = c;
        btn.style.fontSize = '1rem';
        btn.style.padding = '4px 10px';
        btn.onclick = () => renderSingleChar(c);
        tabsDiv.appendChild(btn);
      });
      tabsDiv.style.display = 'flex';
    } else {
      tabsDiv.style.display = 'none';
    }
  }

  modal.style.display = 'flex';
  renderSingleChar(selectedChar);
}

function animateCurrentHanzi() {
  if (activeHanziWriter) {
    activeHanziWriter.animateCharacter();
  }
}

function closeHanziModal() {
  const modal = document.getElementById('dict-hanzi-writer-modal');
  if (modal) modal.style.display = 'none';
}

// ==========================================
// LESSON COMPLETED MODAL
// ==========================================

function showLessonCompletedModal() {
  const modal = document.getElementById('dict-lesson-completed-modal');
  const scoreVal = document.getElementById('modal-final-score-val');
  const correctCountVal = document.getElementById('modal-correct-count-val');

  const total = currentLesson.sentences.length;
  const correct = Object.values(userAnswers).filter(a => a.isCorrect).length;

  if (scoreVal) scoreVal.textContent = `${totalScore} Điểm`;
  if (correctCountVal) correctCountVal.textContent = `${correct} / ${total} câu`;

  const desc = document.getElementById('modal-completed-desc');
  if (desc) {
    desc.textContent = currentLesson.partCount > 1
      ? `Bạn đã hoàn thành các câu của Phần ${currentLesson.part}/${currentLesson.partCount}.`
      : 'Bạn đã hoàn thành xuất sắc toàn bộ các câu trong video này.';
  }
  const next = findNextPart(currentLesson);
  const nextBtn = document.getElementById('modal-next-part-btn');
  if (nextBtn) {
    nextBtn.style.display = next ? 'inline-flex' : 'none';
    if (next) nextBtn.innerHTML = `<i class="fa-solid fa-forward-step"></i> Học Phần ${next.part}/${next.partCount}`;
  }

  if (modal) modal.style.display = 'flex';
  showToast("🎉 Chúc mừng bạn đã hoàn thành xuất sắc bài luyện chép video!");
}

// ==========================================
// USER AUTH & CUSTOM VIDEOS MANAGEMENT
// ==========================================

let currentUser = null;

function initCurrentUser() {
  try {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      currentUser = JSON.parse(userStr);
    }
  } catch (e) {
    currentUser = null;
  }
  updateUserHeaderDisplay();
}

function getCurrentUserEmail() {
  return currentUser?.email || 'guest';
}

function updateUserHeaderDisplay() {
  const nameEl = document.getElementById('dict-user-name-display');
  const badgeEl = document.getElementById('dict-user-profile-badge');
  if (currentUser && currentUser.email) {
    if (nameEl) nameEl.textContent = currentUser.name || currentUser.email.split('@')[0];
    if (badgeEl) {
      badgeEl.title = `Đang đăng nhập: ${currentUser.email}`;
      badgeEl.style.borderColor = 'rgba(56, 189, 248, 0.5)';
      badgeEl.style.background = 'rgba(56, 189, 248, 0.12)';
      badgeEl.style.color = '#38bdf8';
    }
  } else {
    if (nameEl) nameEl.textContent = 'Khách (Lưu trên máy này)';
  }
}

function getLocalCustomVideos() {
  const email = getCurrentUserEmail();
  try {
    const saved = localStorage.getItem(`custom_video_dictation_${email}`);
    if (saved) {
      let list = JSON.parse(saved);
      if (Array.isArray(list)) {
        list = list.filter(item => item && item.id !== 'dict_custom_1788579634667' && !item.title?.includes('Phượng Hồng'));
        list = list.map(item => {
          if (item && Array.isArray(item.sentences)) {
            item.sentences = item.sentences.map(s => {
              if (s && s.hanzi) {
                s.hanzi = s.hanzi.replace(/^\[[\d:.\s-]+\]\s*/, '').trim();
              }
              return s;
            }).filter(s => s && s.hanzi && s.hanzi !== 'Ni hao' && !s.hanzi.startsWith('[00'));
          }
          return item;
        }).filter(item => item && Array.isArray(item.sentences) && item.sentences.length > 0);
        return list;
      }
    }
  } catch (e) { }
  return [];
}

function saveLocalCustomVideos(videos) {
  const email = getCurrentUserEmail();
  try {
    localStorage.setItem(`custom_video_dictation_${email}`, JSON.stringify(videos));
  } catch (e) { }
  if (getCloudUserEmail()) {
    queueCloudAppStateSave('dictation', {
      completedVideos: getCompletedVideos(),
      completedPassages: Array.from(getCompletedPassages()),
      lastPassageId: localStorage.getItem('hsk_passage_last_id_global') || '',
      customVideos: Array.isArray(videos) ? videos : [],
      _exactCustomVideos: true,
      updatedAt: Date.now()
    }, { immediate: true });
  }
}

async function hydrateDictationFromCloud() {
  const email = getCloudUserEmail();
  if (!email) return;
  try {
    const appState = await fetchCloudAppState(true);
    const d = appState && appState.dictation;
    if (!d) {
      const localVids = getCompletedVideos();
      const localPass = Array.from(getCompletedPassages());
      const localCustom = typeof getLocalCustomVideos === 'function' ? getLocalCustomVideos() : [];
      if (localVids.length || localPass.length || localCustom.length) {
        queueCloudAppStateSave('dictation', {
          completedVideos: localVids,
          completedPassages: localPass,
          lastPassageId: localStorage.getItem('hsk_passage_last_id_global') || '',
          customVideos: localCustom,
          updatedAt: Date.now()
        });
      }
      return;
    }
    if (Array.isArray(d.completedVideos)) {
      localStorage.setItem(`completed_dictation_videos_${email}`, JSON.stringify(d.completedVideos));
    }
    if (Array.isArray(d.completedPassages)) {
      localStorage.setItem('hsk_completed_passages', JSON.stringify(d.completedPassages));
    }
    if (d.lastPassageId) {
      localStorage.setItem('hsk_passage_last_id_global', String(d.lastPassageId));
    }
    if (Array.isArray(d.customVideos) && d.customVideos.length > 0) {
      localStorage.setItem(`custom_video_dictation_${email}`, JSON.stringify(d.customVideos));
    }
    if (typeof renderCatalogGrid === 'function') renderCatalogGrid();
    if (typeof updateWorkspaceCompletedButton === 'function') updateWorkspaceCompletedButton();
    if (typeof renderPassageGrid === 'function') renderPassageGrid();
    if (typeof updatePassageResumeBanner === 'function') updatePassageResumeBanner();
  } catch { }
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => { hydrateDictationFromCloud(); }, 180);
  });
}

function updateMyVideosBadge() {
  const email = getCurrentUserEmail();
  const count = allLessons.filter(l => l.isCustom === true || (l.userEmail && (l.userEmail === email || l.userEmail === 'guest'))).length;
  const countEl = document.getElementById('my-videos-count');
  if (countEl) countEl.textContent = count;
  const myOpt = document.getElementById('my-videos-opt');
  if (myOpt) myOpt.textContent = `⭐ Video Của Tôi (${count})`;
}

function extractYouTubeId(url) {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = trimmed.match(regExp);
  return match ? match[1] : '';
}

// Live YouTube input preview
window.handleYouTubeUrlInput = function (val) {
  const ytId = extractYouTubeId(val);
  const previewBox = document.getElementById('custom-video-preview-box');
  const previewImg = document.getElementById('custom-video-preview-img');
  const previewId = document.getElementById('custom-video-preview-id');
  const titleInput = document.getElementById('custom-video-title');

  if (ytId) {
    if (previewBox) previewBox.style.display = 'flex';
    if (previewImg) previewImg.src = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
    if (previewId) previewId.textContent = `YouTube Video ID: ${ytId}`;
    if (titleInput && !titleInput.value) {
      titleInput.value = `Bài Luyện Nghe YouTube (${ytId})`;
    }
  } else {
    if (previewBox) previewBox.style.display = 'none';
  }
};

// "Tự động phân HSK": the title's own label first, then the AI's answer for this video,
// then an estimate from the characters of the sentences
function detectHskLevel(title, ytId, chineseText) {
  return hskLevelFromTitle(title)
    || (aiHskLevel?.ytId === ytId ? aiHskLevel.level : null)
    || estimateHskLevel(chineseText);
}

// Show the detected level in the "auto" option of the add-video form
function refreshAutoLevelLabel() {
  const option = document.querySelector('#custom-video-level option[value="auto"]');
  if (!option) return;
  const value = id => document.getElementById(id)?.value || '';
  const level = detectHskLevel(value('custom-video-title'), extractYouTubeId(value('custom-video-url').trim()), value('custom-video-subtitles'));
  option.textContent = level ? `✨ Tự động: HSK ${level}` : '✨ Tự động phân HSK';
}

// Tells where the sentence times of an import come from, and how to get exact ones
function setTimingNote(data) {
  const note = document.getElementById('custom-video-timing-note');
  if (!note) return;
  const lines = [];
  note.classList.toggle('good', !!data?.fromCaptions);
  if (data?.fromCaptions) {
    lines.push('✅ Lời thoại và mốc thời gian lấy từ phụ đề của YouTube, không phải do AI ước lượng.');
    if (data.autoCaptions) lines.push('⚠️ Đây là phụ đề YouTube tự tạo nên chữ có thể sai vài chỗ. Bạn đọc lại trước khi lưu.');
  }
  if (data?.timedByAI) {
    lines.push('⏱️ YouTube không cho máy chủ lấy phụ đề gốc, nên mốc thời gian do AI nghe video ghi lại: thường lệch dưới 1 giây, thỉnh thoảng 2–3 giây.');
    if (data.approximateTiming) lines.push('⚠️ Lần này model ghi mốc tốt nhất đang bận hoặc hết lượt nên mốc có thể lệch nhiều hơn. Hãy nghe thử vài câu cuối trước khi lưu.');
    if (data.missingRanges?.length) lines.push(`⚠️ AI chưa nghe được đoạn ${data.missingRanges.join(', ')}. Bấm nút AI lần nữa sau ít phút để bổ sung.`);
    lines.push('Cần mốc đúng tuyệt đối: mở video trên YouTube → “...” → “Hiện bản ghi lời”, copy hết, dán đè vào ô này rồi bấm “Dịch Tiếng Trung”.');
  }
  note.textContent = lines.join('\n');
  note.style.display = lines.length ? 'block' : 'none';
}
// pasted or emptied text no longer has the AI's times
document.addEventListener('paste', e => { if (e.target?.id === 'custom-video-subtitles') setTimingNote(null); });
document.addEventListener('input', e => { if (e.target?.id === 'custom-video-subtitles' && !e.target.value.trim()) setTimingNote(null); });

// Subtitle & YouTube Fetcher Tools
// Master All-in-One AI Generator: Auto Subtitles, Auto Voice Transcription, Auto HSK & Category Classification, 100% Proofreading
window.autoGenerateAllWithAI = async function () {
  const urlInput = document.getElementById('custom-video-url')?.value.trim();
  const ytId = extractYouTubeId(urlInput);

  if (!ytId) {
    showToast("Vui lòng dán link YouTube hợp lệ vào ô ở trên trước!", true);
    document.getElementById('custom-video-url')?.focus();
    return;
  }
  if (subtitlesBusy) {
    showToast("Đang xử lý phụ đề, bạn chờ một chút nhé!", true);
    return;
  }
  subtitlesBusy = true;

  const btn = document.getElementById('btn-auto-generate-all');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> AI đang xử lý toàn diện...';
  }

  setTimingNote(null);
  const steps = [
    { delay: 0, msg: '🔍 Đang phân tích video & kết nối AI...' },
    { delay: 2500, msg: '🎧 Đang lấy lời thoại và mốc thời gian của video...' },
    { delay: 6000, msg: '🌐 AI đang dịch sang Chữ Hán, Pinyin & Tiếng Việt rồi rà soát lại...' }
  ];
  const toastTimers = steps.map(s => setTimeout(() => showToast(s.msg), s.delay));
  const askForSubtitles = body => fetch('/api/dictation/fetch-subtitles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  try {
    let res = await askForSubtitles({ youtubeId: ytId, stepwise: true });
    let data = await res.json().catch(() => ({}));
    toastTimers.forEach(t => clearTimeout(t));

    // No captions from YouTube: the AI listens clip by clip, then the server puts the clips together
    if (res.ok && data.needsListening?.length) {
      showToast('🎧 AI đang nghe video theo từng đoạn 3 phút, video dài có thể mất vài phút. Bạn giữ trang này mở nhé!');
      await listenInParts(ytId, data.needsListening, {
        onProgress: (i, n) => { if (btn) btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> AI đang nghe video: xong ${i}/${n} đoạn...`; }
      });
      if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang dịch và rà soát...';
      res = await askForSubtitles({ youtubeId: ytId });
      data = await res.json().catch(() => ({}));
    }

    if (!res.ok) {
      const msg = data.error || res.status;
      showToast(`Lỗi máy chủ: ${msg}`, true);
      const textarea = document.getElementById('custom-video-subtitles');
      if (textarea && !textarea.value.trim()) {
        textarea.placeholder = "👉 Mẹo tiện lợi: Mở video trên YouTube, bấm '...' -> 'Hiện bản ghi lời' (Show transcript), bôi đen copy toàn bộ và dán vào đây, sau đó bấm nút 'Dịch Tiếng Trung' nhé!";
        textarea.focus();
      }
      return;
    }

    if (data.success && Array.isArray(data.sentences) && data.sentences.length > 0) {
      if (data.duration && typeof data.duration === 'number' && data.duration > 0) {
        window._lastExtractedVideoDuration = data.duration;
      }
      const titleInput = document.getElementById('custom-video-title');
      if (titleInput && (!titleInput.value || titleInput.value.startsWith('Bài Luyện Nghe'))) {
        titleInput.value = data.videoTitle || titleInput.value;
      }

      // Remember the AI's HSK level for "auto" (a level picked by hand stays selected).
      // 'Standard Heuristic Default' means the server could not tell.
      if (data.level && data.hskDetectionSource !== 'Standard Heuristic Default') {
        aiHskLevel = { ytId, level: Number(data.level) };
      }

      // Auto-select AI-detected Category
      if (data.category) {
        const catSelect = document.getElementById('custom-video-cat');
        if (catSelect) catSelect.value = data.category;
      }

      // One sentence is one line, and "|" separates the fields: chữ Hán | pinyin | tiếng Việt | câu gốc
      // (the last one only when the video's words were not Chinese)
      const field = v => String(v || '').replace(/\s*[\r\n]+\s*/g, ' ').replace(/\|/g, '/').trim();
      const lines = data.sentences.map(s => {
        const parts = s.needsTranslation ? [s.hanzi] : [s.hanzi, s.pinyin, s.meaning];
        if (!s.needsTranslation && s.isTranslated) parts.push(s.original);
        return timedLine(s.startTime, s.endTime, parts.map(field).join(' | '));
      });

      // Long videos: the server leaves the last sentences to be translated in further small requests
      const pending = data.sentences.flatMap((s, i) => (s.needsTranslation ? [i] : []));
      let failedChunks = 0;
      let usedBackupAI = !!data.fallbackTranslation;
      if (pending.length) {
        const { lines: done, failed, fallback } = await translateLines(pending.map(i => lines[i]), {
          title: titleInput?.value,
          onProgress: (i, n) => { if (btn) btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang dịch phần còn lại ${i}/${n}...`; }
        });
        done.forEach((line, k) => { lines[pending[k]] = line; });
        failedChunks = failed;
        usedBackupAI ||= fallback;
      }

      const textarea = document.getElementById('custom-video-subtitles');
      if (textarea) textarea.value = lines.join('\n');
      refreshAutoLevelLabel();

      const levelLabel = `HSK ${detectHskLevel(titleInput?.value, ytId, lines.join('')) || data.level || 2}`;
      const catLabel = data.category ? ` • ${data.category}` : '';
      let longNote = lines.length > PART_SIZE ? ` Video dài: khi lưu sẽ chia thành ${Math.ceil(lines.length / PART_SIZE)} phần.` : '';
      if (data.totalSentences > lines.length) longNote += ` Video quá dài nên chỉ lấy ${lines.length}/${data.totalSentences} câu đầu.`;
      if (failedChunks) longNote += ' Còn vài câu chưa dịch được, bấm "Dịch Tiếng Trung" để dịch nốt.';
      // the language name is written by the AI: keep it plain text inside the toast
      if (data.isForeign) longNote += ` Video nói ${String(data.language || 'tiếng nước ngoài').replace(/[<>&]/g, '')}: chữ Hán là bản dịch AI, câu gốc được giữ để đối chiếu.`;
      if (usedBackupAI) longNote += ' ⚠️ AI dịch chính đã hết lượt, bản này do AI dự phòng dịch nên hãy xem lại kỹ.';
      setTimingNote(data);
      if (data.timedByAI) longNote += ' Xem ghi chú về mốc thời gian ngay dưới ô phụ đề.';
      showToast(`🎉 Xong! AI đã phân loại [${levelLabel}${catLabel}] và lấy được ${lines.length} câu thoại.${longNote}`);

    } else {
      showToast(data.message || 'Không thể tạo tự động bài học. Vui lòng thử lại!', true);
    }

  } catch (err) {
    toastTimers.forEach(t => clearTimeout(t));
    console.error('Auto generate all error:', err);
    showToast('Lỗi kết nối máy chủ AI — Vui lòng kiểm tra lại mạng!', true);
  } finally {
    subtitlesBusy = false;
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> ✨ AI Tự Động Trích Xuất & Dịch (1-Chạm)';
    }
  }
};

window.handleSubtitleFileUpload = async function (event) {
  const input = event.target;
  const file = input?.files?.[0];
  const textarea = document.getElementById('custom-video-subtitles');
  if (!file || !textarea) return;
  if (subtitlesBusy) {
    input.value = '';
    showToast("Đang xử lý phụ đề, bạn chờ một chút rồi tải file nhé!", true);
    return;
  }
  let content = '';
  try {
    content = decodeSubtitleBytes(new Uint8Array(await file.arrayBuffer()));
  } catch (e) {
    showToast("Không thể đọc file phụ đề!", true);
    return;
  }
  input.value = ''; // choosing the same file again must fire "change" again
  window._lastExtractedVideoDuration = 0; // the file's own times decide the length
  setTimingNote(null);

  if (!isSubtitleFile(content)) {
    textarea.value = content;
    refreshAutoLevelLabel();
    showToast(`📁 Đã nạp thành công file "${file.name}"! Bấm "Dịch Tiếng Trung" nếu cần dịch sang Chữ Hán.`);
    return;
  }
  // .srt / .vtt: keep the timings and translate right away
  textarea.value = toTranslatableLines(content).join('\n');
  await window.autoTranslateSubtitles();
};

window.fetchYouTubeSubtitles = window.autoGenerateAllWithAI;
window.transcribeAudioWithAI = window.autoGenerateAllWithAI;

window.autoTranslateSubtitles = async function () {
  const textarea = document.getElementById('custom-video-subtitles');
  if (!textarea || !textarea.value.trim()) {
    showToast("Vui lòng nhập lời câu thoại (Tiếng Việt hoặc Tiếng Trung) trước!", true);
    textarea?.focus();
    return;
  }

  if (subtitlesBusy) {
    showToast("Đang xử lý phụ đề, bạn chờ một chút nhé!", true);
    return;
  }
  const original = textarea.value;
  const source = toTranslatableLines(original);
  if (!source.length) {
    showToast("Không tìm thấy câu thoại nào trong phụ đề!", true);
    return;
  }

  subtitlesBusy = true;
  textarea.readOnly = true;
  const btn = document.getElementById('btn-auto-translate-subs');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang dịch...';
  }

  showToast(`🌐 Đang dịch ${source.length} câu sang Chữ Hán Giản Thể, Pinyin & Tiếng Việt...`);

  try {
    const { lines, failed, total, fallback } = await translateLines(source, {
      title: document.getElementById('custom-video-title')?.value,
      onProgress: (i, n) => { if (btn && n > 1) btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang dịch ${i}/${n}...`; }
    });
    if (textarea.value !== original) return; // cleared or replaced while translating

    if (failed === total) {
      showToast("Lỗi kết nối máy chủ dịch thuật, vui lòng thử lại.", true);
      return;
    }
    textarea.value = lines.join('\n');
    refreshAutoLevelLabel();
    let longNote = lines.length > PART_SIZE ? ` Khi lưu sẽ chia thành ${Math.ceil(lines.length / PART_SIZE)} phần.` : '';
    if (fallback) longNote += ' ⚠️ AI dịch chính đã hết lượt, bản này do AI dự phòng dịch nên hãy xem lại kỹ.';
    showToast(failed
      ? `⚠️ Còn ${failed}/${total} đoạn chưa dịch được, bấm "Dịch Tiếng Trung" lần nữa nhé.`
      : `✨ Đã dịch xong ${lines.length} câu sang Chữ Hán, Pinyin & Tiếng Việt!${longNote}`, failed > 0);
  } finally {
    subtitlesBusy = false;
    textarea.readOnly = false;
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-language"></i> Dịch Tiếng Trung';
    }
  }
};

window.fillSampleSubtitles = function () {
  const textarea = document.getElementById('custom-video-subtitles');
  if (!textarea) return;
  textarea.value = `[00:10 - 00:17] 你好！很高兴认识你。 | Nǐ hǎo! Hěn gāoxìng rènshi nǐ. | Xin chào! Rất vui được làm quen với bạn.
[00:18 - 00:26] 你喜欢听中文歌吗？ | Nǐ xǐhuan tīng zhōngwén gē ma? | Bạn có thích nghe nhạc tiếng Trung không?
[00:27 - 00:35] 我非常喜欢，每天都在练习听力。 | Wǒ fēicháng xǐhuan, měitiān dōu zài liànxí tīnglì. | Mình rất thích, mỗi ngày đều luyện nghe.`;
  refreshAutoLevelLabel();
  showToast("Đã chèn mẫu câu ví dụ! 📝");
};

window.clearSubtitlesInput = function () {
  const textarea = document.getElementById('custom-video-subtitles');
  if (textarea) {
    textarea.value = '';
    textarea.focus();
    refreshAutoLevelLabel();
  }
};

window.autoGenerateSubtitlesPinyin = async function () {
  const textarea = document.getElementById('custom-video-subtitles');
  if (!textarea || !textarea.value.trim()) {
    showToast("Vui lòng nhập lời câu thoại chữ Hán trước!", true);
    return;
  }

  showToast("Đang tự động sinh Pinyin chuẩn...");
  const lines = textarea.value.split('\n');
  const processedLines = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      processedLines.push('');
      continue;
    }

    const parts = trimmed.split('|').map(p => p.trim());
    if (parts.length >= 2 && parts[1]) {
      processedLines.push(trimmed);
      continue;
    }

    let timePrefix = '';
    let hanziText = parts[0] || '';
    const timeMatch = hanziText.match(/^(\[[0-9:\s.-]+\]|[0-9:]+)\s*(.*)$/);
    if (timeMatch) {
      timePrefix = timeMatch[1] + ' ';
      hanziText = timeMatch[2];
    }

    try {
      const res = await fetch('/api/dictation/pinyin-helper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: hanziText })
      });
      if (res.ok) {
        const data = await res.json();
        const generatedPinyin = data.pinyin || '';
        const meaning = parts[2] || parts[1] || 'Câu luyện chép tiếng Trung';
        processedLines.push(`${timePrefix}${hanziText} | ${generatedPinyin} | ${meaning}`);
      } else {
        processedLines.push(trimmed);
      }
    } catch (e) {
      processedLines.push(trimmed);
    }
  }

  textarea.value = processedLines.join('\n');
  showToast("Đã sinh Pinyin tự động thành công! ✨");
};

// ==========================================
// INTERACTIVE SENTENCE TIMING ADJUSTMENT
// ==========================================

window.nudgeTiming = function (type, delta) {
  if (!currentLesson || !currentLesson.sentences[currentSentenceIdx]) return;
  const sent = currentLesson.sentences[currentSentenceIdx];

  if (type === 'start') {
    sent.startTime = Math.max(0, parseFloat((sent.startTime + delta).toFixed(2)));
    if (sent.startTime >= sent.endTime) sent.endTime = parseFloat((sent.startTime + 1.0).toFixed(2));
  } else if (type === 'end') {
    sent.endTime = Math.max(sent.startTime + 0.5, parseFloat((sent.endTime + delta).toFixed(2)));
  }

  updateTimingDisplay();
  showToast(`Mốc ${type === 'start' ? 'bắt đầu' : 'kết thúc'}: ${type === 'start' ? sent.startTime : sent.endTime}s`);
};

window.setTimingFromCurrent = function (type) {
  if (!ytPlayer || !ytPlayer.getCurrentTime || !currentLesson || !currentLesson.sentences[currentSentenceIdx]) return;
  const curTime = parseFloat(ytPlayer.getCurrentTime().toFixed(2));
  const sent = currentLesson.sentences[currentSentenceIdx];

  if (type === 'start') {
    sent.startTime = curTime;
    if (sent.startTime >= sent.endTime) sent.endTime = parseFloat((sent.startTime + 2.0).toFixed(2));
  } else if (type === 'end') {
    sent.endTime = Math.max(sent.startTime + 0.5, curTime);
  }

  updateTimingDisplay();
  showToast(`📍 Đã gán mốc ${type === 'start' ? 'Bắt Đầu' : 'Kết Thúc'} tại ${curTime}s`);
};

function updateTimingDisplay() {
  if (!currentLesson || !currentLesson.sentences[currentSentenceIdx]) return;
  const sent = currentLesson.sentences[currentSentenceIdx];

  const startEl = document.getElementById('timing-start-val');
  const endEl = document.getElementById('timing-end-val');
  if (startEl) startEl.textContent = `${sent.startTime.toFixed(2)}s`;
  if (endEl) endEl.textContent = `${sent.endTime.toFixed(2)}s`;
}

window.saveAdjustedTiming = function () {
  if (!currentLesson) return;
  const email = getCurrentUserEmail();

  // Save to local storage
  const localList = getLocalCustomVideos();
  const idx = localList.findIndex(l => l.id === currentLesson.id);
  if (idx >= 0) {
    localList[idx] = currentLesson;
    saveLocalCustomVideos(localList);
  }

  // Sync to server
  fetch('/api/dictation/save-lesson', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...currentLesson, isTimingUpdate: true })
  }).catch(err => console.warn("Save timing error:", err));

  renderSentenceNavigator();
  showToast("💾 Đã lưu mốc thời gian câu thoại thành công! 100% Khớp giọng nói");
};

// ==========================================
// MEDIA RECORDER & PRONUNCIATION ASSESSMENT
// ==========================================

function calculateSimilarity(str1, str2) {
  const s1 = cleanStr(str1);
  const s2 = cleanStr(str2);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1.0;

  const m = s1.length;
  const n = s2.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (s1[i - 1] === s2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }

  const distance = dp[m][n];
  const maxLen = Math.max(m, n);
  return Math.max(0, 1 - distance / maxLen);
}

async function startRecordingAudio(mode = 'shadowing') {
  if (isRecording) {
    stopRecordingAudio();
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });

    audioChunks = [];
    let options = {};
    if (typeof MediaRecorder !== 'undefined') {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        options = { mimeType: 'audio/webm;codecs=opus' };
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        options = { mimeType: 'audio/mp4' };
      }
    }

    mediaRecorder = new MediaRecorder(stream, options);
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        audioChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      if (audioChunks.length > 0) {
        const mime = mediaRecorder.mimeType || 'audio/webm';
        userRecordedBlob = new Blob(audioChunks, { type: mime });
        if (userRecordedAudioUrl) {
          try { URL.revokeObjectURL(userRecordedAudioUrl); } catch (e) { }
        }
        userRecordedAudioUrl = URL.createObjectURL(userRecordedBlob);
      }
      stream.getTracks().forEach(t => t.stop());
    };

    mediaRecorder.start(100);
    isRecording = true;
    recognizedTranscript = '';

    // Parallel Speech Recognition for Mandarin transcript
    if (SpeechRecognition) {
      try {
        const rec = new SpeechRecognition();
        rec.lang = 'zh-CN';
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 3;

        rec.onresult = (event) => {
          let str = '';
          for (let i = 0; i < event.results.length; i++) {
            str += event.results[i][0].transcript;
          }
          recognizedTranscript = str;
        };

        rec.onerror = (err) => {
          console.warn('SpeechRecognition error:', err);
        };

        rec.onend = () => {
          activeRecognition = null;
        };

        activeRecognition = rec;
        rec.start();
      } catch (e) {
        console.warn('Speech recognition parallel init failed:', e);
      }
    }

    // UI Updates
    recordingSeconds = 0;
    if (mode === 'shadowing') {
      const micBtn = document.getElementById('btn-shadow-mic');
      if (micBtn) micBtn.classList.add('recording');
      const liveBar = document.getElementById('shadow-recording-live-bar');
      const timerEl = document.getElementById('shadow-recording-timer');
      if (liveBar) liveBar.style.display = 'flex';
      if (timerEl) timerEl.textContent = '00:00';

      clearInterval(recordingTimerInterval);
      recordingTimerInterval = setInterval(() => {
        recordingSeconds++;
        const m = String(Math.floor(recordingSeconds / 60)).padStart(2, '0');
        const s = String(recordingSeconds % 60).padStart(2, '0');
        if (timerEl) timerEl.textContent = `${m}:${s}`;
      }, 1000);

      showToast("🔴 Đang ghi âm... Nói xong hãy bấm nút Mic lại để Chấm điểm!");
    } else if (mode === 'dubbing') {
      const micBtn = document.getElementById('btn-dub-mic');
      if (micBtn) micBtn.classList.add('recording');
      const liveBar = document.getElementById('dubbing-status-bar');
      const timerEl = document.getElementById('dubbing-timer');
      const statusMsg = document.getElementById('dubbing-status-msg');
      if (liveBar) liveBar.style.display = 'flex';
      if (statusMsg) statusMsg.textContent = 'Đang thu âm lồng tiếng... Khớp khẩu hình video';
      if (timerEl) timerEl.textContent = '00:00';

      clearInterval(recordingTimerInterval);
      recordingTimerInterval = setInterval(() => {
        recordingSeconds++;
        const m = String(Math.floor(recordingSeconds / 60)).padStart(2, '0');
        const s = String(recordingSeconds % 60).padStart(2, '0');
        if (timerEl) timerEl.textContent = `${m}:${s}`;
      }, 1000);

      // Play video snippet muted to help user synchronize lip movements
      if (ytPlayer && ytPlayer.seekTo && currentLesson?.sentences?.[currentSentenceIdx]) {
        const s = currentLesson.sentences[currentSentenceIdx];
        ytPlayer.seekTo(s.startTime, true);
        ytPlayer.mute();
        ytPlayer.playVideo();
        dubbingVideoSyncPlaying = true;
      }

      showToast("🔴 Đang thu âm lồng tiếng... Khớp khẩu hình video");
    }

  } catch (err) {
    console.error('Error starting media recording:', err);
    isRecording = false;
    showToast('Vui lòng cấp quyền Micro trên trình duyệt để ghi âm luyện nói!', true);
  }
}

function stopRecordingAudio() {
  if (!isRecording) return;
  isRecording = false;
  clearInterval(recordingTimerInterval);

  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try { mediaRecorder.stop(); } catch (e) { }
  }

  if (activeRecognition) {
    try { activeRecognition.stop(); } catch (e) { }
    activeRecognition = null;
  }

  if (dubbingVideoSyncPlaying && ytPlayer) {
    try {
      ytPlayer.pauseVideo();
      ytPlayer.unMute();
    } catch (e) { }
    dubbingVideoSyncPlaying = false;
  }

  // Reset Button & Live Bar UI
  const shadowMicBtn = document.getElementById('btn-shadow-mic');
  if (shadowMicBtn) shadowMicBtn.classList.remove('recording');
  const shadowLiveBar = document.getElementById('shadow-recording-live-bar');
  if (shadowLiveBar) shadowLiveBar.style.display = 'none';

  const dubMicBtn = document.getElementById('btn-dub-mic');
  if (dubMicBtn) dubMicBtn.classList.remove('recording');
  const dubLiveBar = document.getElementById('dubbing-status-bar');
  if (dubLiveBar) {
    const statusMsg = document.getElementById('dubbing-status-msg');
    if (statusMsg) statusMsg.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#10b981;"></i> Đã thu âm xong lời thoại! Bấm <strong>"Phát"</strong> để xem video lồng tiếng';
  }

  // Process and evaluate after a tiny delay so Blob is ready
  setTimeout(() => {
    if (currentMode === 'shadowing') {
      evaluateCurrentPronunciation();
    } else if (currentMode === 'dubbing') {
      showToast("✅ Đã thu âm xong! Bấm nút 'Phát' để xem thử video lồng tiếng");
    }
  }, 250);
}

function evaluateCurrentPronunciation() {
  const sent = currentLesson?.sentences?.[currentSentenceIdx];
  if (!sent) return;
  const info = getSentenceDisplayInfo(sent);

  const card = document.getElementById('shadow-assessment-card');
  const scoreValEl = document.getElementById('assessment-score-val');
  const scoreBadge = document.getElementById('assessment-score-badge');
  const verdictEl = document.getElementById('assessment-verdict-text');
  const spokenTextEl = document.getElementById('assessment-spoken-text');
  const targetBreakdownEl = document.getElementById('assessment-target-breakdown');

  if (!card) return;

  const targetHanzi = info.cleanHanzi;
  const spoken = (recognizedTranscript || '').trim();

  let similarity = 0;
  if (spoken) {
    similarity = calculateSimilarity(spoken, targetHanzi) ||
      calculateSimilarity(spoken, info.cleanPinyin);
  } else {
    // Không có giọng đọc được nhận diện -> 0 điểm
    similarity = 0;
  }

  const percent = Math.min(100, Math.max(0, Math.round(similarity * 100)));

  card.style.display = 'block';
  if (scoreValEl) scoreValEl.textContent = `${percent}%`;

  if (scoreBadge) {
    scoreBadge.classList.toggle('low', percent < 70);
  }

  if (verdictEl) {
    if (!spoken) {
      verdictEl.innerHTML = '⚠️ Chưa nhận diện được giọng đọc tiếng Trung. Bạn hãy bấm Mic và đọc to rõ ràng theo câu mẫu nhé!';
      currentStreak = 0;
      userAnswers[sent.id] = { isCorrect: false, score: 0, userAnswer: '' };
    } else if (percent >= 85) {
      verdictEl.innerHTML = '🌟 Xuất sắc! Phát âm rất chuẩn & tự nhiên!';
      totalScore += 10;
      currentStreak++;
      userAnswers[sent.id] = { isCorrect: true, score: 10, userAnswer: spoken };
    } else if (percent >= 70) {
      verdictEl.innerHTML = '👍 Tốt! Bạn đã phát âm đúng đại đa số từ.';
      totalScore += 5;
      currentStreak++;
      userAnswers[sent.id] = { isCorrect: true, score: 5, userAnswer: spoken };
    } else {
      verdictEl.innerHTML = '💪 Cần luyện tập thêm! Hãy nghe mẫu rồi thử lại.';
      currentStreak = 0;
      userAnswers[sent.id] = { isCorrect: false, score: 0, userAnswer: spoken };
    }
  }

  if (spokenTextEl) {
    spokenTextEl.textContent = spoken ? `"${spoken}"` : '(Đã ghi âm giọng nói - Bấm nút "Nghe lại giọng bạn" để nghe)';
  }

  if (targetBreakdownEl) {
    const chars = targetHanzi.split('');
    const cleanSpk = cleanStr(spoken);
    const spans = chars.map(c => {
      if (/[\u4e00-\u9fa5]/.test(c)) {
        const isMatched = cleanSpk.includes(cleanStr(c)) || percent >= 80;
        return `<span class="${isMatched ? 'char-match-correct' : 'char-match-wrong'}" title="${isMatched ? 'Đúng' : 'Cần chú ý phát âm'}">${c}</span>`;
      }
      return c;
    });
    targetBreakdownEl.innerHTML = spans.join('');
  }

  // Thêm nút Câu tiếp theo sau khi chấm điểm
  const existingNextBtn = document.getElementById('shadow-assessment-next-wrap');
  if (!existingNextBtn && card) {
    const wrap = document.createElement('div');
    wrap.id = 'shadow-assessment-next-wrap';
    wrap.style.cssText = 'display: flex; justify-content: center; margin-top: 14px;';
    wrap.innerHTML = `<button onclick="window.nextSentence()" class="dict-shadow-next-btn" style="border: none; font-weight: 800; padding: 10px 24px; border-radius: 12px; font-size: 0.92rem; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 4px 14px rgba(16,185,129,0.35);"><i class="fa-solid fa-arrow-right"></i> Câu tiếp theo</button>`;
    card.appendChild(wrap);
  }

  renderCurrentSentenceHeaderStats();
  showToast(`🎯 Điểm phát âm: ${percent}%! Đã lưu file ghi âm của bạn`);
}

function evaluatePronunciation() {
  if (isRecording) {
    stopRecordingAudio();
  } else {
    evaluateCurrentPronunciation();
  }
}

function toggleSpeechRecording() {
  if (isRecording) {
    stopRecordingAudio();
  } else {
    startRecordingAudio('shadowing');
  }
}

function toggleDubRecording() {
  if (isRecording) {
    stopRecordingAudio();
  } else {
    startRecordingAudio('dubbing');
  }
}

function playUserRecordingAudio() {
  if (userRecordedAudioUrl) {
    const audio = new Audio(userRecordedAudioUrl);
    audio.play().catch(e => console.warn('User audio play error:', e));
    showToast("▶️ Đang phát lại giọng nói của bạn...");
  } else {
    showToast("Chưa có đoạn ghi âm nào! Bấm nút Mic để nói trước nhé", true);
  }
}

function playUserOrModelAudio() {
  if (userRecordedAudioUrl) {
    playUserRecordingAudio();
  } else {
    speakCurrentSentence();
  }
}

function previewDubbing() {
  if (!userRecordedAudioUrl) {
    showToast("Vui lòng bấm Mic thu âm lời thoại trước khi phát thử!", true);
    return;
  }
  const sent = currentLesson?.sentences?.[currentSentenceIdx];
  if (!sent || !ytPlayer || !ytPlayer.seekTo) return;

  stopDubbingPreview();

  ytPlayer.seekTo(sent.startTime, true);
  ytPlayer.mute();
  ytPlayer.playVideo();
  dubbingPreviewPlaying = true;
  startPlaybackWatcher();

  dubbingPreviewAudio = new Audio(userRecordedAudioUrl);
  dubbingPreviewAudio.play().catch(e => console.warn(e));

  showToast("🎬 Đang phát video lồng tiếng kèm nhịp Karaoke & giọng của bạn!");
}

function getSelectedCategoryAndLevel() {
  const select = document.getElementById('dict-category-filter');
  if (select && select.value) {
    const val = select.value;
    if (val.startsWith('level:')) {
      return { cat: 'all', lvl: val.replace('level:', ''), status: 'all' };
    }
    if (val.startsWith('cat:')) {
      return { cat: val.replace('cat:', ''), lvl: 'all', status: 'all' };
    }
    if (val.startsWith('status:')) {
      return { cat: 'all', lvl: 'all', status: val.replace('status:', '') };
    }
    return { cat: 'all', lvl: 'all', status: 'all' };
  }
  const activeCatBtn = document.querySelector('.cat-pill-btn.active');
  return {
    cat: activeCatBtn?.dataset.cat || 'all',
    lvl: activeCatBtn?.dataset.level || 'all',
    status: 'all'
  };
}

// Delete Custom Video
window.deleteCustomVideo = async function (lessonId) {
  const lesson = allLessons.find(l => l.id === lessonId);
  const title = lesson ? lesson.title : 'video này';
  if (!confirm(`Bạn có chắc chắn muốn xóa "${title}" khỏi danh sách video của bạn không?`)) {
    return;
  }

  const email = getCurrentUserEmail();

  // 1. Remove from allLessons
  allLessons = allLessons.filter(l => l.id !== lessonId);

  // 2. Remove from localStorage
  const localList = getLocalCustomVideos().filter(l => l.id !== lessonId);
  saveLocalCustomVideos(localList);

  // 3. Delete from backend
  try {
    await fetch(`/api/dictation/lessons/${lessonId}?userEmail=${encodeURIComponent(email)}`, {
      method: 'DELETE'
    });
  } catch (e) {
    console.warn("Delete server error:", e);
  }

  // 4. Update UI
  updateMyVideosBadge();
  const { cat, lvl } = getSelectedCategoryAndLevel();
  const searchVal = document.getElementById('dict-search-input')?.value.trim() || '';
  filterLessons(cat, lvl, searchVal);

  showToast("Đã xóa video khỏi danh sách của bạn! 🗑️");
};

// ==========================================
// COMPLETED VIDEOS TRACKING (Hình 3 & 4)
// ==========================================

function getCompletedVideos() {
  const email = getCurrentUserEmail();
  try {
    return JSON.parse(localStorage.getItem(`completed_dictation_videos_${email}`) || '[]');
  } catch {
    return [];
  }
}

function isLessonCompleted(lessonId) {
  return getCompletedVideos().includes(lessonId);
}

async function handleLessonVideoEnded() {
  if (!currentLesson || hasRecordedCompletionForCurrentSession) return;
  hasRecordedCompletionForCurrentSession = true;

  console.log(`[Video Dictation] Video completed for lesson: ${currentLesson.id}`);

  // 1. Tự động đánh dấu hoàn thành cho cá nhân học viên nếu chưa xong
  const email = getCurrentUserEmail();
  const storageKey = `completed_dictation_videos_${email}`;
  let list = getCompletedVideos();
  if (!list.includes(currentLesson.id)) {
    list.push(currentLesson.id);
    localStorage.setItem(storageKey, JSON.stringify(list));
    updateWorkspaceCompletedButton();
    if (getCloudUserEmail()) {
      queueCloudAppStateSave('dictation', { completedVideos: list, updatedAt: Date.now() }, { immediate: true });
    }
  }

  // 2. Tăng studyCount tại chỗ ngay lập tức trên UI (Optimistic Update)
  currentLesson.studyCount = (currentLesson.studyCount || 0) + 1;
  const learnersEl = document.getElementById('workspace-lesson-learners-count');
  if (learnersEl) {
    learnersEl.textContent = currentLesson.studyCount.toLocaleString('vi-VN');
  }

  // Cập nhật trong allLessons và filteredLessons
  const matchInAll = allLessons.find(l => l.id === currentLesson.id);
  if (matchInAll) matchInAll.studyCount = currentLesson.studyCount;

  // 3. Hiển thị thông báo chúc mừng
  showToast(currentLesson.part < currentLesson.partCount
    ? `🎉 Bạn đã học hết Phần ${currentLesson.part}/${currentLesson.partCount}! Bấm "Phần ${currentLesson.part + 1}" để học tiếp.`
    : `🎉 Tuyệt vời! Bạn đã xem hết clip! Hệ thống đã ghi nhận thêm 1 lượt học.`);

  // 4. Gửi request lên Server ghi nhận
  try {
    const res = await fetch('/api/dictation/record-completion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lessonId: currentLesson.id,
        userEmail: email
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.studyCount === 'number') {
        currentLesson.studyCount = data.studyCount;
        if (matchInAll) matchInAll.studyCount = data.studyCount;
        if (learnersEl) learnersEl.textContent = data.studyCount.toLocaleString('vi-VN');
      }
    }
  } catch (err) {
    console.warn("Could not sync video completion to server:", err);
  }
}

function toggleLessonCompleted(lessonId, event) {
  if (event) event.stopPropagation();
  const email = getCurrentUserEmail();
  const storageKey = `completed_dictation_videos_${email}`;
  let list = getCompletedVideos();
  const idx = list.indexOf(lessonId);
  if (idx !== -1) {
    list.splice(idx, 1);
    showToast("Đã bỏ đánh dấu hoàn thành!");
  } else {
    list.push(lessonId);
    showToast("🎉 Đã lưu video vào danh sách ĐÃ HOÀN THÀNH!");
    fetch('/api/dictation/record-completion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonId, userEmail: email })
    }).then(r => r.json()).then(data => {
      if (data && typeof data.studyCount === 'number') {
        const les = allLessons.find(l => l.id === lessonId);
        if (les) les.studyCount = data.studyCount;
        renderCatalogGrid();
      }
    }).catch(() => {});
  }
  localStorage.setItem(storageKey, JSON.stringify(list));
  if (getCloudUserEmail()) {
    queueCloudAppStateSave('dictation', { completedVideos: list, updatedAt: Date.now() }, { immediate: true });
  }
  renderCatalogGrid();
  updateWorkspaceCompletedButton();
}

function updateWorkspaceCompletedButton() {
  const btn = document.getElementById('workspace-btn-toggle-completed');
  if (!btn || !currentLesson) return;
  const isCompleted = isLessonCompleted(currentLesson.id);
  if (isCompleted) {
    btn.classList.add('completed');
    btn.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span id="workspace-btn-completed-text">Đã học xong</span>`;
  } else {
    btn.classList.remove('completed');
    btn.innerHTML = `<i class="fa-solid fa-check"></i> <span id="workspace-btn-completed-text">Đánh dấu đã học</span>`;
  }
}

function toggleCurrentLessonCompleted() {
  if (!currentLesson) return;
  toggleLessonCompleted(currentLesson.id);
  updateWorkspaceCompletedButton();
}

// ==========================================
// CATALOG & LESSON SELECTION
// ==========================================

function renderCatalogGrid() {
  const grid = document.getElementById('dict-lessons-catalog-grid');
  if (!grid) return;

  const topBadge = document.getElementById('dict-top-nav-video-count-badge');
  if (topBadge && allLessons.length > 0) {
    topBadge.innerHTML = `<i class="fa-solid fa-fire"></i> ${allLessons.length} Video Mới`;
  }

  const bannerVideoCountEl = document.getElementById('dict-banner-video-count');
  if (bannerVideoCountEl && allLessons.length > 0) {
    bannerVideoCountEl.textContent = allLessons.length;
  }

  const bannerSentenceCountEl = document.getElementById('dict-banner-sentence-count');
  if (bannerSentenceCountEl && allLessons.length > 0) {
    const totalSentences = allLessons.reduce((sum, l) => sum + (l.sentences?.length || 0), 0);
    bannerSentenceCountEl.textContent = `${totalSentences}+`;
  }

  grid.innerHTML = '';
  const email = getCurrentUserEmail();
  const { cat } = getSelectedCategoryAndLevel();
  const isMyVideosTab = cat === 'my_videos';

  if (filteredLessons.length === 0) {
    if (isMyVideosTab) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-muted); background: rgba(255,255,255,0.03); border: 1.5px dashed rgba(56, 189, 248, 0.4); border-radius: 20px;">
          <div style="font-size: 3.2rem; margin-bottom: 14px;">🎬</div>
          <h3 style="color: #38bdf8; font-size: 1.3rem; margin-bottom: 8px; font-weight: 800;">Bạn Chưa Có Video Cá Nhân Nào</h3>
          <p style="max-width: 520px; margin: 0 auto 16px auto; font-size: 0.92rem; color: var(--text-secondary); line-height: 1.55;">
            Dán bất kỳ link video YouTube nào để AI tự động trích xuất phụ đề, căn mốc giọng nói và tạo bài luyện chép chính tả & Shadowing cho riêng bạn!
          </p>
          <button class="btn btn-primary" onclick="window.openAddVideoModal()" style="background: linear-gradient(135deg, #0284c7, #2563eb); border: none; color: #ffffff; padding: 10px 22px; border-radius: 12px; font-weight: 700; font-size: 0.9rem; cursor: pointer; display: inline-flex; align-items: center; gap: 8px;">
            <i class="fa-brands fa-youtube"></i> Thêm Video YouTube Ngay
          </button>
        </div>
      `;
    } else {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--text-muted);">
          <i class="fa-solid fa-video-slash" style="font-size: 3rem; margin-bottom: 16px; opacity: 0.5;"></i>
          <h3>Không tìm thấy video nào phù hợp</h3>
          <p>Vui lòng thử chọn danh mục hoặc cấp độ khác để xem danh sách bài học!</p>
        </div>
      `;
    }
    return;
  }

  filteredLessons.forEach(lesson => {
    const isUserVideo = lesson.isCustom === true || (lesson.userEmail && (lesson.userEmail === email || lesson.userEmail === 'guest'));
    const isCompleted = isLessonCompleted(lesson.id);

    const card = document.createElement('div');
    card.className = `dict-lesson-card glass-panel ${isCompleted ? 'lesson-completed' : ''}`;
    card.innerHTML = `
      <div class="dict-card-thumb-wrap">
        <img src="${lesson.thumbnail || `https://img.youtube.com/vi/${lesson.youtubeId}/hqdefault.jpg`}" alt="${lesson.title}" loading="lazy">
        <span class="dict-card-dur-badge"><i class="fa-regular fa-clock"></i> ${getLessonFormattedDuration(lesson)}</span>
        <span class="dict-card-level-badge level-${lesson.level || '1'}">${lesson.levelText || `HSK ${lesson.level || 1}`}</span>
        ${isCompleted ? `<span class="dict-completed-badge" style="position: absolute; top: 10px; left: 10px; z-index: 4;"><i class="fa-solid fa-circle-check"></i> Đã Xong</span>` : ''}
        <button class="dict-card-play-overlay-btn" title="Bắt đầu luyện tập">
          <i class="fa-solid fa-play"></i>
        </button>
      </div>
      <div class="dict-card-body">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          ${isUserVideo
        ? `<span class="dict-card-cat-badge dict-my-badge"><i class="fa-solid fa-user-check"></i> Video Của Tôi</span>`
        : `<span class="dict-card-cat-badge"><i class="fa-solid fa-tag"></i> ${lesson.category || 'Tổng Hợp'}</span>`
      }
          <div style="display: flex; align-items: center; gap: 6px;">
            <button class="btn-toggle-completed ${isCompleted ? 'completed' : ''}" onclick="event.stopPropagation(); window.toggleLessonCompleted('${lesson.id}', event)" title="${isCompleted ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu đã hoàn thành'}">
              <i class="fa-solid ${isCompleted ? 'fa-circle-check' : 'fa-check'}"></i> ${isCompleted ? 'Đã học' : 'Xong'}
            </button>
            ${isUserVideo ? `
              <button class="btn-delete-custom-video" onclick="event.stopPropagation(); window.deleteCustomVideo('${lesson.id}')" title="Xóa video khỏi danh sách của bạn">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            ` : ''}
          </div>
        </div>
        <h3 class="dict-card-title" style="margin-bottom: 12px;">${lesson.title}</h3>
        <div class="dict-card-footer">
          <div class="dict-card-meta-wrap">
            <span class="dict-card-sentences-count"><i class="fa-solid fa-list-ol"></i> ${lesson.sentences?.length || 0} câu thoại</span>
            <span class="dict-card-learners-count" title="Số lượt người đã học xong clip"><i class="fa-solid fa-user-graduate"></i> ${(lesson.studyCount || 0).toLocaleString('vi-VN')} người học</span>
          </div>
          <button class="btn btn-primary btn-sm btn-start-study" style="${currentMode === 'shadowing' ? 'background: linear-gradient(135deg, #10b981, #059669);' : ''}">
            <i class="fa-solid ${currentMode === 'shadowing' ? 'fa-microphone' : 'fa-pencil'}"></i> ${currentMode === 'shadowing' ? 'Luyện Shadowing' : 'Luyện Nghe Chép'}
          </button>
        </div>
      </div>
    `;

    card.addEventListener('click', () => {
      openLessonWorkspace(lesson);
    });

    grid.appendChild(card);
  });
}

function filterLessons(category = 'all', level = 'all', keyword = '', status = 'all') {
  const email = getCurrentUserEmail();
  const completedList = getCompletedVideos();
  filteredLessons = allLessons.filter(l => {
    let matchCat = false;
    if (category === 'all') {
      matchCat = true;
    } else if (category === 'my_videos') {
      matchCat = l.isCustom === true || (l.userEmail && (l.userEmail === email || l.userEmail === 'guest'));
    } else {
      matchCat = l.category === category;
    }

    const matchLvl = (level === 'all') || (String(l.level) === String(level));
    const matchKey = !keyword || l.title.toLowerCase().includes(keyword.toLowerCase()) || (l.description && l.description.toLowerCase().includes(keyword.toLowerCase()));
    
    let matchStatus = true;
    const isDone = completedList.includes(l.id);
    if (status === 'completed') matchStatus = isDone;
    if (status === 'uncompleted') matchStatus = !isDone;

    return matchCat && matchLvl && matchKey && matchStatus;
  });
  renderCatalogGrid();
}

function openLessonWorkspace(lesson) {
  if (lesson && parseInt(lesson.level) > 1 && typeof window.isUserVip === 'function' && !window.isUserVip()) {
    if (typeof window.requireVip === 'function') {
      return window.requireVip(`Video Nghe Chép Chính Tả HSK ${lesson.level}`);
    }
  }
  currentLesson = lesson;
  currentSentenceIdx = 0;
  lastPausedSentenceIdx = -1;
  totalScore = 0;
  currentStreak = 0;
  userAnswers = {};
  shadowSubMode = 'sentence';

  const catalogView = document.getElementById('dict-catalog-view');
  const workspaceView = document.getElementById('dict-workspace-view');

  if (catalogView) catalogView.style.display = 'none';
  if (workspaceView) workspaceView.style.display = 'block';
  document.body.classList.add('in-workspace');

  // Set titles & breadcrumb
  const titleEl = document.getElementById('workspace-lesson-title');
  if (titleEl) titleEl.textContent = lesson.title;

  const levelBadge = document.getElementById('workspace-lesson-level-badge');
  if (levelBadge) {
    levelBadge.textContent = lesson.levelText || `HSK ${lesson.level || 1}`;
    levelBadge.className = `level-badge level-${lesson.level || '1'}`;
  }

  // Update Learners Count in Workspace
  const learnersEl = document.getElementById('workspace-lesson-learners-count');
  if (learnersEl) {
    learnersEl.textContent = (lesson.studyCount || 0).toLocaleString('vi-VN');
  }

  // Reset completion trigger for this video session
  hasRecordedCompletionForCurrentSession = false;
  partEndPaused = false;

  const nextPartBtn = document.getElementById('workspace-next-part-btn');
  if (nextPartBtn) {
    const next = findNextPart(lesson);
    nextPartBtn.style.display = next ? 'inline-flex' : 'none';
    if (next) nextPartBtn.innerHTML = `Phần ${next.part}/${next.partCount} <i class="fa-solid fa-forward-step"></i>`;
  }

  // Update Completed Button in Workspace
  updateWorkspaceCompletedButton();

  // Switch to selected mode (dictation)
  switchMode(currentMode || 'dictation');

  // Populate Dubbing roles from speakers
  populateDubbingRoles(lesson);
  setShadowSubMode('sentence');

  // Load custom timing adjustments cache if exists
  try {
    const cacheKey = `hongtai_dictation_timing_${lesson.id}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const timingMap = JSON.parse(cached);
      timingMap.forEach(item => {
        const s = lesson.sentences.find(x => x.id === item.id);
        if (s) {
          s.startTime = item.startTime;
          s.endTime = item.endTime;
        }
      });
    }
  } catch (e) { }

  // Setup YouTube player
  setupPlayerForVideo(lesson.youtubeId);
  renderCurrentSentence();

  // Populate lesson notes if available
  const noteBox = document.getElementById('workspace-lesson-note-box');
  const noteContent = document.getElementById('workspace-lesson-note-content');
  if (noteBox && noteContent) {
    if (lesson.note && lesson.note.trim()) {
      noteContent.textContent = lesson.note.trim();
      noteBox.style.display = 'block';
    } else {
      noteBox.style.display = 'none';
    }
  }

  // Scroll to workspace top
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.openNextPart = function () {
  const next = findNextPart(currentLesson);
  if (!next) return;
  stopPlaybackWatcher();
  openLessonWorkspace(next);
};

function returnToCatalog() {
  document.body.classList.remove('in-workspace');
  if (ytPlayer && ytPlayer.pauseVideo) {
    try { ytPlayer.pauseVideo(); } catch (e) { }
  }
  stopPlaybackWatcher();

  const catalogView = document.getElementById('dict-catalog-view');
  const workspaceView = document.getElementById('dict-workspace-view');

  if (catalogView) catalogView.style.display = 'block';
  if (workspaceView) workspaceView.style.display = 'none';
}

// ==========================================
// ADD CUSTOM YOUTUBE VIDEO MODAL (SẮP RA MẮT)
// ==========================================

function showComingSoonNotice(featureName = 'Thêm Video YouTube') {
  let modal = document.getElementById('coming-soon-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'coming-soon-modal';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'display: flex; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.8); backdrop-filter: blur(8px); z-index: 99999; align-items: center; justify-content: center; padding: 20px;';
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div class="system-dark-modal-card" style="background: linear-gradient(145deg, #0f172a, #1e293b) !important; border: 1.5px solid rgba(255,255,255,0.18) !important; border-radius: 22px; width: 90%; max-width: 440px; padding: 28px; text-align: center; color: #ffffff !important; position: relative; box-shadow: 0 25px 60px rgba(0,0,0,0.8);">
      <button onclick="document.getElementById('coming-soon-modal').style.display='none'" style="position: absolute; top: 14px; right: 14px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); color: #f8fafc; font-size: 1.3rem; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer;">&times;</button>
      <div style="font-size: 3.2rem; margin-bottom: 12px;">🚀</div>
      <h3 style="font-size: 1.3rem; font-weight: 800; margin-bottom: 8px; color: #fbbf24;">${featureName}</h3>
      <p style="font-size: 0.92rem; color: #cbd5e1; margin-bottom: 22px; line-height: 1.55;">Chức năng tự thêm video YouTube tùy thích đang được đội ngũ hoàn thiện và sẽ sớm ra mắt trong các bản cập nhật tiếp theo!</p>
      <button class="btn btn-primary" onclick="document.getElementById('coming-soon-modal').style.display='none'" style="background: linear-gradient(135deg, #0284c7, #2563eb); border: none; color: #ffffff; padding: 12px 24px; border-radius: 12px; font-weight: 700; cursor: pointer; width: 100%; font-size: 0.95rem;">Đã hiểu</button>
    </div>
  `;
  modal.style.display = 'flex';
}

function openAddVideoModal() {
  const modal = document.getElementById('dict-add-video-modal');
  if (modal) {
    modal.style.display = 'flex';
    setTimeout(() => {
      document.getElementById('custom-video-url')?.focus();
    }, 100);
  }
}

function closeAddVideoModal() {
  const modal = document.getElementById('dict-add-video-modal');
  if (modal) modal.style.display = 'none';
  const comingSoon = document.getElementById('coming-soon-modal');
  if (comingSoon) comingSoon.style.display = 'none';
}

window.showComingSoonNotice = showComingSoonNotice;
window.openAddVideoModal = openAddVideoModal;
window.closeAddVideoModal = closeAddVideoModal;

function parseTimeToSeconds(timeStr) {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(':').map(Number);
  if (parts.some(isNaN)) return null;
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  } else if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else if (parts.length === 1) {
    return parts[0];
  }
  return null;
}

async function handleSaveCustomVideo(e) {
  e.preventDefault();
  const urlInput = document.getElementById('custom-video-url').value.trim();
  const titleInput = document.getElementById('custom-video-title').value.trim();
  const levelChoice = document.getElementById('custom-video-level').value;
  const catInput = document.getElementById('custom-video-cat').value;
  const rawSubtitles = document.getElementById('custom-video-subtitles').value.trim();

  // Extract YouTube ID
  const ytId = extractYouTubeId(urlInput);
  if (!ytId) {
    showToast("Link YouTube không hợp lệ! Vui lòng kiểm tra lại.", true);
    return;
  }
  if (subtitlesBusy) {
    showToast("Đang xử lý phụ đề, chờ xong rồi bấm lưu nhé!", true);
    return;
  }

  let sentences = [];
  if (rawSubtitles) {
    // 1. Detect SRT / VTT formats
    let parsedUnits = [];
    const isCueText = isSubtitleFile(rawSubtitles);
    if (isCueText) {
      parsedUnits = parseSubtitleCues(rawSubtitles).map(c => ({ startTime: c.start, endTime: c.end, textLine: c.text }));
    }

    // 2. If not SRT, handle YouTube 2-line transcript and normal lines
    if (!isCueText) {
      const timeOnlyRegex = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;
      const rawLines = rawSubtitles.split('\n').map(l => l.trim()).filter(Boolean);
      const lines = [];
      let i = 0;
      while (i < rawLines.length) {
        if (timeOnlyRegex.test(rawLines[i]) && rawLines[i + 1] && !timeOnlyRegex.test(rawLines[i + 1])) {
          lines.push(rawLines[i] + ' ' + rawLines[i + 1]);
          i += 2;
        } else {
          lines.push(rawLines[i]);
          i++;
        }
      }

      let curTime = 2.0;
      for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx];
        let startTime = null;
        let endTime = null;
        let textLine = line;

        // A. Range bracket: [00:12 - 00:18] or 00:12 - 00:18
        // (greedy, whitespace-free number groups: the old lazy groups stopped after one digit,
        //  turning the end time into 0 and leaking "0:40.800]" into the text)
        const rangeMatch = line.match(/^\[?\s*(\d{1,3}(?::\d{1,2}){0,2}(?:[.,]\d+)?)\s*(?:-->|-|–|—|to)\s*(\d{1,3}(?::\d{1,2}){0,2}(?:[.,]\d+)?)\s*\]?\s*(.*)$/i);
        if (rangeMatch && rangeMatch[1] && rangeMatch[2]) {
          startTime = parseTimeToSeconds(rangeMatch[1].replace(',', '.'));
          endTime = parseTimeToSeconds(rangeMatch[2].replace(',', '.'));
          textLine = rangeMatch[3];
        } else {
          // B. Single timestamp prefix: [0:17] text or 0:17 text
          const singleMatch = line.match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?)\]?\s*(.*)$/);
          if (singleMatch) {
            startTime = parseTimeToSeconds(singleMatch[1]);
            textLine = singleMatch[2];
            if (idx + 1 < lines.length) {
              const nextSingle = lines[idx + 1].match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?)\]?/);
              if (nextSingle) {
                const nextStart = parseTimeToSeconds(nextSingle[1]);
                if (nextStart && nextStart > startTime) endTime = nextStart;
              }
            }
          }
        }

        if (startTime === null || isNaN(startTime)) startTime = curTime;
        const duration = Math.max(3, Math.min(10, textLine.length * 0.55));
        if (endTime === null || isNaN(endTime) || endTime <= startTime) {
          endTime = parseFloat((startTime + duration).toFixed(1));
        }
        curTime = endTime + 0.6;
        parsedUnits.push({ startTime, endTime, textLine });
      }
    }

    for (let idx = 0; idx < parsedUnits.length; idx++) {
      const u = parsedUnits[idx];
      let textLine = (u.textLine || '').replace(/^\[[\d:.\s-]+\]\s*/, '').trim();
      const parts = textLine.split('|').map(p => p.trim());
      let hanzi = (parts[0] || '').replace(/^\[[\d:.\s-]+\]\s*/, '').trim();
      let pinyin = parts[1] || '';
      let meaning = parts[2] || (parts.length === 2 && !/[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(parts[1]) ? parts[1] : 'Câu luyện chép tiếng Trung');
      const original = parts[3] || ''; // the words spoken in a video that is not in Chinese

      if (!pinyin && hanzi) {
        try {
          const res = await fetch('/api/dictation/pinyin-helper', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: hanzi })
          });
          if (res.ok) {
            const d = await res.json();
            pinyin = d.pinyin || '';
          }
        } catch (err) { }
      }

      const cleanHanzi = hanzi.replace(/[^\u4e00-\u9fa5]/g, '');
      const keywords = [];
      if (cleanHanzi.length >= 2) {
        keywords.push(cleanHanzi.slice(0, Math.min(2, cleanHanzi.length)));
        if (cleanHanzi.length >= 4) {
          keywords.push(cleanHanzi.slice(2, 4));
        }
      } else if (cleanHanzi.length === 1) {
        keywords.push(cleanHanzi);
      }

      sentences.push({
        id: idx + 1,
        startTime: parseFloat(u.startTime.toFixed(3)),
        endTime: parseFloat(u.endTime.toFixed(3)),
        hanzi: hanzi || `Câu ${idx + 1}`,
        pinyin: pinyin,
        meaning: meaning,
        ...(original ? { original } : {}),
        keywords: keywords.length > 0 ? keywords : [hanzi.slice(0, 1)],
        blankIndices: [0]
      });
    }
  } else {
    // If user clicked Save without clicking AI Extract first, auto-run AI extraction
    showToast("🔍 Đang tự động trích xuất lời thoại chuẩn xác từ video bằng AI...");
    await window.autoGenerateAllWithAI();
    const updatedSubtitles = document.getElementById('custom-video-subtitles')?.value.trim();
    if (!updatedSubtitles) {
      showToast("Không tìm thấy giọng nói con người trong video để tạo bài học!", true);
      return;
    }
    return handleSaveCustomVideo(e);
  }

  if (sentences.length === 0) {
    showToast("Không phát hiện câu thoại hợp lệ nào từ video. Vui lòng chọn video có giọng nói hoặc lời bài hát!", true);
    return;
  }

  let durationSeconds = 0;
  if (window._lastExtractedVideoDuration && typeof window._lastExtractedVideoDuration === 'number' && window._lastExtractedVideoDuration > 0) {
    durationSeconds = window._lastExtractedVideoDuration;
  } else if (sentences.length > 0) {
    const maxEnd = sentences.reduce((max, s) => Math.max(max, s.endTime || 0), 0);
    durationSeconds = Math.ceil(maxEnd);
  }
  const calculatedDuration = durationSeconds > 0 ? formatSecondsToDuration(durationSeconds) : '02:00';

  const level = levelChoice !== 'auto' ? levelChoice
    : String(detectHskLevel(titleInput, ytId, sentences.map(s => s.hanzi).join('')) || 3);

  const email = getCurrentUserEmail();
  const stamp = Date.now();
  const wholeLesson = {
    id: `dict_custom_${stamp}`,
    title: titleInput || `Video Luyện Chép (${ytId})`,
    youtubeId: ytId,
    duration: calculatedDuration,
    level: level,
    levelText: `HSK ${level}`,
    category: catInput,
    thumbnail: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
    description: `Video cá nhân được thêm bởi ${currentUser?.name || email}.`,
    isCustom: true,
    userEmail: email,
    createdAt: new Date().toISOString(),
    sentences: sentences
  };

  // A long video is saved as several lessons of at most PART_SIZE sentences
  const chunks = splitIntoParts(sentences, PART_SIZE);
  const newLessons = chunks.length === 1 ? [wholeLesson] : chunks.map((chunk, i) => ({
    ...wholeLesson,
    id: `dict_custom_${stamp}_p${i + 1}`,
    title: `${wholeLesson.title} (Phần ${i + 1}/${chunks.length})`,
    duration: Math.round(chunk[chunk.length - 1].endTime - chunk[0].startTime),
    part: i + 1,
    partCount: chunks.length,
    sentences: chunk.map((s, j) => ({ ...s, id: j + 1 }))
  }));

  // Deduplicate existing entry for this user and youtubeId
  allLessons = allLessons.filter(l => !(l.youtubeId === ytId && l.userEmail === email));
  let localList = getLocalCustomVideos();
  localList = localList.filter(l => !(l.youtubeId === ytId && l.userEmail === email));

  // 1. Add to allLessons
  allLessons.unshift(...newLessons);

  // 2. Save to local storage
  localList.unshift(...newLessons);
  saveLocalCustomVideos(localList);

  // 3. Sync to server: one at a time (it rewrites one file), last part first so Part 1 ends up on top
  (async () => {
    for (const lesson of [...newLessons].reverse()) {
      await fetch('/api/dictation/save-lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lesson)
      });
    }
  })().catch(err => console.warn("Sync new lesson error:", err));
  window._lastExtractedVideoDuration = 0;

  // 4. Update UI
  updateMyVideosBadge();
  closeAddVideoModal();

  // Reset form
  document.getElementById('custom-video-form').reset();
  setTimingNote(null);
  const previewBox = document.getElementById('custom-video-preview-box');
  if (previewBox) previewBox.style.display = 'none';

  // Automatically switch to "Video Của Tôi" tab
  document.querySelectorAll('.cat-pill-btn').forEach(b => b.classList.remove('active'));
  const myPill = document.getElementById('my-videos-pill');
  if (myPill) myPill.classList.add('active');

  filterLessons('my_videos', 'all');
  const levelNote = levelChoice === 'auto' ? ` (tự động phân HSK ${level})` : '';
  showToast(newLessons.length > 1
    ? `🎉 Video dài đã được chia thành ${newLessons.length} phần trong "Video Của Tôi"${levelNote}!`
    : `🎉 Đã thêm video vào danh sách của bạn thành công${levelNote}!`);
  setTimeout(() => {
    openLessonWorkspace(newLessons[0]);
  }, 350);
}

// ==========================================
// INITIALIZATION ON DOM READY
// ==========================================

async function initVideoDictationPage() {
  initCurrentUser();
  initYouTubeAPI();

  // Fetch Lessons from Backend API
  let serverLessons = [];
  try {
    const res = await fetch('/api/dictation/lessons');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        serverLessons = data;
      } else {
        serverLessons = DEFAULT_LESSONS;
      }
    } else {
      serverLessons = DEFAULT_LESSONS;
    }
  } catch (e) {
    console.warn("Using default fallback lessons:", e);
    serverLessons = DEFAULT_LESSONS;
  }

  // Merge server lessons with local custom lessons
  const localCustom = getLocalCustomVideos();
  const map = new Map(); // Key: ID
  const ytEmailMap = new Set(); // Key: youtubeId_userEmail + part (the parts of a long video share the first two)
  const videoKey = l => `${l.youtubeId}_${l.userEmail}_${l.part || 1}_${l.partCount || 1}`;

  serverLessons.forEach(l => {
    map.set(l.id, l);
    if (l.youtubeId && l.userEmail) ytEmailMap.add(videoKey(l));
  });

  localCustom.forEach(l => {
    const compositeKey = videoKey(l);
    if (!map.has(l.id) && !ytEmailMap.has(compositeKey)) {
      map.set(l.id, l);
      if (l.youtubeId && l.userEmail) ytEmailMap.add(compositeKey);
    }
  });

  allLessons = Array.from(map.values());
  updateMyVideosBadge();

  // Check URL mode parameter (shadowing vs dictation)
  const params = new URLSearchParams(window.location.search);
  const urlMode = params.get('mode');
  const typeTabsEl = document.getElementById('dict-main-type-tabs');

  if (urlMode === 'shadowing') {
    currentMode = 'shadowing';
  } else {
    currentMode = 'dictation';
  }
  applyAutoPauseDefaultForMode(currentMode);

  // Hiện 2 tab lựa chọn: Nghe chép theo Video vs Nghe chép Đoạn ngắn HSK
  if (typeTabsEl) typeTabsEl.style.display = 'flex';

  document.querySelectorAll('.mode-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === currentMode);
  });

  const bannerTag = document.getElementById('dict-banner-tag');
  const bannerTitle = document.getElementById('dict-banner-title');
  const bannerDesc = document.getElementById('dict-banner-desc');
  const heading = document.getElementById('dict-catalog-heading');
  const subheading = document.getElementById('dict-catalog-subheading');
  if (currentMode === 'shadowing') {
    if (bannerTag) bannerTag.innerHTML = '<i class="fa-solid fa-microphone"></i> SHADOWING';
    if (bannerTitle) bannerTitle.textContent = 'Luyện Shadowing Video';
    if (bannerDesc) bannerDesc.textContent = 'Luyện phát âm chuẩn ngữ điệu người bản xứ qua video thực tế và nhận phản hồi tức thì.';
    if (heading) heading.innerHTML = '<i class="fa-solid fa-microphone" style="color: #10b981;"></i> Video Luyện Shadowing';
    if (subheading) subheading.textContent = 'Nghe mẫu và nhại theo từng câu thoại, rèn luyện khẩu hình và ngữ điệu tự nhiên.';
  } else {
    if (bannerTag) bannerTag.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> CHÉP CHÍNH TẢ';
    if (bannerTitle) bannerTitle.textContent = 'Luyện Chép Video';
    if (bannerDesc) bannerDesc.textContent = 'Luyện thính giác phản xạ và ghi nhớ mặt chữ qua video thực tế.';
    if (heading) heading.innerHTML = '<i class="fa-solid fa-pen-to-square" style="color: #38bdf8;"></i> Video Luyện Chép';
    if (subheading) subheading.textContent = 'Ngắt nhịp câu thoại, luyện phản xạ và ghi nhớ chữ Hán.';
  }

  filteredLessons = [...allLessons];
  renderCatalogGrid();

  // Setup Event Listeners
  setupEventListeners();

  // Load HSK Passages (715 đoạn HSK 1, 2, 3)
  loadHskPassages();

  // Check URL params (e.g. ?lesson=dict_lesson_1 or ?tab=passage)
  const urlTab = params.get('tab');
  if (urlTab === 'passage') {
    switchMainTab('passage');
    const urlLvl = params.get('level');
    if (urlLvl) selectPassageLevel(parseInt(urlLvl, 10));
    const passageId = params.get('passage');
    if (passageId) {
      setTimeout(() => {
        openPassageWorkspaceById(passageId);
      }, 400);
    }
  } else {
    const lessonId = params.get('lesson');
    if (lessonId) {
      const target = allLessons.find(l => l.id === lessonId);
      if (target) openLessonWorkspace(target);
    }
  }
}

function setupEventListeners() {
  // Category Dropdown Filter
  const filterSelect = document.getElementById('dict-category-filter');
  if (filterSelect) {
    filterSelect.addEventListener('change', () => {
      const { cat, lvl, status } = getSelectedCategoryAndLevel();
      const searchVal = document.getElementById('dict-search-input')?.value.trim() || '';
      filterLessons(cat, lvl, searchVal, status);
    });
  }

  // Level Tabs Filter (Pills fallback)
  document.querySelectorAll('.cat-pill-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.cat-pill-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.dataset.cat || 'all';
      const lvl = btn.dataset.level || 'all';
      const searchVal = document.getElementById('dict-search-input')?.value.trim() || '';
      filterLessons(cat, lvl, searchVal, 'all');
    });
  });

  // Search input
  const searchInput = document.getElementById('dict-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const { cat, lvl, status } = getSelectedCategoryAndLevel();
      filterLessons(cat, lvl, e.target.value.trim(), status);
    });
  }

  // Dismiss Popover when clicking outside
  document.addEventListener('click', (e) => {
    const popover = document.getElementById('dict-word-popover');
    if (popover && popover.style.display === 'block') {
      if (!popover.contains(e.target) && !e.target.classList.contains('yt-sub-hanzi-word') && !e.target.classList.contains('hanzi-interactive-char')) {
        popover.style.display = 'none';
      }
    }
  });

  // Global Hotkeys for Shadowing & Dictation (Space = Replay, ArrowLeft/Right = Prev/Next, P = AutoPause, S = Speed)
  document.addEventListener('keydown', (e) => {
    // Check if in Passage Workspace (Luyện nghe - chép chính tả HSK)
    const pWs = document.getElementById('dict-passage-workspace-view');
    if (pWs && pWs.style.display !== 'none') {
      const isTyping = ['INPUT', 'TEXTAREA'].includes(e.target.tagName);
      if (e.key === 'ArrowRight' && (e.altKey || e.ctrlKey || !isTyping)) {
        e.preventDefault();
        navPassage(1);
        return;
      } else if (e.key === 'ArrowLeft' && (e.altKey || e.ctrlKey || !isTyping)) {
        e.preventDefault();
        navPassage(-1);
        return;
      } else if (e.code === 'Space' && (e.ctrlKey || (!isTyping && !e.target.closest('.dict-vk-btn')))) {
        e.preventDefault();
        playCurrentPassageAudio();
        return;
      }
    }

    // If not in video dictation workspace, return
    const ws = document.getElementById('dict-workspace-view');
    if (!ws || ws.style.display === 'none') return;

    const isTyping = ['INPUT', 'TEXTAREA'].includes(e.target.tagName);

    if (e.code === 'Space' && (!isTyping || e.ctrlKey)) {
      e.preventDefault();
      replaySnippet();
    } else if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      checkCurrentAnswer();
    } else if ((e.key === 'h' || e.key === 'H') && e.ctrlKey) {
      e.preventDefault();
      showHint();
    } else if (e.key === 'ArrowRight' && (e.ctrlKey || !isTyping)) {
      e.preventDefault();
      nextSentence();
    } else if (e.key === 'ArrowLeft' && (e.ctrlKey || !isTyping)) {
      e.preventDefault();
      prevSentence();
    } else if ((e.key === 'p' || e.key === 'P') && !isTyping) {
      toggleAutoPause();
    } else if ((e.key === 's' || e.key === 'S') && !isTyping) {
      const speeds = [0.5, 0.75, 1.0];
      const nextIdx = (speeds.indexOf(currentSpeed) + 1) % speeds.length;
      setPlaybackSpeed(speeds[nextIdx]);
    }
  });

  // Add Custom Video Form
  const customForm = document.getElementById('custom-video-form');
  if (customForm) {
    customForm.addEventListener('submit', handleSaveCustomVideo);
    customForm.addEventListener('reset', () => setTimeout(refreshAutoLevelLabel));
  }
  ['custom-video-url', 'custom-video-title', 'custom-video-subtitles'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', refreshAutoLevelLabel);
  });

  // Passage Search Input
  const pSearch = document.getElementById('passage-search-input');
  if (pSearch) {
    pSearch.addEventListener('input', (e) => {
      passageSearchQuery = e.target.value;
      renderPassageGrid();
    });
  }

  // Passage Dictation Real-time Typing
  const pDictInput = document.getElementById('passage-dictation-input');
  if (pDictInput) {
    pDictInput.addEventListener('input', (e) => {
      handlePassageRealtimeInput(e.target.value);
    });
    pDictInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        checkPassageAnswer();
      }
    });
  }
}



// Export functions to window for onclick handlers
window.replaySnippet = replaySnippet;
window.setPlaybackSpeed = setPlaybackSpeed;
window.toggleAutoPause = toggleAutoPause;
window.toggleVideoBlur = toggleVideoBlur;
window.toggleHideVideo = toggleHideVideo;
window.toggleShadowPinyin = toggleShadowPinyin;
window.toggleShadowHanzi = toggleShadowHanzi;
window.toggleShadowMeaning = toggleShadowMeaning;
window.setShadowSubMode = setShadowSubMode;
window.toggleShadowPassagePinyin = toggleShadowPassagePinyin;
window.toggleShadowPassageMeaning = toggleShadowPassageMeaning;
window.playFullPassage = playFullPassage;
window.togglePassageRecording = togglePassageRecording;
window.playPassageRecordingAudio = playPassageRecordingAudio;
window.evaluatePassagePronunciation = evaluatePassagePronunciation;
window.toggleTranscriptPinyin = toggleTranscriptPinyin;
window.toggleTranscriptMeaning = toggleTranscriptMeaning;
window.selectDubRole = selectDubRole;
window.toggleSideCard = toggleSideCard;
window.handleNotesInput = handleNotesInput;
window.clearCurrentNotes = clearCurrentNotes;
window.switchMode = switchMode;
window.checkDictationAnswer = checkDictationAnswer;
window.showDictationHint = showDictationHint;
window.toggleDictationTileHint = toggleDictationTileHint;
window.inputDictationChar = inputDictationChar;
window.deleteLastDictationChar = deleteLastDictationChar;
window.clearDictationInput = clearDictationInput;
window.handleDictationRealtimeInput = handleDictationRealtimeInput;
window.toggleSpeechRecording = toggleSpeechRecording;
window.toggleDubRecording = toggleDubRecording;
window.evaluatePronunciation = evaluatePronunciation;
window.playUserRecordingAudio = playUserRecordingAudio;
window.playUserOrModelAudio = playUserOrModelAudio;
window.previewDubbing = previewDubbing;
window.stopDubbingPreview = stopDubbingPreview;
window.checkCurrentAnswer = checkDictationAnswer; // Fallback
window.showHint = showDictationHint; // Fallback
window.revealAnswer = showDictationHint; // Fallback
window.nextSentence = nextSentence;
window.prevSentence = prevSentence;
window.saveVocabWordToNotebook = saveVocabWordToNotebook;
window.speakChinese = speakChinese;
window.speakCurrentSentence = speakCurrentSentence;
window.openHanziModal = openHanziModal;
window.animateCurrentHanzi = animateCurrentHanzi;
window.closeHanziModal = closeHanziModal;
// Dynamic getters so inline onclick HTML can access live state
Object.defineProperty(window, 'currentLesson', {
  get: () => currentLesson,
  configurable: true
});
Object.defineProperty(window, 'currentSentenceIdx', {
  get: () => currentSentenceIdx,
  configurable: true
});
window.openLessonWorkspace = openLessonWorkspace;
window.returnToCatalog = returnToCatalog;
window.openAddVideoModal = openAddVideoModal;
window.closeAddVideoModal = closeAddVideoModal;
window.jumpToSentence = function (idx) {
  currentSentenceIdx = idx;
  lastPausedSentenceIdx = -1;
  renderCurrentSentence();
  playCurrentSentence();
};

window.toggleLessonCompleted = toggleLessonCompleted;
window.toggleCurrentLessonCompleted = toggleCurrentLessonCompleted;
window.handleLessonVideoEnded = handleLessonVideoEnded;
window.getCompletedVideos = getCompletedVideos;
window.isLessonCompleted = isLessonCompleted;

// ============================================================
// HSK PASSAGE DICTATION MODULE (715 Đoạn HSK 1, 2, 3)
// ============================================================
let mainActiveTab = 'video'; // 'video' | 'passage'
let allPassages = [];
let selectedPassageLevel = 1;
let passageSearchQuery = '';
let currentPassage = null;
let passageAudio = null;
let passageAudioSpeed = 1.0;
let showPassagePinyin = false;
let showPassageMeaning = false;

function getCompletedPassages() {
  try {
    return new Set(JSON.parse(localStorage.getItem('hsk_completed_passages') || '[]'));
  } catch (e) {
    return new Set();
  }
}

function saveCompletedPassage(passageId) {
  try {
    const set = getCompletedPassages();
    set.add(passageId);
    const arr = Array.from(set);
    localStorage.setItem('hsk_completed_passages', JSON.stringify(arr));
    if (getCloudUserEmail()) {
      queueCloudAppStateSave('dictation', {
        completedPassages: arr,
        lastPassageId: String(passageId),
        updatedAt: Date.now()
      }, { immediate: true });
    }
  } catch (e) {}
}

async function loadHskPassages() {
  try {
    const res = await fetch('/api/dictation/hsk-passages');
    if (res.ok) {
      allPassages = await res.json();
    } else {
      const resStatic = await fetch('/hsk_listening_passages.json');
      if (resStatic.ok) allPassages = await resStatic.json();
    }
  } catch (e) {
    console.warn("Could not load HSK passages via API, trying static JSON:", e);
    try {
      const resStatic = await fetch('/hsk_listening_passages.json');
      if (resStatic.ok) allPassages = await resStatic.json();
    } catch (err) {}
  }

  const badgeCount = document.getElementById('badge-passage-count');
  if (badgeCount && allPassages.length > 0) {
    badgeCount.textContent = `${allPassages.length} Đoạn`;
  }

  updatePassageResumeBanner();
  renderPassageGrid();

  // If user is currently on the passage tab or entered with tab=passage param, open workspace directly
  if (mainActiveTab === 'passage' || new URLSearchParams(window.location.search).get('tab') === 'passage') {
    if (!currentPassage && allPassages.length > 0) {
      const lastId = localStorage.getItem('hsk_passage_last_id_global') || localStorage.getItem(`hsk_passage_last_id_lvl${selectedPassageLevel}`);
      const target = (lastId ? allPassages.find(p => p.id === lastId) : null) || allPassages.find(p => p.level === selectedPassageLevel) || allPassages[0];
      if (target) {
        openPassageWorkspace(target);
      }
    }
  }
}

function switchMainTab(tab) {
  mainActiveTab = tab;
  const videoTabBtn = document.getElementById('tab-btn-video-mode');
  const passageTabBtn = document.getElementById('tab-btn-passage-mode');

  if (videoTabBtn) videoTabBtn.classList.toggle('active', tab === 'video');
  if (passageTabBtn) passageTabBtn.classList.toggle('active', tab === 'passage');

  const videoCatalog = document.getElementById('dict-catalog-view');
  const videoWorkspace = document.getElementById('dict-workspace-view');
  const passageCatalog = document.getElementById('dict-passage-catalog-view');
  const passageWorkspace = document.getElementById('dict-passage-workspace-view');

  if (tab === 'video') {
    if (passageCatalog) passageCatalog.style.display = 'none';
    if (passageWorkspace) passageWorkspace.style.display = 'none';
    if (passageAudio) {
      passageAudio.pause();
      updatePassagePlayBtn(false);
    }
    if (currentLesson && videoWorkspace && videoWorkspace.style.display === 'block') {
      videoWorkspace.style.display = 'block';
      if (videoCatalog) videoCatalog.style.display = 'none';
    } else {
      if (videoCatalog) videoCatalog.style.display = 'block';
      if (videoWorkspace) videoWorkspace.style.display = 'none';
    }
  } else {
    // Passage Mode - Go directly to Workspace!
    if (videoCatalog) videoCatalog.style.display = 'none';
    if (videoWorkspace) videoWorkspace.style.display = 'none';
    if (typeof ytPlayer !== 'undefined' && ytPlayer && typeof ytPlayer.pauseVideo === 'function') {
      try { ytPlayer.pauseVideo(); } catch (e) {}
    }

    if (passageCatalog) passageCatalog.style.display = 'none';
    if (passageWorkspace) passageWorkspace.style.display = 'block';

    if (!currentPassage && allPassages.length > 0) {
      const lastId = localStorage.getItem('hsk_passage_last_id_global') || localStorage.getItem(`hsk_passage_last_id_lvl${selectedPassageLevel}`);
      const target = (lastId ? allPassages.find(p => p.id === lastId) : null) || allPassages.find(p => p.level === selectedPassageLevel) || allPassages[0];
      if (target) {
        openPassageWorkspace(target);
      }
    } else if (currentPassage) {
      openPassageWorkspace(currentPassage);
    }
  }
}

function selectPassageLevel(level) {
  if (parseInt(level) > 1 && typeof window.isUserVip === 'function' && !window.isUserVip()) {
    if (typeof window.requireVip === 'function') {
      return window.requireVip(`Luyện nghe đoạn văn HSK ${level}`);
    }
  }
  selectedPassageLevel = level;
  document.querySelectorAll('.passage-level-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.level, 10) === level);
  });
  document.querySelectorAll('.passage-ws-lvl-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.level, 10) === level);
  });
  renderPassageGrid();
}

function selectPassageLevelAndOpen(level) {
  if (parseInt(level) > 1 && typeof window.isUserVip === 'function' && !window.isUserVip()) {
    if (typeof window.requireVip === 'function') {
      return window.requireVip(`Luyện nghe đoạn văn HSK ${level}`);
    }
  }
  selectedPassageLevel = level;
  selectPassageLevel(level);

  const lastId = localStorage.getItem(`hsk_passage_last_id_lvl${level}`);
  const passagesInLevel = allPassages.filter(p => p.level === level);
  const target = (lastId ? passagesInLevel.find(p => p.id === lastId) : null) || passagesInLevel[0];
  if (target) {
    openPassageWorkspace(target);
  }
}

function updatePassageResumeBanner() {
  const resumeBox = document.getElementById('passage-resume-box');
  const resumeTitle = document.getElementById('passage-resume-title');
  if (!resumeBox || !resumeTitle) return;

  const lastPassageId = localStorage.getItem('hsk_passage_last_id_global') || localStorage.getItem(`hsk_passage_last_id_lvl${selectedPassageLevel}`);
  if (!lastPassageId || allPassages.length === 0) {
    resumeBox.style.display = 'none';
    return;
  }

  const p = allPassages.find(item => item.id === lastPassageId);
  if (p) {
    resumeTitle.textContent = `Đoạn ${p.index} (${p.levelText}): "${p.hanzi.substring(0, 35)}..."`;
    resumeBox.style.display = 'flex';
  } else {
    resumeBox.style.display = 'none';
  }
}

function resumeLastStudiedPassage() {
  const lastPassageId = localStorage.getItem('hsk_passage_last_id_global') || localStorage.getItem(`hsk_passage_last_id_lvl${selectedPassageLevel}`);
  if (!lastPassageId) return;
  const p = allPassages.find(item => item.id === lastPassageId);
  if (p) {
    openPassageWorkspace(p);
  }
}

function renderPassageGrid() {
  const grid = document.getElementById('passage-cards-grid');
  if (!grid) return;

  if (!allPassages || allPassages.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 50px 20px; color: var(--text-muted); background: rgba(255,255,255,0.03); border-radius: 16px; border: 1.5px dashed var(--border-glass);">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 2.2rem; color: #8b5cf6; margin-bottom: 12px;"></i>
        <h4 style="margin: 0 0 6px 0; font-weight: 800; color: var(--text-primary);">Đang tải dữ liệu 715 đoạn nghe HSK...</h4>
        <p style="font-size: 0.85rem; margin: 0;">Vui lòng đợi trong giây lát!</p>
      </div>
    `;
    return;
  }

  const completed = getCompletedPassages();
  const search = (passageSearchQuery || '').toLowerCase().trim();

  const passagesInLevel = allPassages.filter(p => p.level === selectedPassageLevel);
  const filtered = passagesInLevel.filter(p => {
    if (!search) return true;
    return (p.hanzi && p.hanzi.toLowerCase().includes(search)) ||
           (p.meaning && p.meaning.toLowerCase().includes(search)) ||
           (p.pinyin && p.pinyin.toLowerCase().includes(search));
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 50px 20px; color: var(--text-muted); background: rgba(255,255,255,0.03); border-radius: 16px; border: 1.5px dashed var(--border-glass);">
        <i class="fa-solid fa-file-circle-question" style="font-size: 2.5rem; color: #8b5cf6; margin-bottom: 12px; opacity: 0.8;"></i>
        <h4 style="margin: 0 0 6px 0; font-weight: 800; color: var(--text-primary);">Không tìm thấy đoạn văn phù hợp</h4>
        <p style="font-size: 0.85rem; margin: 0;">Thử tìm kiếm với từ khóa khác hoặc đổi cấp độ HSK nhé!</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const isDone = completed.has(p.id);
    return `
      <div class="passage-card ${isDone ? 'completed' : ''}" onclick="window.openPassageWorkspaceById('${p.id}')">
        <div>
          <div class="passage-card-top">
            <span class="passage-card-badge">Đoạn ${p.index} • ${p.levelText}</span>
            ${isDone ? '<span class="passage-card-completed-tag"><i class="fa-solid fa-circle-check"></i> Đã học</span>' : ''}
          </div>
          <div class="passage-card-hanzi" title="${p.hanzi}">${p.hanzi}</div>
          <div class="passage-card-pinyin">${p.pinyin}</div>
          <div class="passage-card-meaning">${p.meaning}</div>
        </div>
        <div>
          <button class="passage-card-btn-start">
            <i class="fa-solid fa-headphones"></i> Luyện nghe chép
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function openPassageWorkspaceById(id) {
  const p = allPassages.find(item => item.id === id);
  if (p) openPassageWorkspace(p);
}

function openPassageWorkspace(passage) {
  if (passage && parseInt(passage.level) > 1 && typeof window.isUserVip === 'function' && !window.isUserVip()) {
    if (typeof window.requireVip === 'function') {
      return window.requireVip(`Luyện nghe đoạn văn HSK ${passage.level}`);
    }
  }
  currentPassage = passage;
  selectedPassageLevel = passage.level;

  // Persist progress
  try {
    localStorage.setItem(`hsk_passage_last_id_lvl${passage.level}`, passage.id);
    localStorage.setItem(`hsk_passage_last_idx_lvl${passage.level}`, passage.index);
    localStorage.setItem('hsk_passage_last_id_global', passage.id);
  } catch (e) {}

  const catalogView = document.getElementById('dict-passage-catalog-view');
  const workspaceView = document.getElementById('dict-passage-workspace-view');
  if (catalogView) catalogView.style.display = 'none';
  if (workspaceView) workspaceView.style.display = 'block';

  // Stop any playing audio immediately (both HTML5 Audio and Web Speech)
  stopAllPassageAudio();

  // Update Breadcrumb & Header info
  const titleEl = document.getElementById('passage-ws-title');
  const levelBadge = document.getElementById('passage-ws-level-badge');
  const progressText = document.getElementById('passage-ws-progress-text');

  const passagesInLevel = allPassages.filter(p => p.level === passage.level);
  if (titleEl) titleEl.textContent = `Đoạn ${passage.index}`;
  if (levelBadge) {
    levelBadge.textContent = passage.levelText;
    levelBadge.className = `level-badge level-${passage.level}`;
  }
  if (progressText) {
    progressText.textContent = `Đoạn ${passage.index} / ${passagesInLevel.length}`;
  }

  // Sync Level Selector Tabs
  document.querySelectorAll('.passage-ws-lvl-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.level, 10) === passage.level);
  });
  document.querySelectorAll('.passage-level-btn').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.level, 10) === passage.level);
  });

  // Populate Quick Jump Dropdown
  const jumpSelect = document.getElementById('passage-ws-jump-select');
  if (jumpSelect) {
    jumpSelect.innerHTML = passagesInLevel.map(p => `
      <option value="${p.id}" ${p.id === passage.id ? 'selected' : ''}>Đoạn ${p.index} (${p.levelText})</option>
    `).join('');
  }

  // Prev / Next button states across all views (top, side floating, inline, bottom)
  const prevBtnTop = document.getElementById('btn-passage-prev');
  const prevBtnBottom = document.getElementById('btn-passage-prev-bottom');
  const sidePrevBtn = document.getElementById('btn-passage-side-prev');
  const inlinePrevBtn = document.getElementById('btn-passage-inline-prev');
  const isFirst = passage.index <= 1;
  if (prevBtnTop) prevBtnTop.disabled = isFirst;
  if (prevBtnBottom) prevBtnBottom.disabled = isFirst;
  if (sidePrevBtn) sidePrevBtn.disabled = isFirst;
  if (inlinePrevBtn) inlinePrevBtn.disabled = isFirst;

  const isLast = passage.index >= passagesInLevel.length;
  const nextBtnTop = document.getElementById('btn-passage-next');
  const nextBtnBottom = document.getElementById('btn-passage-next-bottom');
  const sideNextBtn = document.getElementById('btn-passage-side-next');
  const inlineNextBtn = document.getElementById('btn-passage-inline-next');
  if (sideNextBtn) sideNextBtn.disabled = false;
  if (inlineNextBtn) inlineNextBtn.disabled = false;

  // Populate Solution & Collapsible contents
  const pinyinText = document.getElementById('passage-pinyin-text');
  const meaningText = document.getElementById('passage-meaning-text');
  const solHanzi = document.getElementById('passage-solution-hanzi');
  const solPinyin = document.getElementById('passage-solution-pinyin');
  const solMeaning = document.getElementById('passage-solution-meaning');

  if (pinyinText) pinyinText.textContent = passage.pinyin;
  if (meaningText) meaningText.textContent = passage.meaning;
  if (solHanzi) solHanzi.textContent = passage.hanzi;
  if (solPinyin) solPinyin.textContent = passage.pinyin;
  if (solMeaning) solMeaning.textContent = passage.meaning;

  // Reset toggles & solution box
  showPassagePinyin = false;
  showPassageMeaning = false;
  const pinyinBox = document.getElementById('passage-pinyin-box');
  const meaningBox = document.getElementById('passage-meaning-box');
  const solBox = document.getElementById('passage-solution-box');
  const feedbackBadge = document.getElementById('passage-feedback-badge');

  if (pinyinBox) pinyinBox.style.display = 'none';
  if (meaningBox) meaningBox.style.display = 'none';
  if (solBox) solBox.style.display = 'none';
  if (feedbackBadge) {
    feedbackBadge.style.display = 'none';
    feedbackBadge.innerHTML = '';
  }

  const pinyinToggleBtn = document.getElementById('text-toggle-pinyin');
  const meaningToggleBtn = document.getElementById('text-toggle-meaning');
  if (pinyinToggleBtn) pinyinToggleBtn.textContent = 'Xem Pinyin';
  if (meaningToggleBtn) meaningToggleBtn.textContent = 'Xem Nghĩa';

  // Reset "HIỆN GỢI Ý MẪU" button to default state
  const hintBtn = document.getElementById('btn-passage-toggle-hint');
  if (hintBtn) {
    hintBtn.innerHTML = '<i class="fa-regular fa-eye"></i> HIỆN GỢI Ý MẪU';
    hintBtn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
  }

  // Clear typing input
  const inputEl = document.getElementById('passage-dictation-input');
  if (inputEl) {
    inputEl.value = '';
    inputEl.classList.remove('input-error', 'input-success');
    inputEl.focus();
  }

  // Render character slot tiles with eye icon (Bấm từng ô để lật mở gợi ý)
  renderPassageCharTiles();

  // Reset audio player state (Không tự động phát - chỉ phát khi người dùng tự bấm nút)
  stopAllPassageAudio();
  const fill = document.getElementById('passage-audio-progress-fill');
  if (fill) fill.style.width = '0%';

  // Scroll to top
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderPassageCharTiles() {
  const tilesContainer = document.getElementById('passage-char-tiles');
  if (!tilesContainer || !currentPassage) return;

  tilesContainer.innerHTML = '';
  const rawChars = (currentPassage.hanzi || '').split('');
  let hanziIndex = 0;

  rawChars.forEach((c, idx) => {
    const tile = document.createElement('div');
    const isPunct = isPunctuationChar(c);

    tile.id = `passage-tile-${idx}`;
    tile.dataset.char = c;
    tile.dataset.idx = idx;
    tile.dataset.isPunct = isPunct ? 'true' : 'false';

    if (isPunct) {
      tile.className = 'dict-tile-box punct';
      tile.textContent = c;
    } else {
      tile.className = 'dict-tile-box pending';
      tile.innerHTML = '<i class="fa-regular fa-eye tile-eye-icon"></i>';
      tile.dataset.hanziIdx = String(hanziIndex);
      tile.dataset.manualFlipped = 'false';
      tile.dataset.flipped = 'false';
      tile.title = 'Bấm để xem gợi ý chữ này';
      tile.onclick = function () {
        window.togglePassageTileHint(this, c);
      };
      hanziIndex++;
    }

    tilesContainer.appendChild(tile);
  });

  // Render Virtual Character Keyboard for current passage
  renderPassageVirtualKeyboard(currentPassage.hanzi);
}

function togglePassageTileHint(btnEl, char) {
  if (!btnEl) return;
  const isFlipped = btnEl.dataset.manualFlipped === 'true';
  const inputEl = document.getElementById('passage-dictation-input');
  const currentVal = inputEl ? inputEl.value : '';

  if (isFlipped) {
    btnEl.dataset.manualFlipped = 'false';
  } else {
    btnEl.dataset.manualFlipped = 'true';
  }

  handlePassageRealtimeInput(currentVal);
}

function renderPassageVirtualKeyboard(hanziText) {
  const vkGrid = document.getElementById('passage-vk-grid');
  if (!vkGrid) return;

  vkGrid.innerHTML = '';
  const hanziChars = (hanziText || '').split('').filter(c => !isPunctuationChar(c) && /[\u4e00-\u9fa5a-zA-Z0-9]/.test(c));

  const displayChars = [...hanziChars];
  displayChars.sort(() => Math.random() - 0.5);

  displayChars.forEach((char, btnIdx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dict-vk-btn';
    btn.textContent = char;
    btn.dataset.char = char;
    btn.dataset.btnIdx = String(btnIdx);
    btn.onclick = (e) => {
      e.preventDefault();
      inputPassageChar(char);
    };
    vkGrid.appendChild(btn);
  });
}

function updatePassageVirtualKeyboardUsage(currentInputVal) {
  const vkGrid = document.getElementById('passage-vk-grid');
  if (!vkGrid) return;

  const buttons = Array.from(vkGrid.querySelectorAll('.dict-vk-btn'));
  const inputChars = (currentInputVal || '').split('').filter(c => !isPunctuationChar(c) && /[\u4e00-\u9fa5a-zA-Z0-9]/.test(c));

  const usedCounts = {};
  inputChars.forEach(c => {
    usedCounts[c] = (usedCounts[c] || 0) + 1;
  });

  const consumedCounts = {};
  buttons.forEach(btn => {
    const char = btn.dataset.char;
    const needed = usedCounts[char] || 0;
    const currentConsumed = consumedCounts[char] || 0;

    if (currentConsumed < needed) {
      btn.classList.add('used');
      consumedCounts[char] = currentConsumed + 1;
    } else {
      btn.classList.remove('used');
    }
  });
}

function inputPassageChar(char) {
  const inputEl = document.getElementById('passage-dictation-input');
  if (!inputEl) return;

  inputEl.value += char;
  handlePassageRealtimeInput(inputEl.value);
}

function deleteLastPassageChar() {
  const inputEl = document.getElementById('passage-dictation-input');
  if (!inputEl || !inputEl.value) return;

  inputEl.value = inputEl.value.slice(0, -1);
  handlePassageRealtimeInput(inputEl.value);
}

function clearPassageInput() {
  const inputEl = document.getElementById('passage-dictation-input');
  if (inputEl) {
    inputEl.value = '';
    handlePassageRealtimeInput('');
  }
}

function handlePassageRealtimeInput(val) {
  if (!currentPassage) return;

  // Extract only Hanzi characters from user input (ignoring punctuation)
  const userHanziChars = (val || '').split('').filter(c => !isPunctuationChar(c) && /[\u4e00-\u9fa5a-zA-Z0-9]/.test(c));

  // Update virtual keyboard visibility so used letters disappear (Duolingo style)
  updatePassageVirtualKeyboardUsage(val);

  const tiles = Array.from(document.querySelectorAll('#passage-char-tiles .dict-tile-box'));
  let correctCount = 0;
  let totalHanziCount = 0;
  let hasWrong = false;

  tiles.forEach(tile => {
    const isPunct = tile.dataset.isPunct === 'true';
    if (isPunct) {
      tile.className = 'dict-tile-box punct';
      tile.textContent = tile.dataset.char;
      return;
    }

    totalHanziCount++;
    const hIdx = parseInt(tile.dataset.hanziIdx || '0', 10);
    const targetChar = tile.dataset.char;
    const isManual = tile.dataset.manualFlipped === 'true';

    if (hIdx < userHanziChars.length) {
      const userChar = userHanziChars[hIdx];
      if (userChar === targetChar) {
        tile.className = 'dict-tile-box correct';
        tile.dataset.flipped = 'true';
        tile.innerHTML = `<span>${targetChar}</span>`;
        correctCount++;
      } else {
        hasWrong = true;
        if (isManual) {
          tile.className = 'dict-tile-box wrong manual-flipped';
          tile.dataset.flipped = 'true';
          tile.innerHTML = `<span>${targetChar}</span>`;
        } else {
          tile.className = 'dict-tile-box wrong';
          tile.dataset.flipped = 'false';
          tile.innerHTML = `<i class="fa-solid fa-eye tile-eye-icon" style="color: #ef4444;"></i>`;
        }
      }
    } else {
      // Position not typed yet
      if (isManual) {
        tile.className = 'dict-tile-box manual-flipped';
        tile.dataset.flipped = 'true';
        tile.innerHTML = `<span>${targetChar}</span>`;
      } else {
        tile.className = 'dict-tile-box pending';
        tile.dataset.flipped = 'false';
        tile.innerHTML = '<i class="fa-regular fa-eye tile-eye-icon"></i>';
      }
    }
  });

  const inputEl = document.getElementById('passage-dictation-input');
  const feedbackEl = document.getElementById('passage-feedback-badge');

  if (userHanziChars.length > 0) {
    if (hasWrong) {
      if (inputEl) {
        inputEl.classList.add('input-error');
        inputEl.classList.remove('input-success');
      }
      if (feedbackEl) {
        feedbackEl.style.display = 'flex';
        feedbackEl.className = 'dict-feedback-badge error';
        feedbackEl.innerHTML = '<i class="fa-solid fa-circle-xmark"></i> <span>Chưa đúng!</span>';
      }
    } else {
      if (inputEl) inputEl.classList.remove('input-error');
      if (correctCount >= totalHanziCount && totalHanziCount > 0) {
        if (inputEl) inputEl.classList.add('input-success');
        if (feedbackEl) {
          feedbackEl.style.display = 'flex';
          feedbackEl.className = 'dict-feedback-badge success';
          feedbackEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> <span>Chính xác! (+10 điểm) 🎉</span>';
        }
      } else {
        if (feedbackEl) feedbackEl.style.display = 'none';
      }
    }
  } else {
    if (inputEl) inputEl.classList.remove('input-error', 'input-success');
    if (feedbackEl) feedbackEl.style.display = 'none';
  }

  // Check if fully completed correctly
  const cleanInput = cleanStr(val);
  const cleanTarget = cleanStr(currentPassage.hanzi);
  const cleanPinyinTarget = cleanStr(currentPassage.pinyin);

  const isFullMatch = (cleanInput === cleanTarget) || (cleanInput === cleanPinyinTarget) || (totalHanziCount > 0 && correctCount >= totalHanziCount);

  if (isFullMatch) {
    onPassageCompletedSuccess(currentPassage);
  }
}

function showPassageHint() {
  if (!currentPassage) return;
  const tiles = Array.from(document.querySelectorAll('#passage-char-tiles .dict-tile-box')).filter(t => t.dataset.isPunct !== 'true');
  const allFlipped = tiles.length > 0 && tiles.every(t => t.dataset.flipped === 'true' || t.dataset.manualFlipped === 'true');
  const hintBtn = document.getElementById('btn-passage-toggle-hint');
  const solutionEl = document.getElementById('passage-solution-box');
  const solutionHanzi = document.getElementById('passage-solution-hanzi');
  const solutionPinyin = document.getElementById('passage-solution-pinyin');
  const solutionMeaning = document.getElementById('passage-solution-meaning');
  const inputEl = document.getElementById('passage-dictation-input');

  if (allFlipped) {
    // ẨN GỢI Ý MẪU: Đóng lại các ô gợi ý
    tiles.forEach(tile => {
      tile.dataset.manualFlipped = 'false';
    });
    if (hintBtn) {
      hintBtn.innerHTML = '<i class="fa-regular fa-eye"></i> HIỆN GỢI Ý MẪU';
      hintBtn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
    }
    if (solutionEl) solutionEl.style.display = 'none';
    handlePassageRealtimeInput(inputEl ? inputEl.value : '');
    showToast("Đã ẩn gợi ý mẫu");
  } else {
    // HIỆN GỢI Ý MẪU: Mở tất cả các ô chữ gợi ý
    tiles.forEach(tile => {
      tile.dataset.manualFlipped = 'true';
      tile.dataset.flipped = 'true';
      tile.className = 'dict-tile-box manual-flipped';
      tile.innerHTML = `<span>${tile.dataset.char}</span>`;
    });
    if (hintBtn) {
      hintBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i> ẨN GỢI Ý MẪU';
      hintBtn.style.background = 'linear-gradient(135deg, #64748b, #475569)';
    }

    if (solutionEl && solutionHanzi) {
      solutionHanzi.innerHTML = renderClickableHanziSpans(currentPassage.hanzi);
      if (solutionPinyin) solutionPinyin.textContent = currentPassage.pinyin;
      if (solutionMeaning) solutionMeaning.textContent = currentPassage.meaning;
      solutionEl.style.display = 'block';
    }

    showToast("💡 Đã mở gợi ý mẫu!");
  }
}

function onPassageCompletedSuccess(passage) {
  const feedbackEl = document.getElementById('passage-feedback-badge');
  const solutionEl = document.getElementById('passage-solution-box');
  const solutionHanzi = document.getElementById('passage-solution-hanzi');
  const solutionPinyin = document.getElementById('passage-solution-pinyin');
  const solutionMeaning = document.getElementById('passage-solution-meaning');

  // Turn all tiles green
  const tiles = document.querySelectorAll('#passage-char-tiles .dict-tile-box');
  tiles.forEach(t => {
    t.textContent = t.dataset.char;
    t.className = 'dict-tile-box correct';
    t.dataset.flipped = 'true';
    t.dataset.manualFlipped = 'true';
  });

  if (feedbackEl) {
    feedbackEl.style.display = 'flex';
    feedbackEl.className = 'dict-feedback-badge success';
    feedbackEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>Chính xác tuyệt vời! (+10 điểm) 🎉</span>`;
  }

  // REVEAL SOLUTION & VIETNAMESE MEANING
  if (solutionEl && solutionHanzi) {
    solutionHanzi.innerHTML = renderClickableHanziSpans(passage.hanzi);
    if (solutionPinyin) solutionPinyin.textContent = passage.pinyin;
    if (solutionMeaning) solutionMeaning.textContent = passage.meaning;
    solutionEl.style.display = 'block';
  }

  saveCompletedPassage(passage.id);
  totalScore += 10;
  currentStreak++;
  showToast("🎉 Hoàn toàn chính xác! (+10 điểm)");
  renderCurrentSentenceHeaderStats();
}

let activePassageAudioSessionId = 0;

function stopAllPassageAudio() {
  activePassageAudioSessionId++;
  if (passageAudio) {
    try {
      passageAudio.pause();
      passageAudio.currentTime = 0;
      passageAudio.onended = null;
      passageAudio.onerror = null;
      passageAudio.ontimeupdate = null;
      passageAudio.src = '';
    } catch (e) {}
    passageAudio = null;
  }
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  }
  updatePassagePlayBtn(false);
  const statusEl = document.getElementById('passage-audio-status');
  if (statusEl && statusEl.textContent === 'Đang phát âm thanh...') {
    statusEl.textContent = 'Sẵn sàng';
  }
}
window.stopAllPassageAudio = stopAllPassageAudio;

function updatePassagePlayBtn(isPlaying) {
  const btn = document.getElementById('btn-passage-play-audio');
  if (!btn) return;
  btn.classList.toggle('playing', isPlaying);
  btn.innerHTML = isPlaying ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>';
}

function playCurrentPassageAudio() {
  if (!currentPassage) return;

  const isSpeaking = ('speechSynthesis' in window && window.speechSynthesis.speaking);
  const isAudioPlaying = (passageAudio && !passageAudio.paused);

  // If already playing or speaking, click acts as pause/stop
  if (isAudioPlaying || isSpeaking) {
    stopAllPassageAudio();
    const statusEl = document.getElementById('passage-audio-status');
    if (statusEl) statusEl.textContent = 'Đã tạm dừng';
    return;
  }

  // Stop any previous speech / audio completely
  stopAllPassageAudio();
  const sessionId = ++activePassageAudioSessionId;

  const cleanText = currentPassage.hanzi.replace(/[^\u4e00-\u9fa5，。？！、]/g, '');
  if (!cleanText) return;

  const statusEl = document.getElementById('passage-audio-status');
  if (statusEl) statusEl.textContent = 'Đang tải âm thanh...';

  const url = `/api/tts?text=${encodeURIComponent(cleanText)}&voice=baidu-female&speed=3&_t=${Date.now()}`;
  const audio = new Audio(url);
  passageAudio = audio;
  audio.playbackRate = passageAudioSpeed;

  audio.ontimeupdate = () => {
    if (sessionId !== activePassageAudioSessionId) return;
    if (audio.duration) {
      const pct = (audio.currentTime / audio.duration) * 100;
      const fill = document.getElementById('passage-audio-progress-fill');
      if (fill) fill.style.width = `${pct}%`;
    }
  };

  audio.onended = () => {
    if (sessionId !== activePassageAudioSessionId) return;
    updatePassagePlayBtn(false);
    if (statusEl) statusEl.textContent = 'Hoàn thành lượt nghe';
    const fill = document.getElementById('passage-audio-progress-fill');
    if (fill) fill.style.width = '100%';
    passageAudio = null;
  };

  audio.onerror = () => {
    if (sessionId !== activePassageAudioSessionId) return;
    passageAudio = null;
    console.warn("Audio TTS failed, fallback to Web Speech");
    useWebSpeechForPassage(cleanText, sessionId);
  };

  audio.play().then(() => {
    if (sessionId !== activePassageAudioSessionId) {
      audio.pause();
      audio.src = '';
      return;
    }
    updatePassagePlayBtn(true);
    if (statusEl) statusEl.textContent = 'Đang phát âm thanh...';
  }).catch(e => {
    if (sessionId !== activePassageAudioSessionId) return;
    passageAudio = null;
    console.warn("Play error, fallback to Web Speech:", e);
    useWebSpeechForPassage(cleanText, sessionId);
  });
}

function replayCurrentPassageAudio() {
  stopAllPassageAudio();
  playCurrentPassageAudio();
}

function setPassageSpeed(speed) {
  passageAudioSpeed = speed;
  document.querySelectorAll('.passage-speed-btn').forEach(b => {
    b.classList.toggle('active', parseFloat(b.dataset.speed) === speed);
  });
  if (passageAudio) {
    passageAudio.playbackRate = speed;
  }
}

function useWebSpeechForPassage(text, sessionId) {
  if (!('speechSynthesis' in window)) {
    updatePassagePlayBtn(false);
    const statusEl = document.getElementById('passage-audio-status');
    if (statusEl) statusEl.textContent = 'Không hỗ trợ âm thanh';
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch (e) {}

  // 60ms delay ensures Chromium SpeechSynthesis queue is completely flushed
  setTimeout(() => {
    if (sessionId !== activePassageAudioSessionId) return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = passageAudioSpeed * 0.88;

      const voices = window.speechSynthesis.getVoices();
      const mandarinVoice = voices.find(v =>
        v.lang.toLowerCase().startsWith('zh') ||
        v.name.toLowerCase().includes('chinese') ||
        v.name.toLowerCase().includes('mandarin')
      );
      if (mandarinVoice) utter.voice = mandarinVoice;

      utter.onstart = () => {
        if (sessionId !== activePassageAudioSessionId) {
          window.speechSynthesis.cancel();
          return;
        }
        updatePassagePlayBtn(true);
        const statusEl = document.getElementById('passage-audio-status');
        if (statusEl) statusEl.textContent = 'Đang phát âm thanh...';
      };

      utter.onend = () => {
        if (sessionId !== activePassageAudioSessionId) return;
        updatePassagePlayBtn(false);
        const statusEl = document.getElementById('passage-audio-status');
        if (statusEl) statusEl.textContent = 'Hoàn thành lượt nghe';
      };

      utter.onerror = () => {
        if (sessionId !== activePassageAudioSessionId) return;
        updatePassagePlayBtn(false);
      };

      window.speechSynthesis.speak(utter);
    } catch (err) {
      updatePassagePlayBtn(false);
    }
  }, 60);
}

function togglePassagePinyin() {
  showPassagePinyin = !showPassagePinyin;
  const box = document.getElementById('passage-pinyin-box');
  const txt = document.getElementById('text-toggle-pinyin');
  if (box) box.style.display = showPassagePinyin ? 'block' : 'none';
  if (txt) txt.textContent = showPassagePinyin ? 'Ẩn Pinyin' : 'Xem Pinyin';
}

function togglePassageMeaning() {
  showPassageMeaning = !showPassageMeaning;
  const box = document.getElementById('passage-meaning-box');
  const txt = document.getElementById('text-toggle-meaning');
  if (box) box.style.display = showPassageMeaning ? 'block' : 'none';
  if (txt) txt.textContent = showPassageMeaning ? 'Ẩn Nghĩa' : 'Xem Nghĩa';
}

function checkPassageAnswer() {
  if (!currentPassage) return;
  const inputEl = document.getElementById('passage-dictation-input');
  const feedbackEl = document.getElementById('passage-feedback-badge');
  const solBox = document.getElementById('passage-solution-box');

  // If already marked correct, pressing Enter / checking again automatically advances to next passage
  if (solBox && solBox.style.display === 'block' && feedbackEl && feedbackEl.classList.contains('success')) {
    navPassage(1);
    return;
  }

  const val = inputEl ? inputEl.value.trim() : '';

  if (!val) {
    showToast("Vui lòng gõ chữ hoặc chọn phím bên dưới!", true);
    return;
  }

  const cleanInput = cleanStr(val);
  const cleanTarget = cleanStr(currentPassage.hanzi);
  const cleanPinyinTarget = cleanStr(currentPassage.pinyin);

  const isFullMatch = (cleanInput === cleanTarget) || (cleanInput === cleanPinyinTarget);
  const sim = calculateSimilarity(cleanInput, cleanTarget) || calculateSimilarity(cleanInput, cleanPinyinTarget);

  if (isFullMatch || sim >= 0.85) {
    onPassageCompletedSuccess(currentPassage);
  } else {
    handlePassageRealtimeInput(val);
    if (feedbackEl) {
      feedbackEl.style.display = 'flex';
      feedbackEl.className = 'dict-feedback-badge error';
      feedbackEl.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> <span>Chưa đúng! Hãy kiểm tra các ô màu đỏ để sửa lại nhé!</span>`;
      currentStreak = 0;
      showToast("Chưa chính xác! Thử nghe lại nhé ⚠️", true);
    }
  }
}

function revealPassageAnswer() {
  const solBox = document.getElementById('passage-solution-box');
  if (solBox) {
    solBox.style.display = (solBox.style.display === 'block') ? 'none' : 'block';
  }
}

function copyPassageSolution() {
  if (!currentPassage) return;
  const inputEl = document.getElementById('passage-dictation-input');
  if (inputEl) {
    inputEl.value = currentPassage.hanzi;
    handlePassageRealtimeInput(currentPassage.hanzi);
    checkPassageAnswer();
  }
}

function navPassage(direction) {
  if (!currentPassage) return;
  stopAllPassageAudio();
  const passagesInLevel = allPassages.filter(p => p.level === currentPassage.level);
  const curIdx = passagesInLevel.findIndex(p => p.id === currentPassage.id);
  const newIdx = curIdx + direction;

  if (newIdx >= 0 && newIdx < passagesInLevel.length) {
    openPassageWorkspace(passagesInLevel[newIdx]);
  } else if (newIdx >= passagesInLevel.length) {
    showToast("🎉 Xuất sắc! Bạn đã hoàn thành đoạn cuối cùng của cấp độ này!");
  }
}

function returnToPassageCatalog() {
  stopAllPassageAudio();
  const catalogView = document.getElementById('dict-passage-catalog-view');
  const workspaceView = document.getElementById('dict-passage-workspace-view');
  if (workspaceView) workspaceView.style.display = 'none';
  if (catalogView) catalogView.style.display = 'block';

  updatePassageResumeBanner();
  renderPassageGrid();
}

// Window bindings for HSK Passage Dictation
window.switchMainTab = switchMainTab;
window.selectPassageLevel = selectPassageLevel;
window.selectPassageLevelAndOpen = selectPassageLevelAndOpen;
window.resumeLastStudiedPassage = resumeLastStudiedPassage;
window.openPassageWorkspaceById = openPassageWorkspaceById;
window.openPassageWorkspace = openPassageWorkspace;
window.returnToPassageCatalog = returnToPassageCatalog;
window.playCurrentPassageAudio = playCurrentPassageAudio;
window.replayCurrentPassageAudio = replayCurrentPassageAudio;
window.setPassageSpeed = setPassageSpeed;
window.togglePassagePinyin = togglePassagePinyin;
window.togglePassageMeaning = togglePassageMeaning;
window.checkPassageAnswer = checkPassageAnswer;
window.revealPassageAnswer = revealPassageAnswer;
window.copyPassageSolution = copyPassageSolution;
window.navPassage = navPassage;
window.handlePassageRealtimeInput = handlePassageRealtimeInput;
window.togglePassageTileHint = togglePassageTileHint;
window.showPassageHint = showPassageHint;
window.inputPassageChar = inputPassageChar;
window.deleteLastPassageChar = deleteLastPassageChar;
window.clearPassageInput = clearPassageInput;

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initVideoDictationPage);
} else {
  initVideoDictationPage();
}

