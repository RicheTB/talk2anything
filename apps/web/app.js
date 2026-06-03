/* ── Config ────────────────────────────────────── */
const API_URL  = "http://localhost:3001";
const TTS_URL  = "http://localhost:8000";

/* ── Voice Roles ──────────────────────────────── */
const voiceRoles = [
  { id: "default",         labelZh: "默认",     labelEn: "Default",        icon: "🎙️" },
  { id: "gentle_female",   labelZh: "温柔女声", labelEn: "Gentle Female",  icon: "🌸" },
  { id: "calm_male",       labelZh: "沉稳男声", labelEn: "Calm Male",      icon: "🎧" },
  { id: "lively_female",   labelZh: "活泼女声", labelEn: "Lively Female",  icon: "🎵" },
  { id: "deep_male",       labelZh: "磁性男声", labelEn: "Deep Male",      icon: "🎤" },
  { id: "child",           labelZh: "童声",     labelEn: "Child",          icon: "🌟" },
];

function getRoleLabel(roleId) {
  const role = voiceRoles.find(r => r.id === roleId);
  if (!role) return roleId;
  return lang === "zh" ? role.labelZh : role.labelEn;
}

/* ── i18n ──────────────────────────────────────── */
const i18n = {
  zh: {
    appTitle: "语音对话", subtitle: "Mock 实时语音 MVP", language: "EN",
    connected: "会话已连接", disconnected: "尚未开始",
    listening: "正在聆听", speaking: "AI 正在回复",
    muted: "已静音", ttsPlaying: "TTS 播放中",
    startCall: "开始通话", endCall: "结束",
    mute: "静音", unmute: "取消静音",
    inputPlaceholder: "输入消息...", send: "发送",
    permissionDenied: "麦克风权限被拒绝，请在系统设置中允许后重试。",
    apiError: "连接后端失败，请确认 API 已启动。",
    empty: "开始说话或输入文字，第一条消息会出现在这里。",
    mockTranscript: "这是一段模拟语音转写。",
    pendingVoice: "正在处理语音...",
    userLabel: "我", assistantLabel: "AI",
    roleLabel: "角色音色"
  },
  en: {
    appTitle: "Voice Talk", subtitle: "Mock realtime voice MVP", language: "中文",
    connected: "Session connected", disconnected: "Not started",
    listening: "Listening", speaking: "AI responding",
    muted: "Muted", ttsPlaying: "TTS playing",
    startCall: "Start call", endCall: "End",
    mute: "Mute", unmute: "Unmute",
    inputPlaceholder: "Type a message...", send: "Send",
    permissionDenied: "Microphone permission was denied. Enable it in system settings and try again.",
    apiError: "Could not reach the API. Make sure the API server is running.",
    empty: "Start speaking or type a message. Your first turn will appear here.",
    mockTranscript: "This is a simulated voice transcript.",
    pendingVoice: "Processing voice...",
    userLabel: "Me", assistantLabel: "AI",
    roleLabel: "Voice Role"
  }
};

let lang = "zh";
function t(key) { return i18n[lang][key] || key; }

/* ── DOM refs ──────────────────────────────────── */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const el = {
  langToggle:  $("#langToggle"),
  langLabel:   $("#langLabel"),
  errorBand:   $("#errorBand"),
  errorText:   $("#errorText"),
  statusIcon:  $("#statusIcon"),
  statusLabel: $("#statusLabel"),
  ttsIndicator:$("#ttsIndicator"),
  messageList: $("#messageList"),
  emptyHint:   $("#emptyHint"),
  callBtn:     $("#callBtn"),
  muteBtn:     $("#muteBtn"),
  ttsBtn:      $("#ttsBtn"),
  ttsIcon:     $("#ttsIcon"),
  input:       $("#input"),
  sendBtn:     $("#sendBtn"),
  controls:    $("#controls"),
  roleSelector: $("#roleSelector"),
  roleLabel:   $(".role-label")
};

/* ── State ─────────────────────────────────────── */
let sessionId = null;
let callState = "idle";  // idle | listening | speaking
let muted = false;
let busy = false;
let ttsEnabled = false;
let ttsIsSpeaking = false;
let messages = [];
let voiceRole = "default";

/* ── API ───────────────────────────────────────── */
async function apiCreateSession() {
  const res = await fetch(`${API_URL}/sessions`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to create session");
  const data = await res.json();
  return data.sessionId;
}

async function apiSendMessage(sid, content, mode) {
  const res = await fetch(`${API_URL}/sessions/${sid}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, mode })
  });
  if (!res.ok) throw new Error("Failed to send message");
  return res.json();
}

async function apiEndSession(sid) {
  await fetch(`${API_URL}/sessions/${sid}/end`, { method: "POST" });
}

/* ── TTS ───────────────────────────────────────── */
async function speakWithChatTTS(text) {
  try {
    const res = await fetch(`${TTS_URL}/synthesize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language: lang, role: voiceRole })
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data.ok || !data.audio_base64) return false;

    const audio = new Audio(`data:audio/wav;base64,${data.audio_base64}`);
    ttsIsSpeaking = true;
    updateStatus();
    audio.onended = () => { ttsIsSpeaking = false; updateStatus(); };
    audio.onerror = () => { ttsIsSpeaking = false; updateStatus(); };
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

