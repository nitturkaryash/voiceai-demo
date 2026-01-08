// Original component inspired by voice input concept
// Updated to capture raw audio via MediaRecorder (Arc-compatible).

import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

type AgentStatus = "idle" | "listening" | "processing" | "error";
type AgentMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
};

const makeId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const getSupportedMimeType = () => {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
  ];

  return (
    candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? ""
  );
};

const playAudioBlob = (audioBlob: Blob) => {
  if (typeof window === "undefined") return;
  const url = URL.createObjectURL(audioBlob);
  const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  audio.onerror = () => URL.revokeObjectURL(url);
  void audio.play();
};

export const PulseVoiceRecorder = () => {
  const [status, setStatus] = useState<AgentStatus>("idle");
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<AgentMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text:
        "Tap to talk. Your audio goes to the backend for an ElevenLabs reply.",
    },
  ]);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (status !== "listening") {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setInterval(() => {
      setDuration((prev) => prev + 1);
    }, 1000);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [status]);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const stopStream = () => {
    if (!streamRef.current) return;
    streamRef.current.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const sendAudio = async (audio: Blob) => {
    const apiUrl = import.meta.env.VITE_VOICE_API_URL as string | undefined;

    if (!apiUrl) {
      setStatus("error");
      setError("Set VITE_VOICE_API_URL in .env to enable voice processing.");
      return;
    }

    const formData = new FormData();
    formData.append("audio", audio, "voice.webm");

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Voice API error: ${response.status}`);
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const data = (await response.json().catch(() => null)) as
          | {
              transcript?: string;
              reply?: string;
              text?: string;
              message?: string;
            }
          | null;
        const transcript =
          data?.transcript || data?.text || "Voice note captured.";
        const reply = data?.reply || data?.message || "How can I help next?";

        setMessages((prev) => [
          ...prev,
          { id: makeId(), role: "user", text: transcript },
          { id: makeId(), role: "assistant", text: reply },
        ]);
        setStatus("idle");
        return;
      }

      const audioBlob = await response.blob();
      if (!audioBlob.size) {
        throw new Error("Empty audio response.");
      }

      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: "user", text: "Voice input sent." },
        { id: makeId(), role: "assistant", text: "Playing reply." },
      ]);
      playAudioBlob(audioBlob);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the voice backend."
      );
    }
  };

  const startListening = async () => {
    if (status === "listening" || status === "processing") return;
    if (!navigator?.mediaDevices?.getUserMedia) {
      setStatus("error");
      setError("Microphone access is not supported in this browser.");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setStatus("error");
      setError("MediaRecorder is not supported in this browser.");
      return;
    }

    setError(null);
    setDuration(0);
    setStatus("listening");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = getSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blobType = recorder.mimeType || "audio/webm";
        const audioBlob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];
        stopStream();

        if (audioBlob.size === 0) {
          setStatus("error");
          setError("No audio captured. Try again.");
          return;
        }

        setStatus("processing");
        void sendAudio(audioBlob);
      };

      recorder.start();
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error ? err.message : "Microphone permission denied."
      );
    }
  };

  const stopListening = () => {
    if (status !== "listening") return;
    if (!recorderRef.current) {
      setStatus("idle");
      return;
    }
    setStatus("processing");
    recorderRef.current.stop();
  };

  const handleToggle = () => {
    if (status === "listening") {
      stopListening();
    } else {
      void startListening();
    }
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins.toString().padStart(2, "0")}:${remainingSecs
      .toString()
      .padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col items-center gap-6 p-8">
      <div className="flex w-full flex-col gap-3">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "w-fit max-w-[85%] rounded-xl px-3 py-2 text-sm",
              message.role === "assistant"
                ? "bg-white text-slate-700 shadow-sm"
                : "ml-auto bg-blue-600 text-white"
            )}
          >
            {message.text}
          </div>
        ))}
        {status === "processing" && (
          <div className="text-xs text-slate-500">
            Sending audio to ElevenLabs...
          </div>
        )}
      </div>

      <div className="relative">
        {/* Animated pulse rings */}
        {status === "listening" && (
          <>
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className={cn(
                  "absolute inset-0 rounded-full border-2 border-blue-400/30",
                  "animate-ping"
                )}
                style={{
                  animationDelay: `${index * 0.3}s`,
                  animationDuration: "2s",
                }}
              />
            ))}
          </>
        )}

        {/* Main record button */}
        <button
          onClick={handleToggle}
          className={cn(
            "relative z-10 flex h-24 w-24 items-center justify-center rounded-full transition-all duration-300",
            status === "listening"
              ? "bg-red-500 shadow-lg shadow-red-500/50 hover:bg-red-600"
              : "bg-blue-500 shadow-lg shadow-blue-500/50 hover:bg-blue-600",
            status === "processing" ? "cursor-not-allowed opacity-60" : ""
          )}
          disabled={status === "processing"}
        >
          {status === "listening" ? (
            <div className="h-8 w-8 rounded-sm bg-white" />
          ) : (
            <div className="h-6 w-6 rounded-full bg-white" />
          )}
        </button>
      </div>

      {/* Duration display */}
      {status === "listening" && (
        <div className="text-2xl font-mono font-bold text-gray-700">
          {formatTime(duration)}
        </div>
      )}

      {error && <div className="text-sm text-red-500">{error}</div>}
    </div>
  );
};
