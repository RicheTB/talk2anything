import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";
import { StatusBar } from "expo-status-bar";
import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions
} from "react-native";
import type { ConversationMessage } from "@voice-talk/shared";
import { createSession, endSession, sendMessage } from "./api";
import { t, type Language } from "./i18n";
import { useTts, type VoiceRole } from "./useTts";

type CallState = "idle" | "listening" | "speaking";

interface RoleOption {
  id: VoiceRole;
  icon: string;
  labelKey: keyof ReturnType<typeof t> extends string ? never : never;
}

const voiceRoles: { id: VoiceRole; icon: string; labelKeyZh: string; labelKeyEn: string }[] = [
  { id: "default",         icon: "🎙️", labelKeyZh: "roleDefault",       labelKeyEn: "roleDefault" },
  { id: "gentle_female",   icon: "🌸", labelKeyZh: "roleGentleFemale",  labelKeyEn: "roleGentleFemale" },
  { id: "calm_male",       icon: "🎧", labelKeyZh: "roleCalmMale",      labelKeyEn: "roleCalmMale" },
  { id: "lively_female",   icon: "🎵", labelKeyZh: "roleLivelyFemale",  labelKeyEn: "roleLivelyFemale" },
  { id: "deep_male",       icon: "🎤", labelKeyZh: "roleDeepMale",      labelKeyEn: "roleDeepMale" },
  { id: "child",           icon: "🌟", labelKeyZh: "roleChild",         labelKeyEn: "roleChild" },
];

