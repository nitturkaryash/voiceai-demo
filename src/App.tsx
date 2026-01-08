import { PulseVoiceRecorder } from "./components/PulseVoiceRecorder";

const App = () => {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(37,99,235,0.14),transparent_55%),radial-gradient(circle_at_bottom,rgba(14,116,144,0.12),transparent_45%),linear-gradient(180deg,#f8fafc,#eef2f7)]">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-8 px-6 py-16">
        <div className="text-center motion-rise">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
            Manufacturing MVP
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            Voice agent for the factory floor
          </h1>
          <p className="mt-4 max-w-2xl text-sm text-slate-600 sm:text-base">
            
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white/80 shadow-sm motion-rise-delay">
          <PulseVoiceRecorder />
        </div>

        <div className="text-xs text-slate-500 motion-rise-delay">
          Tap to record a voice request. Requires a backend endpoint to
          transcribe and respond.
        </div>
      </div>
    </div>
  );
};

export default App;
