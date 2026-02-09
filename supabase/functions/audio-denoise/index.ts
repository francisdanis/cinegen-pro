import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const formData = await req.formData();
    const audioFile = formData.get('audio') as File;

    if (!audioFile) {
      throw new Error('Audio file is required');
    }

    // Helper to getenv or throw
    const getEnv = (key: string) => {
      const val = Deno.env.get(key);
      if (!val) throw new Error(`${key} is not configured`);
      return val;
    };

    const ELEVENLABS_API_KEY = getEnv('ELEVENLABS_API_KEY');

    console.log(`Denoising audio: ${audioFile.name}, size: ${audioFile.size} bytes`);

    // Use ElevenLabs Audio Isolation API
    const apiFormData = new FormData();
    apiFormData.append('audio', audioFile);

    const response = await fetch('https://api.elevenlabs.io/v1/audio-isolation', {
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
      },
      body: apiFormData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('ElevenLabs Audio Isolation error:', response.status, errorText);
      throw new Error(`Audio denoising failed: ${response.status} - ${errorText}`);
    }

    // Get the denoised audio as binary
    const denoisedAudio = await response.arrayBuffer();
    console.log('Audio denoised successfully, size:', denoisedAudio.byteLength);

    return new Response(denoisedAudio, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'audio/mpeg',
        'Content-Disposition': 'attachment; filename="denoised-audio.mp3"',
      },
    });

  } catch (error) {
    console.error('Audio denoise error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
