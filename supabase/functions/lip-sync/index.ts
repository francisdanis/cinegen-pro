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
    const { video_url, audio_url } = await req.json();
    
    const SYNCLABS_API_KEY = Deno.env.get('SYNCLABS_API_KEY');
    if (!SYNCLABS_API_KEY) {
      throw new Error('SYNCLABS_API_KEY is not configured');
    }

    console.log('Starting lip sync job...');
    console.log('Video URL:', video_url);
    console.log('Audio URL:', audio_url);

    // Start a lip sync job with Sync Labs
    const response = await fetch('https://api.sync.so/v2/generate', {
      method: 'POST',
      headers: {
        'x-api-key': SYNCLABS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'lipsync-1.8.0',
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
          pads: [0, 5, 0, 0], // Top, bottom, left, right padding
          sync_algorithm: 'dynamic', // Dynamic syncing for better quality
        },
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
