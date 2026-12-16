import React, { useEffect, useRef, useState } from "react";
import { View, AppState as NativeAppState } from "react-native";
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from "expo-audio";
import { Button, T, shared } from "../ui/components";
import { apiBase } from "../assistant/client";
import { useApp } from "../data/AppContext";
import { readAudio, removeAudio } from "../media/audio-file";
export function FoodDictation({
  onText,
  disabled,
}: {
  onText: (text: string) => void;
  disabled: boolean;
}) {
  const { state } = useApp(),
    recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY),
    status = useAudioRecorderState(recorder);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [audio, setAudio] = useState<{ uri: string; durationMs: number } | null>(
      null,
    );
  const controller = useRef<AbortController | null>(null),
    alive = useRef(true),
    lock = useRef(false),
    uri = useRef<string | null>(null),
    started = useRef(0),
    cancelled = useRef(false);
  useEffect(() => {
    alive.current = true;
    const sub = NativeAppState.addEventListener("change", (s) => {
      if (s !== "active") {
        cancelled.current = true;
        controller.current?.abort();
        void recorder.stop().catch(() => {});
      }
    });
    return () => {
      alive.current = false;
      cancelled.current = true;
      controller.current?.abort();
      void recorder.stop().catch(() => {});
      if (uri.current) removeAudio(uri.current);
      void setAudioModeAsync({ allowsRecording: false });
      sub.remove();
    };
  }, []);
  useEffect(() => {
    if (status.durationMillis >= 60000 && status.isRecording) void stop();
  }, [status.durationMillis, status.isRecording]);
  async function start() {
    if (lock.current || disabled) return;
    lock.current = true;
    setError("");
    cancelled.current = false;
    try {
      if (uri.current) removeAudio(uri.current);
      uri.current = null;
      const p = await requestRecordingPermissionsAsync();
      if (!p.granted)
        throw Error("No hay permiso de micrófono. Podés escribir la comida.");
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (cancelled.current || !alive.current) {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      started.current = Date.now();
      recorder.record({ forDuration: 60 });
      setAudio(null);
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error ? e.message : "No pudimos abrir el micrófono.",
        );
    } finally {
      lock.current = false;
    }
  }
  async function stop() {
    if (lock.current) return;
    lock.current = true;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const next = recorder.uri;
      if (alive.current && next && !cancelled.current) {
        uri.current = next;
        setAudio({
          uri: next,
          durationMs: Math.min(
            65000,
            Math.max(1, Date.now() - started.current),
          ),
        });
      }
    } catch {
      if (alive.current)
        setError("No pudimos terminar la grabación. Podés volver a intentar.");
    } finally {
      lock.current = false;
    }
  }
  function cancel() {
    cancelled.current = true;
    controller.current?.abort();
    controller.current = null;
    void recorder.stop().catch(() => {});
    void setAudioModeAsync({ allowsRecording: false });
    if (uri.current) removeAudio(uri.current);
    uri.current = null;
    setAudio(null);
    setBusy(false);
    setError("");
  }
  async function transcribe() {
    if (!audio || controller.current) return;
    const a = new AbortController();
    controller.current = a;
    setBusy(true);
    setError("");
    try {
      const file = await readAudio(audio.uri);
      if (a.signal.aborted) return;
      const r = await fetch(`${apiBase(state)}/api/media/transcribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: a.signal,
        body: JSON.stringify({ ...file, durationMs: audio.durationMs }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error ?? "No pudimos transcribir.");
      if (
        typeof data.text !== "string" ||
        !data.text.trim() ||
        data.text.length > 6000
      )
        throw Error("No reconocimos una frase.");
      if (alive.current && !a.signal.aborted) {
        onText(data.text);
        cancel();
      }
    } catch (e) {
      if (alive.current && !a.signal.aborted)
        setError(e instanceof Error ? e.message : "No pudimos transcribir.");
    } finally {
      if (controller.current === a) {
        controller.current = null;
        if (alive.current) setBusy(false);
      }
    }
  }
  return (
    <View style={{ gap: 6 }}>
      <View style={[shared.row, { flexWrap: "wrap" }]}>
        {status.isRecording ? (
          <Button variant="secondary" onPress={() => void stop()}>
            Terminar · {Math.floor(status.durationMillis / 1000)} s
          </Button>
        ) : audio ? (
          <Button loading={busy} onPress={() => void transcribe()}>
            Transcribir con Groq
          </Button>
        ) : (
          <Button
            disabled={disabled || busy}
            variant="ghost"
            icon="mic-outline"
            onPress={() => void start()}
          >
            Dictar comida
          </Button>
        )}
        {(audio || status.isRecording || busy) && (
          <Button variant="ghost" onPress={cancel}>
            Cancelar dictado
          </Button>
        )}
      </View>
      {audio && (
        <T muted style={{ fontSize: 11 }}>
          Al transcribir enviás el audio a Groq. Revisá el texto antes de tocar
          Enviar; todavía no registramos nada.
        </T>
      )}
      {!!error && <T style={shared.error}>{error}</T>}
    </View>
  );
}
