import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Configuration
const POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 120; // 6 minutes max per stage
const RETRY_ATTEMPTS = 2;

interface GenerationInput {
  generation_id: string;
  script_text?: string;
  pre_recorded_audio_url?: string;
  async_mode?: boolean; // If true, return immediately and process in background
}

// Helper: Delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper: Retry with exponential backoff
async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts: number = RETRY_ATTEMPTS,
  baseDelayMs: number = 2000
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.warn(`Attempt ${attempt}/${maxAttempts} failed:`, lastError.message);
      
      if (attempt < maxAttempts) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        console.log(`Retrying in ${delayMs}ms...`);
        await delay(delayMs);
      }
    }
  }
  
  throw lastError;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const replicateApiKey = Deno.env.get('REPLICATE_API_KEY')!;
  const syncLabsApiKey = Deno.env.get('SYNCLABS_API_KEY')!;
  const elevenLabsApiKey = Deno.env.get('ELEVENLABS_API_KEY')!;
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // Parse body once and store generation_id for error handling
  let parsedBody: GenerationInput;
  try {
    parsedBody = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ success: false, error: 'Invalid JSON body' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const { generation_id, script_text, pre_recorded_audio_url } = parsedBody;

  try {
    if (!generation_id) {
      throw new Error('generation_id is required');
    }

    console.log(`[Pipeline] Starting generation ${generation_id}`);

    // Fetch generation with persona and template
    const { data: generation, error: fetchError } = await supabase
      .from('generations')
      .select(`
        *,
        persona:personas(*),
        template:templates(*)
      `)
      .eq('id', generation_id)
      .single();

    if (fetchError || !generation) {
      throw new Error(`Generation not found: ${fetchError?.message}`);
    }

    const { persona, template } = generation;
    if (!persona || !template) {
      throw new Error('Persona or template not found');
    }

    // Helper: Update generation status
    const updateStatus = async (updates: Record<string, unknown>) => {
      const { error } = await supabase
        .from('generations')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', generation_id);
      
      if (error) console.error('Failed to update status:', error);
    };

    let audioUrl: string | null = null;

    // ===== STEP 1: Voice Synthesis (0-25%) =====
    console.log('[Pipeline] Step 1: Voice Synthesis');
    await updateStatus({ 
      status: 'voice_synthesis', 
      progress: 5,
      voice_started_at: new Date().toISOString()
    });

    if (pre_recorded_audio_url) {
      // Use pre-recorded audio
      audioUrl = pre_recorded_audio_url;
      console.log('[Pipeline] Using pre-recorded audio:', audioUrl);
    } else if (script_text || generation.script_text) {
      // Generate voice from text
      const textToSpeak = script_text || generation.script_text;
      const voiceId = persona.voice_id || '21m00Tcm4TlvDq8ikWAM'; // Default voice
      
      const voiceResponse = await withRetry(async () => {
        const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
          method: 'POST',
          headers: {
            'Accept': 'audio/mpeg',
            'Content-Type': 'application/json',
            'xi-api-key': elevenLabsApiKey,
          },
          body: JSON.stringify({
            text: textToSpeak,
            model_id: 'eleven_multilingual_v2',
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
            },
          }),
        });
        
        if (!res.ok) {
          const errorText = await res.text();
          throw new Error(`ElevenLabs error: ${res.status} - ${errorText}`);
        }
        
        return res;
      });

      // Upload audio to storage
      const audioBuffer = await voiceResponse.arrayBuffer();
      const audioPath = `audio/${generation_id}.mp3`;
      
      const { error: uploadError } = await supabase.storage
        .from('generated-videos')
        .upload(audioPath, audioBuffer, { 
          contentType: 'audio/mpeg',
          upsert: true 
        });

      if (uploadError) {
        console.warn('Audio upload warning:', uploadError);
      }

      const { data: urlData } = supabase.storage
        .from('generated-videos')
        .getPublicUrl(audioPath);
      
      audioUrl = urlData.publicUrl;
      console.log('[Pipeline] Voice synthesized:', audioUrl);
    } else {
      throw new Error('No script text or pre-recorded audio provided');
    }

    await updateStatus({ 
      status: 'voice_synthesis', 
      progress: 25,
      audio_url: audioUrl,
      voice_completed_at: new Date().toISOString()
    });

    // ===== STEP 2: Face Swap (25-50%) =====
    console.log('[Pipeline] Step 2: Face Swap');
    await updateStatus({ 
      status: 'face_mapping', 
      progress: 30,
      face_swap_started_at: new Date().toISOString()
    });

    if (!persona.thumbnail_url) {
      throw new Error('Persona has no source image for face swap');
    }

    // Start face swap prediction
    const faceSwapResponse = await withRetry(async () => {
      const res = await fetch('https://api.replicate.com/v1/predictions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${replicateApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          version: "50a0a0018673852629578e627576326036b407e0dbd8cf8a0b5028296726dc5c",
          input: {
            source_image: persona.thumbnail_url,
            target_video: template.video_url,
            face_enhancer: 0.2,
          },
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Replicate error: ${res.status} - ${errorText}`);
      }

      return res.json();
    });

    const predictionId = faceSwapResponse.id;
    console.log('[Pipeline] Face swap started:', predictionId);
    
    await updateStatus({ replicate_prediction_id: predictionId });

    // Poll for face swap completion
    let faceSwappedVideoUrl: string | null = null;
    let attempts = 0;

    while (attempts < MAX_POLL_ATTEMPTS) {
      const statusRes = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
        headers: { 'Authorization': `Bearer ${replicateApiKey}` },
      });

      if (!statusRes.ok) {
        throw new Error(`Failed to check face swap status: ${statusRes.status}`);
      }

      const status = await statusRes.json();

      if (status.status === 'succeeded' && status.output) {
        faceSwappedVideoUrl = typeof status.output === 'string' ? status.output : status.output[0];
        break;
      }

      if (status.status === 'failed') {
        throw new Error(`Face swap failed: ${status.error || 'Unknown error'}`);
      }

      // Update progress
      const progressInRange = Math.min(20, (attempts / MAX_POLL_ATTEMPTS) * 20);
      await updateStatus({ progress: Math.round(30 + progressInRange) });

      attempts++;
      await delay(POLL_INTERVAL_MS);
    }

    if (!faceSwappedVideoUrl) {
      throw new Error('Face swap timed out');
    }

    console.log('[Pipeline] Face swap completed:', faceSwappedVideoUrl);
    await updateStatus({ 
      status: 'face_mapping', 
      progress: 50,
      face_swap_completed_at: new Date().toISOString()
    });

    // ===== STEP 3: Lip Sync (50-75%) =====
    console.log('[Pipeline] Step 3: Lip Sync');
    await updateStatus({ 
      status: 'lip_sync', 
      progress: 55,
      lip_sync_started_at: new Date().toISOString()
    });

    // Start lip sync job
    const lipSyncResponse = await withRetry(async () => {
      const res = await fetch('https://api.sync.so/v2/generate', {
        method: 'POST',
        headers: {
          'x-api-key': syncLabsApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'lipsync-2',
          input: [
            { type: 'video', url: faceSwappedVideoUrl },
            { type: 'audio', url: audioUrl },
          ],
          options: {
            output_format: 'mp4',
            active_speaker: true,
            sync_mode: 'cut_off',
            fps: 25,
          },
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Sync Labs error: ${res.status} - ${errorText}`);
      }

      return res.json();
    });

    const jobId = lipSyncResponse.id;
    console.log('[Pipeline] Lip sync started:', jobId);
    
    await updateStatus({ synclabs_job_id: jobId });

    // Poll for lip sync completion
    let finalVideoUrl: string | null = null;
    attempts = 0;

    while (attempts < MAX_POLL_ATTEMPTS) {
      const statusRes = await fetch(`https://api.sync.so/v2/generate/${jobId}`, {
        headers: { 'x-api-key': syncLabsApiKey },
      });

      if (!statusRes.ok) {
        throw new Error(`Failed to check lip sync status: ${statusRes.status}`);
      }

      const status = await statusRes.json();

      if (status.status === 'COMPLETED' && status.output_url) {
        finalVideoUrl = status.output_url;
        break;
      }

      if (status.status === 'FAILED') {
        throw new Error(`Lip sync failed: ${status.error || 'Unknown error'}`);
      }

      // Update progress
      const progressInRange = Math.min(20, (attempts / MAX_POLL_ATTEMPTS) * 20);
      await updateStatus({ progress: Math.round(55 + progressInRange) });

      attempts++;
      await delay(POLL_INTERVAL_MS);
    }

    if (!finalVideoUrl) {
      throw new Error('Lip sync timed out');
    }

    console.log('[Pipeline] Lip sync completed:', finalVideoUrl);
    await updateStatus({ 
      status: 'lip_sync', 
      progress: 75,
      lip_sync_completed_at: new Date().toISOString()
    });

    // ===== STEP 4: Finalize (75-100%) =====
    console.log('[Pipeline] Step 4: Finalizing');
    await updateStatus({ 
      status: 'finalizing', 
      progress: 80,
      finalize_started_at: new Date().toISOString()
    });

    // Simulate final processing
    for (let p = 85; p <= 95; p += 5) {
      await delay(500);
      await updateStatus({ progress: p });
    }

    // Mark as completed
    await updateStatus({ 
      status: 'completed', 
      progress: 100,
      output_url: finalVideoUrl,
      finalize_completed_at: new Date().toISOString()
    });

    console.log(`[Pipeline] Generation ${generation_id} completed successfully!`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        generation_id,
        output_url: finalVideoUrl,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Pipeline failed';
    console.error('[Pipeline] Error:', errorMessage);

    // Update generation as failed using the already parsed generation_id
    if (generation_id) {
      try {
        await supabase
          .from('generations')
          .update({ 
            status: 'failed', 
            error_message: errorMessage,
            updated_at: new Date().toISOString()
          })
          .eq('id', generation_id);
      } catch (updateError) {
        console.error('Failed to update error status:', updateError);
      }
    }

    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
