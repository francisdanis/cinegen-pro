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

    const { prediction_id } = await req.json();

    const REPLICATE_API_KEY = getEnv('REPLICATE_API_KEY');

    console.log('Checking prediction status:', prediction_id);

    const response = await fetch(`https://api.replicate.com/v1/predictions/${prediction_id}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${REPLICATE_API_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Replicate API error:', response.status, errorText);
      throw new Error(`Replicate API error: ${response.status} - ${errorText}`);
    }

    const prediction = await response.json();
    console.log('Prediction status:', prediction.status);

    return new Response(
      JSON.stringify({
        success: true,
        status: prediction.status,
        output: prediction.output,
        error: prediction.error,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Replicate status error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
