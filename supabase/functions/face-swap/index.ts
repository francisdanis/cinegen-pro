import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { source_face_url, target_video_url } = await req.json();
    
    const REPLICATE_API_KEY = Deno.env.get('REPLICATE_API_KEY');
    if (!REPLICATE_API_KEY) {
      throw new Error('REPLICATE_API_KEY is not configured');
    }

    console.log('Starting face swap prediction...');
    console.log('Source face:', source_face_url);
    console.log('Target video:', target_video_url);

    // Start a face swap prediction using hacksider/deep-live-cam for higher quality
    // This model offers better face blending and faster processing
    const response = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${REPLICATE_API_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'wait=60', // Wait up to 60s for faster cold starts
      },
      body: JSON.stringify({
        // Using hacksider/deep-live-cam - higher quality face swap with better blending
        version: "7eb35aac9e0f29fcfd6f54d8b9e7330eb7ba6941f885e1acd6ad99f32b8c0b31",
        input: {
          source_path: source_face_url,
          target_path: target_video_url,
          // Quality optimization parameters
          face_enhancer: "gfpgan", // Enhance face quality using GFPGAN
          execution_threads: 8, // More threads for faster processing
          video_quality: 20, // Higher quality output (lower = better, 0-51 range)
          output_video_encoder: "libx264", // Standard H.264 for compatibility
          keep_audio: true, // Preserve original audio for lip sync later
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