export default function App() {
  const [language, setLanguage] = useState<Language>("zh");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [input, setInput] = useState("");
  const [callState, setCallState] = useState<CallState>("idle");
  const [muted, setMuted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<FlatList<ConversationMessage>>(null);
  const { width } = useWindowDimensions();
  const tts = useTts(language);

  const isWide = width >= 720;
  const statusLabel = useMemo(() => {
    if (tts.isSpeaking) return "TTS playing";
    if (muted && callState !== "idle") return t(language, "muted");
    if (callState === "listening") return t(language, "listening");
    if (callState === "speaking") return t(language, "speaking");
    return sessionId ? t(language, "connected") : t(language, "disconnected");
  }, [callState, language, muted, sessionId, tts.isSpeaking]);

  async function ensureSession(): Promise<string> {
    if (sessionId) return sessionId;
    const nextSessionId = await createSession();
    setSessionId(nextSessionId);
    return nextSessionId;
  }

  async function handleStartCall() {
    setError(null);
    setBusy(true);
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        setError(t(language, "permissionDenied"));
        return;
      }

      const activeSessionId = await ensureSession();
      setCallState("listening");
      setMessages((current) => [
        ...current,
        localMessage("user", t(language, "pendingVoice"), "voice", "pending")
      ]);

      setTimeout(async () => {
        try {
          setCallState("speaking");
          const response = await sendMessage(activeSessionId, t(language, "mockTranscript"), "voice");
          setMessages((current) => [
            ...current.filter((message) => message.status !== "pending"),
            response.message,
            response.reply
          ]);
          // Speak the AI reply via TTS
          tts.speakReply(response.reply);
          setCallState("listening");
        } catch {
          setError(t(language, "apiError"));
          setCallState("idle");
        }
      }, 900);
    } catch {
      setError(t(language, "apiError"));
      setCallState("idle");
    } finally {
      setBusy(false);
    }
  }

  async function handleEndCall() {
    setBusy(true);
    setError(null);
    tts.stop();
    try {
      if (sessionId) {
        await endSession(sessionId);
      }
      setSessionId(null);
      setCallState("idle");
      setMuted(false);
    } catch {
      setError(t(language, "apiError"));
    } finally {
      setBusy(false);
    }
  }

  async function handleSendText() {
    const content = input.trim();
    if (!content || busy) return;

    setInput("");
    setBusy(true);
    setError(null);
    const pending = localMessage("user", content, "text", "pending");
    setMessages((current) => [...current, pending]);

    try {
      const activeSessionId = await ensureSession();
      const response = await sendMessage(activeSessionId, content, "text");
      setMessages((current) => [
        ...current.filter((message) => message.id !== pending.id),
        response.message,
        response.reply
      ]);
      // Speak the AI reply via TTS
      tts.speakReply(response.reply);
    } catch {
      setMessages((current) =>
        current.map((message) => (message.id === pending.id ? { ...message, status: "error" } : message))
      );
      setError(t(language, "apiError"));
    } finally {
      setBusy(false);
    }
  }

  function toggleLanguage() {
    tts.stop();
    setLanguage((current) => (current === "zh" ? "en" : "zh"));
  }

  function getRoleLabel(role: typeof voiceRoles[number]): string {
    return language === "zh"
      ? t(language, role.labelKeyZh as keyof Parameters<typeof t>[1])
      : t(language, role.labelKeyEn as keyof Parameters<typeof t>[1]);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[styles.screen, isWide && styles.screenWide]}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{t(language, "appTitle")}</Text>
            <Text style={styles.subtitle}>{t(language, "subtitle")}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={toggleLanguage} style={styles.languageButton}>
            <Text style={styles.languageText}>🌐 {t(language, "language")}</Text>
          </Pressable>
        </View>

        {/* Role Selector */}
        <View style={styles.roleBar}>
          <Text style={styles.roleLabel}>{t(language, "roleLabel")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roleScroll}>
            {voiceRoles.map((role) => (
              <Pressable
                key={role.id}
                accessibilityRole="button"
                onPress={() => tts.setVoiceRole(role.id)}
                style={[
                  styles.roleChip,
                  tts.voiceRole === role.id && styles.roleChipActive
                ]}
              >
                <Text style={styles.roleIcon}>{role.icon}</Text>
                <Text style={[
                  styles.roleChipText,
                  tts.voiceRole === role.id && styles.roleChipTextActive
                ]}>
                  {getRoleLabel(role)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {error ? (
          <View style={styles.errorBand}>
            <Ionicons name="alert-circle-outline" size={20} color="#9b2c2c" />
            <Text numberOfLines={2} style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.statusBand}>
          <View style={styles.pulse}>
            <Ionicons
              name={(callState !== "idle" || sessionId) ? "radio" : "radio-outline"}
              size={22}
              color={callState !== "idle" || sessionId ? "#0f8f7a" : "#69736f"}
            />
          </View>
          <Text style={styles.statusText}>{statusLabel}</Text>
          {tts.isEnabled && (
            <Ionicons name="volume-high-outline" size={22} color="#0f8f7a" />
          )}
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          style={styles.messageList}
          contentContainerStyle={messages.length === 0 ? styles.emptyList : undefined}
          ListEmptyComponent={
            <Text style={styles.emptyText}>{t(language, "empty")}</Text>
          }
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item: message }) => {
            const isUser = message.role === "user";
            return (
              <View style={[styles.messageRow, isUser ? styles.messageRowUser : styles.messageRowAi]}>
                <Text style={styles.messageLabel}>
                  {isUser ? t(language, "userLabel") : t(language, "assistantLabel")}
                </Text>
                <View style={[
                  styles.bubble,
                  isUser ? styles.userBubble : styles.aiBubble,
                  message.status === "pending" && { opacity: 0.6 }
                ]}>
                  <Text style={styles.messageText}>{message.content}</Text>
                  <View style={styles.metaRow}>
                    <Ionicons
                      name={message.mode === "voice" ? "mic-outline" : "chatbubble-outline"}
                      size={12}
                      color="#69736f"
                    />
                    <Text style={styles.metaText}>
                      {message.status === "pending"
                        ? "..."
                        : new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </View>
                </View>
              </View>
            );
          }}
        />

        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            onPress={callState === "idle" ? handleStartCall : handleEndCall}
            disabled={busy}
            style={[
              styles.primaryControl,
              callState !== "idle" && styles.endControl,
              busy && styles.disabled
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons
                name={callState === "idle" ? "call-outline" : "call"}
                size={22}
                color="#ffffff"
              />
            )}
            <Text style={styles.primaryControlText}>
              {callState === "idle" ? t(language, "startCall") : t(language, "endCall")}
            </Text>
          </Pressable>

          {callState !== "idle" && (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => setMuted((prev) => !prev)}
                style={styles.iconControl}
              >
                <Ionicons
                  name={muted ? "mic-off-outline" : "mic-outline"}
                  size={22}
                  color="#17201d"
                />
                <Text style={styles.iconControlText}>
                  {muted ? t(language, "mute") : t(language, "unmute")}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={tts.toggle}
                style={[styles.iconControl, tts.isEnabled && styles.ttsActive]}
              >
                <Ionicons
                  name={tts.isEnabled ? "volume-high" : "volume-mute"}
                  size={22}
                  color={tts.isEnabled ? "#0f8f7a" : "#17201d"}
                />
                <Text style={[styles.iconControlText, tts.isEnabled && styles.ttsActiveText]}>TTS</Text>
              </Pressable>
            </>
          )}
        </View>

        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            placeholder={t(language, "inputPlaceholder")}
            placeholderTextColor="#a5b0ac"
            value={input}
            onChangeText={setInput}
            multiline
            editable={!busy}
            returnKeyType="send"
            blurOnSubmit
            onSubmitEditing={handleSendText}
          />
          <Pressable
            accessibilityRole="button"
            onPress={handleSendText}
            disabled={!input.trim() || busy}
            style={[styles.sendButton, (!input.trim() || busy) && styles.disabled]}
          >
            <Ionicons name="send-outline" size={19} color="#ffffff" />
            <Text style={styles.sendText}>{t(language, "send")}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function localMessage(
  role: ConversationMessage["role"],
  content: string,
  mode: ConversationMessage["mode"],
  status: ConversationMessage["status"]
): ConversationMessage {
  return {
    id: `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    mode,
    status,
    createdAt: new Date().toISOString()
  };
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f7f4ee"
  },
  screen: {
    flex: 1,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 12
  },
  screenWide: {
    maxWidth: 760
  },
  header: {
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  title: {
    color: "#17201d",
    fontSize: 30,
    fontWeight: "800"
  },
  subtitle: {
    color: "#69736f",
    fontSize: 14,
    marginTop: 2
  },
  languageButton: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cfd8d3",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ffffff"
  },
  languageText: {
    color: "#17201d",
    fontSize: 14,
    fontWeight: "700"
  },
  roleBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  roleLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#69736f"
  },
  roleScroll: {
    gap: 6,
    flexDirection: "row"
  },
  roleChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#cfd8d3",
    backgroundColor: "#ffffff"
  },
  roleChipActive: {
    borderColor: "#0f8f7a",
    backgroundColor: "#e6f3ef"
  },
  roleIcon: {
    fontSize: 14
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#17201d"
  },
  roleChipTextActive: {
    color: "#0f8f7a"
  },
  statusBand: {
    minHeight: 54,
    borderRadius: 8,
    backgroundColor: "#e6f3ef",
    borderWidth: 1,
    borderColor: "#b9ddd2",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  pulse: {
    width: 28,
    alignItems: "center"
  },
  statusText: {
    color: "#17201d",
    fontSize: 16,
    fontWeight: "700",
    flex: 1
  },
  errorBand: {
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: "#fff0ed",
    borderWidth: 1,
    borderColor: "#f1b6a8",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  errorText: {
    color: "#9b2c2c",
    flex: 1,
    fontSize: 13,
    lineHeight: 18
  },
  messageList: {
    paddingVertical: 8,
    gap: 10
  },
  emptyList: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  emptyText: {
    color: "#69736f",
    textAlign: "center",
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 320
  },
  messageRow: {
    maxWidth: "88%",
    gap: 4
  },
  messageRowUser: {
    alignSelf: "flex-end",
    alignItems: "flex-end"
  },
  messageRowAi: {
    alignSelf: "flex-start",
    alignItems: "flex-start"
  },
  messageLabel: {
    color: "#69736f",
    fontSize: 12,
    fontWeight: "700"
  },
  bubble: {
    borderRadius: 8,
    padding: 12,
    gap: 8
  },
  userBubble: {
    backgroundColor: "#d9ece5"
  },
  aiBubble: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0ded8"
  },
  messageText: {
    color: "#17201d",
    fontSize: 16,
    lineHeight: 22
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  metaText: {
    color: "#69736f",
    fontSize: 12
  },
  controls: {
    flexDirection: "row",
    gap: 10
  },
  primaryControl: {
    flex: 1,
    minHeight: 52,
    borderRadius: 8,
    backgroundColor: "#0f8f7a",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  endControl: {
    backgroundColor: "#be4b36"
  },
  primaryControlText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800"
  },
  iconControl: {
    width: 104,
    minHeight: 52,
    borderRadius: 8,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cfd8d3",
    alignItems: "center",
    justifyContent: "center",
    gap: 2
  },
  iconControlText: {
    color: "#17201d",
    fontSize: 12,
    fontWeight: "700"
  },
  ttsActive: {
    borderColor: "#0f8f7a",
    backgroundColor: "#e6f3ef"
  },
  ttsActiveText: {
    color: "#0f8f7a"
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingTop: 2
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 110,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cfd8d3",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: "#17201d",
    fontSize: 16
  },
  sendButton: {
    minWidth: 84,
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: "#293b36",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12
  },
  sendText: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 14
  },
  disabled: {
    opacity: 0.48
  }
});
