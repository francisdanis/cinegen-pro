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
    // Helper to getenv or throw
    const getEnv = (key: string) => {
      const val = Deno.env.get(key);
      if (!val) throw new Error(`${key} is not configured`);
      return val;
    };

    const { source_face_url, target_video_url, video_settings } = await req.json();

    const REPLICATE_API_KEY = getEnv('REPLICATE_API_KEY');

    console.log('Starting face swap prediction...');
    console.log('Source face:', source_face_url);
    console.log('Target video:', target_video_url);

    // Start a face swap prediction using video-faceswap-gpu model
    // Using a stable, tested model for reliable face swapping
    const response = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${REPLICATE_API_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'wait=30', // Wait up to 30s for faster cold starts
      },
      body: JSON.stringify({
        // Using ddvinh1/video-faceswap-gpu - stable and proven model
        version: "50a0a0018673852629578e627576326036b407e0dbd8cf8a0b5028296726dc5c",
        input: {
          source_image: source_face_url,
          target_video: target_video_url,
          face_enhancer: video_settings?.face_enhancer || 0.2, // Default to 0.2 if not provided
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Replicate API error:', response.status, errorText);
      throw new Error(`Replicate API error: ${response.status} - ${errorText}`);
    }

    const prediction = await response.json();
    console.log('Prediction started:', prediction.id);

    return new Response(
      JSON.stringify({
        success: true,
        prediction_id: prediction.id,
        status: prediction.status,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Face swap error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
