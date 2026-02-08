import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";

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
    const voiceName = formData.get('name') as string;
    const description = formData.get('description') as string || 'Cloned voice from CineGen';

    if (!audioFile || !voiceName) {
      throw new Error('Audio file and voice name are required');
    }

    const ELEVENLABS_API_KEY = Deno.env.get('ELEVENLABS_API_KEY');
    if (!ELEVENLABS_API_KEY) {
      throw new Error('ELEVENLABS_API_KEY is not configured');
    }

    console.log(`Cloning voice: ${voiceName}`);
    console.log(`Audio file: ${audioFile.name}, size: ${audioFile.size} bytes`);

    // Create the voice clone using ElevenLabs API
    const apiFormData = new FormData();
    apiFormData.append('name', voiceName);
    apiFormData.append('description', description);
    apiFormData.append('files', audioFile);
    
    // Optional: Add labels for organization
    apiFormData.append('labels', JSON.stringify({ source: 'cinegen' }));

    const response = await fetch('https://api.elevenlabs.io/v1/voices/add', {
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
      },
      body: apiFormData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('ElevenLabs API error:', response.status, errorText);
      throw new Error(`Voice cloning failed: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log('Voice cloned successfully:', result.voice_id);

    return new Response(
      JSON.stringify({
        success: true,
        voice_id: result.voice_id,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Voice clone error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
