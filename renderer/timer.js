// ---- Constants ----
const FOCUS_TIME = 25 * 60;       // 25 min
const SHORT_BREAK_TIME = 5 * 60;  // 5 min
const LONG_BREAK_TIME = 15 * 60;  // 15 min
const SESSIONS_BEFORE_LONG = 4;

const PHASE_FOCUS = 'focus';
const PHASE_SHORT_BREAK = 'shortBreak';
const PHASE_LONG_BREAK = 'longBreak';

const PHASE_CONFIG = {
  [PHASE_FOCUS]: { label: '专注', color: '#ff6b6b', duration: FOCUS_TIME },
  [PHASE_SHORT_BREAK]: { label: '短休息', color: '#51cf66', duration: SHORT_BREAK_TIME },
  [PHASE_LONG_BREAK]: { label: '长休息', color: '#339af0', duration: LONG_BREAK_TIME },
};

const CIRCUMFERENCE = 2 * Math.PI * 90; // r=90

// ---- State ----
let phase = PHASE_FOCUS;
let timeLeft = FOCUS_TIME;
let totalDuration = FOCUS_TIME;
let timerId = null;
let isRunning = false;
let completedSessions = 0;
let focusCountInCycle = 0;

// ---- DOM elements ----
const phaseLabel = document.getElementById('phaseLabel');
const timerText = document.getElementById('timerText');
const ringProgress = document.getElementById('ringProgress');
const sessionCounter = document.getElementById('sessionCounter');
const btnStart = document.getElementById('btnStart');
const btnReset = document.getElementById('btnReset');
const btnMinimize = document.getElementById('btnMinimize');

// ---- Init ring ----
ringProgress.style.strokeDasharray = CIRCUMFERENCE;
ringProgress.style.strokeDashoffset = '0';

// ---- Helpers ----
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateDisplay() {
  timerText.textContent = formatTime(timeLeft);
  const progress = 1 - timeLeft / totalDuration;
  ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
}

function updateTray() {
  const symbol = phase === PHASE_FOCUS ? '🍅' : '☕';
  window.pomodoro.updateTray(`${symbol} ${formatTime(timeLeft)}`);
}

function updatePhaseUI() {
  const cfg = PHASE_CONFIG[phase];
  phaseLabel.textContent = cfg.label;
  phaseLabel.style.color = cfg.color;
  ringProgress.style.stroke = cfg.color;
  updateDisplay();
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  } catch (_) { /* ignore audio errors */ }
}

function notify(title, body) {
  window.pomodoro.sendNotification(title, body);
  playBeep();
}

function switchPhase() {
  if (phase === PHASE_FOCUS) {
    completedSessions++;
    focusCountInCycle++;
    sessionCounter.textContent = `完成: ${completedSessions} 个番茄`;
    if (focusCountInCycle >= SESSIONS_BEFORE_LONG) {
      phase = PHASE_LONG_BREAK;
      focusCountInCycle = 0;
    } else {
      phase = PHASE_SHORT_BREAK;
    }
    notify('时间到！', '专注结束，休息一下吧 ☕');
  } else {
    phase = PHASE_FOCUS;
    notify('休息结束', '开始新的专注吧 🍅');
  }

  const cfg = PHASE_CONFIG[phase];
  timeLeft = cfg.duration;
  totalDuration = cfg.duration;
  updatePhaseUI();
  updateTray();
}

function tick() {
  if (timeLeft <= 0) {
    stopTimer();
    switchPhase();
    startTimer();
    return;
  }
  timeLeft--;
  updateDisplay();
  updateTray();
}

function startTimer() {
  if (isRunning) return;
  isRunning = true;
  btnStart.textContent = '暂停';
  timerId = setInterval(tick, 1000);
}

function pauseTimer() {
  isRunning = false;
  btnStart.textContent = '开始';
  clearInterval(timerId);
  timerId = null;
}

function stopTimer() {
  pauseTimer();
}

function resetTimer() {
  stopTimer();
  const cfg = PHASE_CONFIG[phase];
  timeLeft = cfg.duration;
  totalDuration = cfg.duration;
  updateDisplay();
  updateTray();
}

// ---- Event listeners ----
btnStart.addEventListener('click', () => {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

btnReset.addEventListener('click', resetTimer);

btnMinimize.addEventListener('click', () => {
  window.pomodoro.hideWindow();
});

// ---- Init ----
updatePhaseUI();
updateTray();