function speakWithWebSpeech(text) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) { resolve(false); return; }
    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "zh" ? "zh-CN" : "en-US";
    utter.rate = 0.9;

    // Try to match voice by role
    const voices = window.speechSynthesis.getVoices();
    const roleVoiceHint = voiceRole === "gentle_female" || voiceRole === "lively_female" || voiceRole === "child"
      ? "female" : voiceRole === "calm_male" || voiceRole === "deep_male" ? "male" : null;

    if (roleVoiceHint && voices.length > 0) {
      const match = voices.find(v =>
        v.lang.startsWith(lang === "zh" ? "zh" : "en") &&
        v.name.toLowerCase().includes(roleVoiceHint)
      );
      if (match) utter.voice = match;
    }

    ttsIsSpeaking = true;
    updateStatus();
    utter.onend = () => { ttsIsSpeaking = false; updateStatus(); resolve(true); };
    utter.onerror = () => { ttsIsSpeaking = false; updateStatus(); resolve(false); };
    window.speechSynthesis.speak(utter);
  });
}

async function speakReply(text) {
  if (!ttsEnabled) return;
  stopSpeaking();

  // 1) Try ChatTTS4Talk remote service (with role)
  const ok = await speakWithChatTTS(text);
  if (ok) return;

  // 2) Fallback: browser Web Speech API
  await speakWithWebSpeech(text);
}

function stopSpeaking() {
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  ttsIsSpeaking = false;
  updateStatus();
}

/* ── UI Updates ───────────────────────────────── */
function showError(msg) {
  el.errorText.textContent = msg;
  el.errorBand.classList.remove("hidden");
}

function hideError() {
  el.errorBand.classList.add("hidden");
}

function updateStatus() {
  if (ttsIsSpeaking) {
    el.statusLabel.textContent = t("ttsPlaying");
    el.statusIcon.className = "status-dot active";
    el.ttsIndicator.classList.remove("hidden");
    return;
  }

  if (muted && callState !== "idle") {
    el.statusLabel.textContent = t("muted");
    el.statusIcon.className = "status-dot";
    el.ttsIndicator.classList.add("hidden");
    return;
  }

  if (callState === "listening") {
    el.statusLabel.textContent = t("listening");
    el.statusIcon.className = "status-dot active";
  } else if (callState === "speaking") {
    el.statusLabel.textContent = t("speaking");
    el.statusIcon.className = "status-dot active";
  } else if (sessionId) {
    el.statusLabel.textContent = t("connected");
    el.statusIcon.className = "status-dot active";
  } else {
    el.statusLabel.textContent = t("disconnected");
    el.statusIcon.className = "status-dot";
  }

  el.ttsIndicator.classList.add("hidden");
}

function updateControls() {
  if (callState === "idle") {
    el.callBtn.textContent = t("startCall");
    el.callBtn.classList.remove("danger");
    el.muteBtn.classList.add("hidden");
    el.ttsBtn.classList.add("hidden");
  } else {
    el.callBtn.textContent = t("endCall");
    el.callBtn.classList.add("danger");
    el.muteBtn.classList.remove("hidden");
    el.muteBtn.textContent = muted ? t("mute") : t("unmute");
    el.ttsBtn.classList.remove("hidden");
    if (ttsEnabled) {
      el.ttsBtn.classList.add("tts-on");
      el.ttsIcon.textContent = "🔊";
    } else {
      el.ttsBtn.classList.remove("tts-on");
      el.ttsIcon.textContent = "🔇";
    }
  }

  el.callBtn.disabled = busy;
  el.sendBtn.disabled = busy || el.input.value.trim() === "";
  el.input.disabled = busy;
}

function updateI18n() {
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      el.placeholder = t(key) || key;
    } else {
      el.textContent = t(key) || key;
    }
  });

  // Update language toggle label
  el.langLabel.textContent = lang === "zh" ? "EN" : "中文";

  // Update role chips
  updateRoleChips();
}

function updateRoleChips() {
  const chips = el.roleSelector.querySelectorAll(".role-chip");
  chips.forEach(chip => {
    const roleId = chip.dataset.role;
    const role = voiceRoles.find(r => r.id === roleId);
    if (role) {
      const labelSpan = chip.querySelector("span:last-child");
      if (labelSpan) {
        labelSpan.textContent = lang === "zh" ? role.labelZh : role.labelEn;
      }
    }
  });

  // Update role label
  if (el.roleLabel) {
    el.roleLabel.textContent = lang === "zh" ? "角色音色" : "Voice Role";
  }
}

function updateRoleSelector() {
  const chips = el.roleSelector.querySelectorAll(".role-chip");
  chips.forEach(chip => {
    if (chip.dataset.role === voiceRole) {
      chip.classList.add("active");
    } else {
      chip.classList.remove("active");
    }
  });
}

