import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

type AgentStatus = "idle" | "listening" | "processing" | "error";
type AgentMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
};

const formatTime = (secs: number) => {
  const mins = Math.floor(secs / 60);
  const remaining = secs % 60;
  return `${mins.toString().padStart(2, "0")}:${remaining
    .toString()
    .padStart(2, "0")}`;
};

const makeId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const ManufacturingVoiceAgent = () => {
  const [status, setStatus] = useState<AgentStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [messages, setMessages] = useState<AgentMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text:
        "Hi, I'm the floor support voice agent. Ask about machine status, SOPs, or maintenance.",
    },
  ]);

  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const timeoutsRef = useRef<number[]>([]);

  useEffect(() => {
    if (status !== "listening") {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setInterval(() => {
      setElapsed((prev) => prev + 1);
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
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      timeoutsRef.current.forEach((timeoutId) =>
        window.clearTimeout(timeoutId)
      );
      timeoutsRef.current = [];
    };
  }, []);

  const stopStream = () => {
    if (!streamRef.current) return;
    streamRef.current.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const startListening = async () => {
    if (status === "listening" || status === "processing") return;
    if (!navigator?.mediaDevices?.getUserMedia) {
      setStatus("error");
      setError("Microphone access is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setElapsed(0);
      setStatus("listening");
      setError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Microphone permission denied.";
      setStatus("error");
      setError(message);
    }
  };

  const stopListening = () => {
    if (status !== "listening") return;
    stopStream();
    setStatus("processing");
    setElapsed(0);

    const userTimeout = window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: "user", text: "(voice note captured)" },
      ]);
    }, 300);

    const assistantTimeout = window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: "assistant",
          text:
            "I can help with uptime, part numbers, or safety procedures. What do you need?",
        },
      ]);
      setStatus("idle");
    }, 800);

    timeoutsRef.current.push(userTimeout, assistantTimeout);
  };

  const toggleListening = () => {
    if (status === "listening") {
      stopListening();
      return;
    }
    startListening();
  };

  const statusLabel = (() => {
    if (status === "listening") return "Listening...";
    if (status === "processing") return "Processing...";
    if (status === "error") return "Mic issue";
    return "Tap to talk";
  })();

  return (
    <div className="flex w-full max-w-md flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Manufacturing Voice Agent
        </p>
        <h2 className="text-lg font-semibold text-slate-900">
          Line Support, on demand
        </h2>
        <p className="text-sm text-slate-600">
          Minimal MVP UI. Backend hook will plug into ElevenLabs + system
          prompt later.
        </p>
      </div>

      <div className="flex min-h-[180px] flex-col gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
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
          <div className="text-xs text-slate-500">Transcribing voice...</div>
        )}
      </div>

      <div className="flex flex-col items-center gap-3">
        <div className="relative flex items-center justify-center">
          {status === "listening" && (
            <>
              {[0, 1].map((ring) => (
                <span
                  key={ring}
                  className="absolute h-20 w-20 rounded-full border border-blue-300/60 animate-ping"
                  style={{
                    animationDelay: `${ring * 0.25}s`,
                    animationDuration: "1.6s",
                  }}
                />
              ))}
            </>
          )}
          <button
            type="button"
            onClick={toggleListening}
            className={cn(
              "relative z-10 flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition",
              status === "listening"
                ? "bg-red-500 hover:bg-red-600"
                : "bg-blue-600 hover:bg-blue-700",
              status === "processing" ? "cursor-not-allowed opacity-60" : ""
            )}
            aria-pressed={status === "listening"}
            aria-live="polite"
            disabled={status === "processing"}
          >
            {status === "listening" ? (
              <span className="h-5 w-5 rounded-sm bg-white" />
            ) : (
              <span className="h-4 w-4 rounded-full bg-white" />
            )}
          </button>
        </div>

        <div className="flex flex-col items-center gap-1 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{statusLabel}</span>
          {status === "listening" && (
            <span className="font-mono text-slate-600">
              {formatTime(elapsed)}
            </span>
          )}
          {error && <span className="text-red-600">{error}</span>}
        </div>
      </div>
    </div>
  );
};
