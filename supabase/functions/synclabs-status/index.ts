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

    const { job_id } = await req.json();

    const SYNCLABS_API_KEY = getEnv('SYNCLABS_API_KEY');

    console.log('Checking lip sync job status:', job_id);

    const response = await fetch(`https://api.sync.so/v2/generate/${job_id}`, {
      method: 'GET',
      headers: {
        'x-api-key': SYNCLABS_API_KEY,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Sync Labs API error:', response.status, errorText);
      throw new Error(`Sync Labs API error: ${response.status} - ${errorText}`);
    }

    const job = await response.json();
    console.log('Job status:', job.status);

    return new Response(
      JSON.stringify({
        success: true,
        status: job.status,
        output_url: job.outputUrl,
        error: job.error,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Sync Labs status error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