/* ── Messages ─────────────────────────────────── */
function makeMsg(role, content, mode, status) {
  return {
    id: "msg_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7),
    role, content, mode, status,
    createdAt: new Date().toISOString()
  };
}

function renderMessages() {
  el.messageList.innerHTML = "";

  if (messages.length === 0) {
    const hint = document.createElement("div");
    hint.className = "empty-hint";
    hint.textContent = t("empty");
    el.messageList.appendChild(hint);
    return;
  }

  messages.forEach(msg => {
    const row = document.createElement("div");
    row.className = `msg-row ${msg.role}`;

    const label = document.createElement("span");
    label.className = "msg-label";
    label.textContent = msg.role === "user" ? t("userLabel") : t("assistantLabel");

    const bubble = document.createElement("div");
    bubble.className = `bubble ${msg.status === "pending" ? "pending" : ""} ${msg.status === "error" ? "error" : ""}`;
    bubble.textContent = msg.content;

    const meta = document.createElement("div");
    meta.className = "msg-meta";
    meta.innerHTML = `
      <span class="mode-icon">${msg.mode === "voice" ? "🎤" : "💬"}</span>
      <span>${msg.status === "pending" ? "..." : new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
    `;

    bubble.appendChild(meta);
    row.appendChild(label);
    row.appendChild(bubble);
    el.messageList.appendChild(row);
  });

  el.messageList.scrollTop = el.messageList.scrollHeight;
}

/* ── Actions ───────────────────────────────────── */
async function ensureSession() {
  if (sessionId) return sessionId;
  sessionId = await apiCreateSession();
  updateStatus();
  updateControls();
  return sessionId;
}

async function handleStartCall() {
  hideError();
  busy = true;
  updateControls();

  try {
    const sid = await ensureSession();
    callState = "listening";
    updateStatus();
    updateControls();

    const pending = makeMsg("user", t("pendingVoice"), "voice", "pending");
    messages.push(pending);
    renderMessages();

    // Simulate recording delay then send
    await new Promise(r => setTimeout(r, 900));

    callState = "speaking";
    updateStatus();

    const response = await apiSendMessage(sid, t("mockTranscript"), "voice");
    messages = messages.filter(m => m.id !== pending.id);
    messages.push(response.message, response.reply);
    renderMessages();

    // Speak the AI reply
    speakReply(response.reply.content);

    callState = "listening";
    updateStatus();
    updateControls();
  } catch {
    showError(t("apiError"));
    callState = "idle";
    updateStatus();
    updateControls();
  } finally {
    busy = false;
    updateControls();
  }
}

async function handleEndCall() {
  busy = true;
  hideError();
  stopSpeaking();
  updateControls();

  try {
    if (sessionId) await apiEndSession(sessionId);
    sessionId = null;
    callState = "idle";
    muted = false;
    updateStatus();
    updateControls();
  } catch {
    showError(t("apiError"));
  } finally {
    busy = false;
    updateControls();
  }
}

async function handleSendText() {
  const content = el.input.value.trim();
  if (!content || busy) return;

  el.input.value = "";
  busy = true;
  hideError();
  updateControls();

  const pending = makeMsg("user", content, "text", "pending");
  messages.push(pending);
  renderMessages();

  try {
    const sid = await ensureSession();
    const response = await apiSendMessage(sid, content, "text");
    messages = messages.filter(m => m.id !== pending.id);
    messages.push(response.message, response.reply);
    renderMessages();

    // Speak the AI reply
    speakReply(response.reply.content);
  } catch {
    messages = messages.map(m => m.id === pending.id ? { ...m, status: "error" } : m);
    renderMessages();
    showError(t("apiError"));
  } finally {
    busy = false;
    updateControls();
  }
}

/* ── Event Listeners ───────────────────────────── */
el.callBtn.addEventListener("click", () => {
  if (callState === "idle") handleStartCall();
  else handleEndCall();
});

el.muteBtn.addEventListener("click", () => {
  muted = !muted;
  updateStatus();
  updateControls();
});

el.ttsBtn.addEventListener("click", () => {
  ttsEnabled = !ttsEnabled;
  if (!ttsEnabled) stopSpeaking();
  updateControls();
});

el.sendBtn.addEventListener("click", handleSendText);

el.input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSendText();
  }
});

el.input.addEventListener("input", () => {
  // Auto-resize
  el.input.style.height = "auto";
  el.input.style.height = Math.min(el.input.scrollHeight, 110) + "px";
});

el.langToggle.addEventListener("click", () => {
  stopSpeaking();
  lang = lang === "zh" ? "en" : "zh";
  updateI18n();
  updateStatus();
  updateControls();
  renderMessages();
});

// Role selector click handler
el.roleSelector.addEventListener("click", (e) => {
  const chip = e.target.closest(".role-chip");
  if (!chip) return;
  voiceRole = chip.dataset.role;
  updateRoleSelector();
});

/* ── Init ──────────────────────────────────────── */
updateStatus();
updateControls();
updateI18n();
updateRoleSelector();
