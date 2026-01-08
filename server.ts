const port = Number(Bun.env.PORT ?? 8787);
const elevenLabsKey = Bun.env.ELEVENLABS_API_KEY;
const voiceId = Bun.env.ELEVENLABS_VOICE_ID;
const modelId = Bun.env.ELEVENLABS_STS_MODEL ?? "eleven_v3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const jsonResponse = (status: number, payload: object) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });

Bun.serve({
  port,
  async fetch(req) {
    const url = new URL(req.url);

    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === "/api/voice" && req.method === "POST") {
      if (!elevenLabsKey || !voiceId) {
        return jsonResponse(500, {
          error: "Missing ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID.",
        });
      }

      let audio: Blob | null = null;

      try {
        const formData = await req.formData();
        const file = formData.get("audio");
        if (file instanceof Blob) {
          audio = file;
        }
      } catch (err) {
        return jsonResponse(400, {
          error: "Invalid form data.",
        });
      }

      if (!audio || audio.size === 0) {
        return jsonResponse(400, { error: "No audio file received." });
      }

      const elevenForm = new FormData();
      elevenForm.append("audio", audio, "voice.webm");
      if (modelId) {
        elevenForm.append("model_id", modelId);
      }

      const elevenResponse = await fetch(
        `https://api.elevenlabs.io/v1/speech-to-speech/${voiceId}`,
        {
          method: "POST",
          headers: {
            "xi-api-key": elevenLabsKey,
            Accept: "audio/mpeg",
          },
          body: elevenForm,
        }
      );

      if (!elevenResponse.ok) {
        const details = await elevenResponse.text().catch(() => "");
        return jsonResponse(502, {
          error: "ElevenLabs request failed.",
          details: details || `Status ${elevenResponse.status}`,
        });
      }

      const contentType =
        elevenResponse.headers.get("content-type") ?? "audio/mpeg";

      return new Response(elevenResponse.body, {
        headers: {
          ...corsHeaders,
          "Content-Type": contentType,
        },
      });
    }

    return new Response("Not found", {
      status: 404,
      headers: corsHeaders,
    });
  },
});

console.log(`Voice server running on http://localhost:${port}/api/voice`);
