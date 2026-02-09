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

    const { video_url, audio_url, video_settings } = await req.json();

    const SYNCLABS_API_KEY = getEnv('SYNCLABS_API_KEY');

    console.log('Starting lip sync job...');
    console.log('Video URL:', video_url);
    console.log('Audio URL:', audio_url);

    // Start a lip sync job with Sync Labs - optimized for quality & speed
    const response = await fetch('https://api.sync.so/v2/generate', {
      method: 'POST',
      headers: {
        'x-api-key': SYNCLABS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'lipsync-2', // Latest model with better accuracy and speed
        input: [
          {
            type: 'video',
            url: video_url,
          },
          {
            type: 'audio',
            url: audio_url,
          },
        ],
        options: {
          // Optimized padding for better mouth visibility
          pads: video_settings?.lip_sync_pads || [0, 10, 0, 0], // Increased bottom padding for chin area
          // Use optimized sync algorithm for faster processing
          output_format: 'mp4',
          sync_mode: video_settings?.lip_sync_mode || 'cut_off',
        },
        webhookUrl: null, // We poll instead for faster response detection
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Sync Labs API error:', response.status, errorText);
      throw new Error(`Sync Labs API error: ${response.status} - ${errorText}`);
    }

    const job = await response.json();
    console.log('Lip sync job started:', job.id);

    return new Response(
      JSON.stringify({
        success: true,
        job_id: job.id,
        status: job.status,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Lip sync error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
