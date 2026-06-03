import { Audio } from "expo-av";
import * as Speech from "expo-speech";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ConversationMessage } from "@voice-talk/shared";

export type TtsLanguage = "zh" | "en";
export type VoiceRole = "default" | "gentle_female" | "calm_male" | "lively_female" | "deep_male" | "child";

const TTS_URL = process.env.EXPO_PUBLIC_TTS_URL ?? "http://localhost:8000";

const langMap: Record<TtsLanguage, string> = {
  zh: "zh-CN",
  en: "en-US"
};

async function fetchTtsAudio(text: string, language: TtsLanguage, role: VoiceRole): Promise<string | null> {
  try {
    const response = await fetch(`${TTS_URL}/synthesize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language, role })
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data.ok && data.audio_base64) {
      return data.audio_base64 as string;
    }
    return null;
  } catch {
    return null;
  }
}

export function useTts(language: TtsLanguage) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);
  const [voiceRole, setVoiceRole] = useState<VoiceRole>("default");
  const enabledRef = useRef(isEnabled);
  const voiceRoleRef = useRef(voiceRole);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    enabledRef.current = isEnabled;
  }, [isEnabled]);

  useEffect(() => {
    voiceRoleRef.current = voiceRole;
  }, [voiceRole]);

  useEffect(() => {
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true
    }).catch(() => {});
  }, []);

  /** Speak an assistant voice reply via ChatTTS4Talk, with expo-speech fallback. */
  const speakReply = useCallback(
    async (message: ConversationMessage) => {
      if (!enabledRef.current || message.role !== "assistant") return;
      await stop();

      // 1) Try ChatTTS4Talk remote service (with role)
      const audioBase64 = await fetchTtsAudio(message.content, language, voiceRoleRef.current);
      if (audioBase64) {
        try {
          const base64Uri = `data:audio/wav;base64,${audioBase64}`;
          const { sound } = await Audio.Sound.createAsync(
            { uri: base64Uri },
            { shouldPlay: true }
          );
          soundRef.current = sound;
          setIsSpeaking(true);
          sound.setOnPlaybackStatusUpdate((status) => {
            if (status.isLoaded && status.didJustFinish) {
              setIsSpeaking(false);
              soundRef.current = null;
              sound.unloadAsync().catch(() => {});
            }
          });
          return;
        } catch {
          // Fall through to expo-speech
        }
      }

      // 2) Fallback: device TTS via expo-speech
      Speech.speak(message.content, {
        language: langMap[language],
        rate: 0.9,
        onStart: () => setIsSpeaking(true),
        onDone: () => setIsSpeaking(false),
        onStopped: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false)
      });
    },
    [language]
  );

  const stop = useCallback(async () => {
    Speech.stop();
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch { /* ignore */ }
      soundRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  const toggle = useCallback(() => {
    setIsEnabled((prev) => {
      if (prev) {
        Speech.stop();
        if (soundRef.current) {
          soundRef.current.stopAsync().catch(() => {});
          soundRef.current.unloadAsync().catch(() => {});
          soundRef.current = null;
        }
        setIsSpeaking(false);
      }
      return !prev;
    });
  }, []);

  return { isSpeaking, isEnabled, voiceRole, setVoiceRole, speakReply, stop, toggle };
}
