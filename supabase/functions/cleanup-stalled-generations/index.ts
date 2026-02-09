import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Configuration
const STALL_TIMEOUT_MINUTES = 15; // Consider stalled after 15 minutes without update
const MAX_RETRY_ATTEMPTS = 2; // Max retries before marking as permanently failed

interface Generation {
  id: string;
  status: string;
  updated_at: string;
  error_message: string | null;
  retry_count?: number;
}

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

    const supabaseUrl = getEnv('SUPABASE_URL');
    const supabaseServiceKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log('Starting cleanup of stalled generations...');

    // Calculate the cutoff time (generations not updated in STALL_TIMEOUT_MINUTES)
    const cutoffTime = new Date(Date.now() - STALL_TIMEOUT_MINUTES * 60 * 1000).toISOString();

    // Find stalled generations (in processing states but not updated recently)
    const processingStatuses = [
      'pending',
      'voice_synthesis',
      'face_mapping',
      'lip_sync',
      'finalizing'
    ];

    const { data: stalledGenerations, error: fetchError } = await supabase
      .from('generations')
      .select('id, status, updated_at, error_message')
      .in('status', processingStatuses)
      .lt('updated_at', cutoffTime);

    if (fetchError) {
      console.error('Error fetching stalled generations:', fetchError);
      throw fetchError;
    }

    if (!stalledGenerations || stalledGenerations.length === 0) {
      console.log('No stalled generations found');
      return new Response(
        JSON.stringify({
          success: true,
          message: 'No stalled generations found',
          processed: 0
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${stalledGenerations.length} stalled generations`);

    const results = {
      markedFailed: 0,
      errors: [] as string[],
    };

    // Process each stalled generation
    for (const generation of stalledGenerations as Generation[]) {
      try {
        const stalledMinutes = Math.round(
          (Date.now() - new Date(generation.updated_at).getTime()) / 60000
        );

        console.log(`Processing stalled generation ${generation.id} (status: ${generation.status}, stalled for ${stalledMinutes} min)`);

        // Mark as failed with timeout error
        const { error: updateError } = await supabase
          .from('generations')
          .update({
            status: 'failed',
            error_message: `Generation timed out after ${stalledMinutes} minutes in "${generation.status}" stage. The external AI service may be experiencing issues. Please try again.`,
            updated_at: new Date().toISOString(),
          })
          .eq('id', generation.id);

        if (updateError) {
          console.error(`Error updating generation ${generation.id}:`, updateError);
          results.errors.push(`Failed to update ${generation.id}: ${updateError.message}`);
        } else {
          results.markedFailed++;
          console.log(`Marked generation ${generation.id} as failed`);
        }

      } catch (genError) {
        const errorMsg = genError instanceof Error ? genError.message : 'Unknown error';
        console.error(`Error processing generation ${generation.id}:`, genError);
        results.errors.push(`Error processing ${generation.id}: ${errorMsg}`);
      }
    }

    console.log(`Cleanup complete. Marked ${results.markedFailed} as failed.`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Processed ${stalledGenerations.length} stalled generations`,
        results,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Cleanup error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
