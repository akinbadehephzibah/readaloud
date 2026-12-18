(() => {
  const $ = (id) => document.getElementById(id);
  const synth = window.speechSynthesis;
  const els = {
    text: $('textInput'), words: $('wordCount'), chars: $('charCount'), voice: $('voiceSelect'),
    speed: $('speedRange'), speedOut: $('speedValue'), pitch: $('pitchRange'), pitchOut: $('pitchValue'),
    volume: $('volumeRange'), volumeOut: $('volumeValue'), speak: $('speakBtn'), pause: $('pauseBtn'),
    resume: $('resumeBtn'), stop: $('stopBtn'), replay: $('replayBtn'), back: $('backBtn'),
    forward: $('forwardBtn'), status: $('statusPill'), title: $('playerTitle'), subtitle: $('playerSubtitle'),
    message: $('playbackMessage'), sentence: $('currentSentence'), fill: $('progressFill'),
    knob: $('progressKnob'), track: $('progressTrack'), percent: $('progressPercent'),
    elapsed: $('elapsedTime'), total: $('totalTime'), toast: $('toast')
  };

  let voices = [];
  let chunks = [];
  let currentChunk = 0;
  let currentChar = 0;
  let isPaused = false;
  let isSpeaking = false;
  let sessionStartedAt = 0;
  let pausedDuration = 0;
  let pauseStartedAt = 0;
  let elapsedBeforePause = 0;
  let estimatedDuration = 0;
  let timer = null;
  let toastTimer = null;

  const sampleText = "Welcome to ReadFlow. This is your personal text-to-speech reading space. Paste your notes, choose a voice, and listen at a speed that feels comfortable. You can pause, resume, replay, or skip forward and backward as you read. Take your time, stay curious, and enjoy learning in a new way.";

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2400);
  }
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
    const s = Math.floor(seconds);
    return `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;
  }
  function updateCounts() {
    const value = els.text.value;
    const words = value.trim() ? value.trim().split(/\s+/).length : 0;
    els.words.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
    els.chars.textContent = `${value.length} ${value.length === 1 ? 'character' : 'characters'}`;
    els.total.textContent = formatTime(estimateSeconds(value));
  }
  function estimateSeconds(text) {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    return words / (155 * Number(els.speed.value)) * 60;
  }
  function splitIntoChunks(text) {
    // Keep utterances reasonably short; some browser speech engines limit long utterances.
    const sentences = text.match(/[^.!?]+[.!?]+[\s]*/g) || [text];
    const result = [];
    let buffer = '';
    for (const sentence of sentences) {
      if ((buffer + sentence).length > 220 && buffer.trim()) {
        result.push(buffer.trim());
        buffer = '';
      }
      buffer += sentence;
    }
    if (buffer.trim()) result.push(buffer.trim());
    return result;
  }
  function selectedVoice() {
    return voices.find(v => v.name === els.voice.value) || null;
  }
  function loadVoices() {
    voices = synth ? synth.getVoices() : [];
    const previous = els.voice.value;
    els.voice.innerHTML = '';
    if (!voices.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Default device voice';
      els.voice.append(option);
      $('voiceNote').textContent = 'Your browser may load voices shortly.';
      return;
    }
    const english = voices.filter(v => v.lang && v.lang.toLowerCase().startsWith('en'));
    const list = english.length ? english : voices;
    list.forEach((voice, index) => {
      const option = document.createElement('option');
      option.value = voice.name;
      option.textContent = `${voice.name} (${voice.lang})${voice.default ? ' · Default' : ''}`;
      els.voice.append(option);
      if (voice.name === previous) option.selected = true;
      else if (!previous && voice.default) option.selected = true;
      else if (!previous && index === 0) option.selected = true;
    });
    $('voiceNote').textContent = `${list.length} voice${list.length === 1 ? '' : 's'} available on this device.`;
  }
  function setStatus(label, active = false) {
    els.status.lastChild.textContent = ` ${label}`;
    els.status.classList.toggle('playing', active);
  }
  function updateButtons() {
    els.pause.disabled = !isSpeaking || isPaused;
    els.resume.disabled = !isSpeaking || !isPaused;
    els.stop.disabled = !isSpeaking;
  }
  function updateProgress(percent, elapsed = percent / 100 * estimatedDuration) {
    const p = Math.max(0, Math.min(100, percent));
    els.fill.style.width = `${p}%`;
    els.knob.style.left = `${p}%`;
    els.percent.textContent = `${Math.round(p)}%`;
    els.elapsed.textContent = formatTime(elapsed);
    els.track.setAttribute('aria-valuenow', String(Math.round(p)));
  }
  function setCurrentSentence(text) {
    els.sentence.textContent = text || 'Your spoken sentence will appear here as you listen.';
  }
  function speakChunk(index) {
    if (!synth || index >= chunks.length) {
      finishReading();
      return;
    }
    currentChunk = index;
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    const voice = selectedVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = Number(els.speed.value);
    utterance.pitch = Number(els.pitch.value);
    utterance.volume = Number(els.volume.value);
    utterance.onstart = () => {
      isSpeaking = true; isPaused = false;
      els.title.textContent = 'Reading your text';
      els.subtitle.textContent = voice ? `${voice.name} · ${els.speed.value}× speed` : `Device voice · ${els.speed.value}× speed`;
      setStatus('Speaking', true); updateButtons();
      setCurrentSentence(chunks[index]);
    };
    utterance.onboundary = (event) => {
      if (typeof event.charIndex === 'number') {
        const prior = chunks.slice(0, index).join(' ').length;
        currentChar = prior + event.charIndex;
      }
    };
    utterance.onend = () => {
      if (!isPaused && isSpeaking) speakChunk(index + 1);
    };
    utterance.onerror = (event) => {
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        els.message.textContent = `Speech error: ${event.error}. Try another voice or browser.`;
        finishReading(false);
      }
    };
    synth.speak(utterance);
  }
  function startTimer() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (!isSpeaking || isPaused) return;
      const elapsed = elapsedBeforePause + (Date.now() - sessionStartedAt - pausedDuration) / 1000;
      updateProgress(estimatedDuration ? elapsed / estimatedDuration * 100 : 0, elapsed);
    }, 300);
  }
  function startReading(fromStart = true) {
    const text = els.text.value.trim();
    if (!text) { showToast('Paste or type some text first.'); els.text.focus(); return; }
    if (!synth) { showToast('Speech synthesis is not supported in this browser.'); return; }
    synth.cancel();
    chunks = splitIntoChunks(text);
    if (!chunks.length) return;
    if (fromStart) { currentChunk = 0; currentChar = 0; elapsedBeforePause = 0; }
    estimatedDuration = estimateSeconds(text);
    pausedDuration = 0; pauseStartedAt = 0; sessionStartedAt = Date.now();
    isSpeaking = true; isPaused = false;
    els.message.textContent = 'Reading aloud. You can pause or skip at any time.';
    updateProgress(fromStart ? 0 : currentChunk / chunks.length * 100, elapsedBeforePause);
    speakChunk(currentChunk);
    startTimer();
  }
  function finishReading(completed = true) {
    isSpeaking = false; isPaused = false;
    clearInterval(timer);
    updateButtons();
    setStatus(completed ? 'Finished' : 'Stopped');
    if (completed) {
      updateProgress(100, estimatedDuration);
      els.title.textContent = 'You reached the end';
      els.subtitle.textContent = 'Your reading session is complete.';
      els.message.textContent = 'Finished — press Replay to listen again.';
      setCurrentSentence('You have reached the end of your text. Well done!');
    }
  }
  function stopReading() {
    if (synth) synth.cancel();
    finishReading(false);
    els.title.textContent = 'Reading stopped';
    els.subtitle.textContent = 'Your text is still here whenever you are ready.';
    els.message.textContent = 'Stopped — press Speak or Replay to start again.';
    setStatus('Stopped');
  }
  function pauseReading() {
    if (!isSpeaking || isPaused) return;
    synth.pause();
    isPaused = true;
    pauseStartedAt = Date.now();
    setStatus('Paused');
    els.message.textContent = 'Paused — resume whenever you are ready.';
    updateButtons();
  }
  function resumeReading() {
    if (!isSpeaking || !isPaused) return;
    synth.resume();
    pausedDuration += Date.now() - pauseStartedAt;
    isPaused = false;
    setStatus('Speaking', true);
    els.message.textContent = 'Back to reading.';
    updateButtons();
  }
  function jumpSeconds(delta) {
    if (!chunks.length) { showToast('Start a reading session first.'); return; }
    // Estimate the target from average words per minute, then restart at the nearest sentence.
    const totalWords = els.text.value.trim().split(/\s+/).length;
    const wordsPerSecond = 155 * Number(els.speed.value) / 60;
    const currentElapsed = elapsedBeforePause + (isSpeaking && !isPaused ? (Date.now() - sessionStartedAt - pausedDuration) / 1000 : 0);
    const targetWords = Math.max(0, Math.min(totalWords, Math.round((currentElapsed + delta) * wordsPerSecond)));
    const allText = els.text.value.trim();
    const words = allText.split(/\s+/);
    const targetChar = words.slice(0, targetWords).join(' ').length;
    let accumulated = 0, targetChunk = 0;
    for (let i = 0; i < chunks.length; i++) {
      accumulated += chunks[i].length + 1;
      if (accumulated >= targetChar) { targetChunk = i; break; }
      targetChunk = i;
    }
    if (isSpeaking) synth.cancel();
    currentChunk = targetChunk;
    elapsedBeforePause = Math.max(0, Math.min(estimatedDuration, targetWords / wordsPerSecond));
    pausedDuration = 0;
    sessionStartedAt = Date.now();
    isSpeaking = true; isPaused = false;
    updateProgress(estimatedDuration ? elapsedBeforePause / estimatedDuration * 100 : 0, elapsedBeforePause);
    els.message.textContent = delta > 0 ? 'Skipping forward…' : 'Going back…';
    speakChunk(currentChunk);
    startTimer();
  }
  function replay() { startReading(true); }

  els.text.addEventListener('input', updateCounts);
  els.speed.addEventListener('input', () => { els.speedOut.textContent = `${Number(els.speed.value).toFixed(2).replace(/0$/,'')}×`; updateCounts(); });
  els.pitch.addEventListener('input', () => els.pitchOut.textContent = Number(els.pitch.value).toFixed(1));
  els.volume.addEventListener('input', () => els.volumeOut.textContent = `${Math.round(Number(els.volume.value) * 100)}%`);
  els.speak.addEventListener('click', () => startReading(true));
  els.pause.addEventListener('click', pauseReading);
  els.resume.addEventListener('click', resumeReading);
  els.stop.addEventListener('click', stopReading);
  els.replay.addEventListener('click', replay);
  els.back.addEventListener('click', () => jumpSeconds(-10));
  els.forward.addEventListener('click', () => jumpSeconds(10));
  $('clearBtn').addEventListener('click', () => { stopReading(); els.text.value = ''; updateCounts(); setCurrentSentence('Your spoken sentence will appear here as you listen.'); els.title.textContent = 'Ready when you are'; showToast('Text cleared.'); });
  $('sampleBtn').addEventListener('click', () => { els.text.value = sampleText; updateCounts(); showToast('Sample text added. Press Speak to listen.'); });
  $('copyBtn').addEventListener('click', async () => {
    if (!els.text.value) return showToast('There is no text to copy.');
    try { await navigator.clipboard.writeText(els.text.value); showToast('Text copied to clipboard.'); }
    catch { els.text.select(); document.execCommand('copy'); showToast('Text copied.'); }
  });
  $('saveBtn').addEventListener('click', () => {
    try { localStorage.setItem('readflow-notes', els.text.value); showToast('Notes saved in this browser.'); }
    catch { showToast('Could not save notes in this browser.'); }
  });
  $('themeToggle').addEventListener('click', () => {
    const dark = document.body.classList.toggle('dark');
    localStorage.setItem('readflow-theme', dark ? 'dark' : 'light');
    $('themeIcon').textContent = dark ? '☀' : '☾';
    $('themeLabel').textContent = dark ? 'Light mode' : 'Dark mode';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#171923' : '#eef0f5';
  });
  function seekByTrack(event) {
    const rect = els.track.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const seconds = percent * estimatedDuration;
    const delta = seconds - (elapsedBeforePause + (isSpeaking && !isPaused ? (Date.now() - sessionStartedAt - pausedDuration) / 1000 : 0));
    jumpSeconds(delta);
  }
  els.track.addEventListener('click', seekByTrack);
  els.track.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') jumpSeconds(10);
    if (event.key === 'ArrowLeft') jumpSeconds(-10);
  });

  if (synth) {
    loadVoices();
    synth.onvoiceschanged = loadVoices;
  } else {
    els.voice.innerHTML = '<option>Speech not supported</option>';
    els.speak.disabled = true;
  }
  try {
    if (localStorage.getItem('readflow-theme') === 'dark') {
      document.body.classList.add('dark'); $('themeIcon').textContent = '☀'; $('themeLabel').textContent = 'Light mode';
    }
    const saved = localStorage.getItem('readflow-notes');
    if (saved) { els.text.value = saved; updateCounts(); }
  } catch {}
  updateCounts();
  updateButtons();
})();