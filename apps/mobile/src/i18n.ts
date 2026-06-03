export type Language = "zh" | "en";

const messages = {
  zh: {
    appTitle: "语音对话",
    subtitle: "Mock 实时语音 MVP",
    language: "EN",
    connected: "会话已连接",
    disconnected: "尚未开始",
    listening: "正在聆听",
    speaking: "AI 正在回复",
    muted: "已静音",
    startCall: "开始通话",
    endCall: "结束",
    mute: "静音",
    unmute: "取消静音",
    inputPlaceholder: "输入消息...",
    send: "发送",
    permissionDenied: "麦克风权限被拒绝，请在系统设置中允许后重试。",
    apiError: "连接后端失败，请确认 API 已启动。",
    empty: "开始说话或输入文字，第一条消息会出现在这里。",
    mockTranscript: "这是一段模拟语音转写。",
    pendingVoice: "正在处理语音...",
    userLabel: "我",
    assistantLabel: "AI",
    roleLabel: "角色音色",
    roleDefault: "默认",
    roleGentleFemale: "温柔女声",
    roleCalmMale: "沉稳男声",
    roleLivelyFemale: "活泼女声",
    roleDeepMale: "磁性男声",
    roleChild: "童声"
  },
  en: {
    appTitle: "Voice Talk",
    subtitle: "Mock realtime voice MVP",
    language: "中文",
    connected: "Session connected",
    disconnected: "Not started",
    listening: "Listening",
    speaking: "AI responding",
    muted: "Muted",
    startCall: "Start call",
    endCall: "End",
    mute: "Mute",
    unmute: "Unmute",
    inputPlaceholder: "Type a message...",
    send: "Send",
    permissionDenied: "Microphone permission was denied. Enable it in system settings and try again.",
    apiError: "Could not reach the API. Make sure the API server is running.",
    empty: "Start speaking or type a message. Your first turn will appear here.",
    mockTranscript: "This is a simulated voice transcript.",
    pendingVoice: "Processing voice...",
    userLabel: "Me",
    assistantLabel: "AI",
    roleLabel: "Voice Role",
    roleDefault: "Default",
    roleGentleFemale: "Gentle Female",
    roleCalmMale: "Calm Male",
    roleLivelyFemale: "Lively Female",
    roleDeepMale: "Deep Male",
    roleChild: "Child"
  }
} as const;

export function t(language: Language, key: keyof typeof messages.zh): string {
  return messages[language][key];
}
