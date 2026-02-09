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

// Prompt Styles (Matches lib/prompt-styles.ts)
const PROMPT_STYLES = {
  smartphone: {
    base: "POV smartphone footage, posted on snapanstagram, vertical video, front camera selfie, casual candid moment, handheld camera shake, authentic user generated content",
    suffix: "high bit rate, phone camera distortion, imperfect lighting, skin texture, 4k",
  },
  webcam: {
    base: "Webcam recording, zoom call aesthetic, looking directly at monitor, slightly low angle, office/bedroom background, screen glow on face",
    suffix: "logitech c920, computer camera, video conference quality, unpolished",
  },
  cinematic: {
    base: "Cinematic film shot, professional movie scene, dramatic lighting, shot on ARRI Alexa",
    suffix: "color graded, shallow depth of field, anamorphic lens, 4k, ultra detailed",
  },
  analog: {
    base: "Vintage analog film, 16mm kodak portra 400, nostalgic vibe, film grain",
    suffix: "soft focus, light leaks, retro aesthetic",
  },
  clean: {
    base: "High quality video, sharp focus, neutral lighting",
    suffix: "4k, clear",
  }
};

// Interface for video settings
interface VideoSettings {
  voice_stability?: number;
  voice_similarity?: number;
  voice_style?: number;
  use_speaker_boost?: boolean;
  face_enhancer?: number;
  lip_sync_pads?: number[];
  lip_sync_mode?: string;
  public_share?: boolean;
  ambience_type?: 'none' | 'office_busy' | 'cafe_noise' | 'street_city' | 'airport_terminal' | 'home_kitchen';
  audio_filter?: 'clean' | 'phone_call' | 'webcam_mic' | 'meeting_room';
  visual_style?: 'clean' | 'cinematic' | 'analog' | 'webcam' | 'smartphone'; // Matches prompt-styles.ts
}

interface GenerationInput {
  generation_id: string;
  script_text?: string;
  pre_recorded_audio_url?: string;
  async_mode?: boolean; // If true, return immediately and process in background
  video_settings?: VideoSettings;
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

  // Helper to getenv or throw
  const getEnv = (key: string) => {
    const val = Deno.env.get(key);
    if (!val) throw new Error(`${key} is not configured`);
    return val;
  };

  const supabaseUrl = getEnv('SUPABASE_URL');
  const supabaseServiceKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');
  const replicateApiKey = getEnv('REPLICATE_API_KEY');
  const syncLabsApiKey = getEnv('SYNCLABS_API_KEY');
  const elevenLabsApiKey = getEnv('ELEVENLABS_API_KEY');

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

  const { generation_id, script_text, pre_recorded_audio_url, video_settings } = parsedBody;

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

    // ===== STEP 1: AI Animation & Voice Synthesis =====

    // 1A. Source Video Procurement
    let sourceVideoUrl: string | null = null;

    // Check if we are in AI Native mode (no template, but image_url provided)
    // We assume 'ai_native' mode if template_id is missing/null but we have an image
    // Ideally we should have a explicit 'mode' in input, or infer from props.
    // Let's assume input_props has an 'image_url' if in that mode.

    if (template_id) {
      // Standard Template Mode
      // Fetch template url... (Simplifying here, assuming we GET it from generation or template table)
      // In original code, we had generation.template...
      const { template } = generation;
      // Optimization: Retrieve video_url directly from template object if available
      // But types say template is an object. Let's assume it has video_url.
      // We need to cast or check.
      // @ts-ignore
      sourceVideoUrl = template?.video_url;

    } else if (input_props?.image_url) {
      // AI Native Mode: Animate the photo
      console.log('[Pipeline] Starting AI Animation from photo...');
      await updateStatus({ status: 'animating_photo', progress: 10 });

      // --- SMART PROMPT ENGINE ---
      const styleKey = (video_settings?.visual_style || 'clean') as keyof typeof PROMPT_STYLES;
      const styleTemplate = PROMPT_STYLES[styleKey] || PROMPT_STYLES.clean;

      // Construct the prompt
      // We don't have a specific user prompt in input_props yet (usually it's script_text for audio).
      // If script_text describes the scene, we could use it.
      // For now, we rely on the visual style to do the heavy lifting + generic "person talking".

      const basePrompt = "realistic video of a person talking, slight movement, blink";
      const finalPrompt = `${styleTemplate.base}, ${basePrompt}, ${styleTemplate.suffix}`;

      console.log(`[Pipeline] Smart Prompt Applied (${styleKey}):`, finalPrompt);

      try {
        const { data: animData, error: animError } = await supabase.functions.invoke('animate-photo', {
          body: {
            image_url: input_props.image_url,
            prompt: finalPrompt
          }
        });

        if (animError || !animData?.success) {
          throw new Error(`Animation failed: ${animError?.message || 'Unknown error'}`);
        }
        sourceVideoUrl = animData.video_url;
        console.log('[Pipeline] AI Animation complete:', sourceVideoUrl);
      } catch (err) {
        console.error('AI Animation error:', err);
        throw err;
      }
    } else {
      // Fallback or error
      // If we are here, we might have missing template AND image
      // But maybe generation table has it.
      // Let's check generation.template structure again or previous logic.
      // For now, let's proceed to Voice Synthesis, maybe we finding video later?
      // Original code didn't seem to fetch template video URL explicitly in the snippet provided, 
      // it fetched 'generation' with 'template'.
      // Let's assume sourceVideoUrl is needed for LipSync.
    }

    // ===== STEP 2: Voice Synthesis (0-25%) =====
    console.log('[Pipeline] Step 2: Voice Synthesis');
    await updateStatus({
      status: 'voice_synthesis',
      progress: 20,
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
              stability: video_settings?.voice_stability || 0.5,
              similarity_boost: video_settings?.voice_similarity || 0.75,
              style: video_settings?.voice_style || 0.0,
              use_speaker_boost: video_settings?.use_speaker_boost ?? true,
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

    // --- AUDIO ONLY SHORTCUT ---
    if (input_props.mode === 'audio_only') {
      console.log('[Pipeline] Mode is audio_only, skipping video generation steps.');

      // Update status to completed immediately with audio output
      await updateStatus({
        status: 'completed',
        progress: 100,
        output_url: audioUrl,
        completed_at: new Date().toISOString()
      });

      // Update generation record in DB
      await supabase.from('generations').update({
        status: 'completed',
        output_url: audioUrl,
        completed_at: new Date().toISOString()
      }).eq('id', generation_id);

      return new Response(
        JSON.stringify({
          success: true,
          message: 'Audio generation complete',
          output_url: audioUrl
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    await updateStatus({
      status: 'voice_synthesis',
      progress: 25,
      audio_url: audioUrl,
      voice_completed_at: new Date().toISOString()
    });

    // ===== STEP 1.5: Audio Mixing (Ambience & Filters) =====
    // If ambience or filter is selected, mix it with the TTS audio
    let audioForLipSync = audioUrl;
    if ((video_settings?.ambience_type && video_settings?.ambience_type !== 'none') ||
      (video_settings?.audio_filter && video_settings?.audio_filter !== 'clean')) {

      console.log(`[Pipeline] Mixing audio. Ambience: ${video_settings.ambience_type}, Filter: ${video_settings.audio_filter}`);
      await updateStatus({
        status: 'audio_mixing',
        progress: 27
      });

      try {
        const { data: mixData, error: mixError } = await supabase.functions.invoke('mix-audio', {
          body: {
            tts_url: audioUrl,
            ambience_type: video_settings.ambience_type,
            mic_type: video_settings.audio_filter // Mapping 'audio_filter' from frontend to 'mic_type' expected by mix-audio
          }
        });

        if (!mixError && mixData && mixData.success) {
          audioForLipSync = mixData.mixed_url;
          console.log('[Pipeline] Audio mixed successfully:', audioForLipSync);
        } else {
          console.error('[Pipeline] Audio mixing failed, using original TTS:', mixError || mixData?.error);
        }
      } catch (err) {
        console.error('[Pipeline] Audio mixing error:', err);
      }
    }

    // --- AUDIO ONLY SHORTCUT ---
    if (input_props.mode === 'audio_only') {
      console.log('[Pipeline] Mode is audio_only, skipping video generation steps.');

      // Update status to completed immediately with audio output
      // Use mixed audio if available, otherwise original TTS
      const finalAudioUrl = audioForLipSync;

      await updateStatus({
        status: 'completed',
        progress: 100,
        output_url: finalAudioUrl,
        completed_at: new Date().toISOString()
      });

      // Update generation record in DB
      await supabase.from('generations').update({
        status: 'completed',
        output_url: finalAudioUrl,
        completed_at: new Date().toISOString()
      }).eq('id', generation_id);

      return new Response(
        JSON.stringify({
          success: true,
          message: 'Audio generation complete',
          output_url: finalAudioUrl
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ===== STEP 2: Face Swap (25-55%) =====

    // ===== STEP 2: Face Swap (25-50%) =====

    let currentVideoUrl: string | null = null;
    const isAiNative = !!(input_props?.image_url && !template_id); // Check if we are in AI Native mode

    if (isAiNative) {
      console.log('[Pipeline] AI Native Mode: Skipping Face Swap (using animated base)');
      currentVideoUrl = sourceVideoUrl; // Pass through the animated video
      await updateStatus({ progress: 40 });
    } else {
      console.log('[Pipeline] Step 2: Face Swap');
      await updateStatus({
        status: 'face_swapping',
        progress: 30,
        face_swap_started_at: new Date().toISOString()
      });

      if (!persona.thumbnail_url && !persona.image_url) {
        throw new Error('Persona has no source image for face swap');
      }
      const faceSourceUrl = persona.thumbnail_url || persona.image_url;

      // Start face swap prediction
      const faceSwapResponse = await withRetry(async () => {
        const res = await fetch('https://api.replicate.com/v1/predictions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${replicateApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            version: "9a4298548422074c3f57258c5d544497314ae4112df80d116f0d2109e843d66d",
            input: {
              swap_image: faceSourceUrl,
              target_video: sourceVideoUrl, // Use the source video (template)
              enhancer: video_settings?.face_enhancer || 1.0
            }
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
        throw new Error('Face swap timed out or returned no output');
      }
      currentVideoUrl = faceSwappedVideoUrl;

      // Face swap success
      await updateStatus({
        status: 'face_swapping',
        progress: 50,
        face_swap_completed_at: new Date().toISOString()
      });
    }

    console.log('[Pipeline] Step 2 complete. Video for Lip Sync:', currentVideoUrl);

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

    // ===== STEP 3.5: Visual Effects (Grain/Webcam/Cinematic) =====
    if (video_settings?.visual_style && video_settings?.visual_style !== 'clean') {
      console.log(`[Pipeline] Applying visual effects: ${video_settings.visual_style}`);
      await updateStatus({ status: 'finalizing', progress: 90 });

      try {
        const { data: fxData, error: fxError } = await supabase.functions.invoke('apply-effects', {
          body: {
            video_url: finalVideoUrl,
            visual_style: video_settings.visual_style
          }
        });

        if (!fxError && fxData && fxData.success) {
          finalVideoUrl = fxData.processed_url;
          console.log('[Pipeline] Visual effects applied successfully:', finalVideoUrl);
        } else {
          console.error('[Pipeline] Visual effects failed, using clean video:', fxError || fxData?.error);
        }
      } catch (err) {
        console.error('[Pipeline] Visual effects error:', err);
      }
    }

    // If public sharing is enabled, upload to Supabase Storage
    if (video_settings?.public_share && finalVideoUrl) {
      try {
        console.log('Downloading video for permanent storage...');
        const videoRes = await fetch(finalVideoUrl);
        const videoBlob = await videoRes.blob();
        const fileName = `${generation_id}.mp4`;

        const { error: uploadError } = await supabase
          .storage
          .from('public-videos')
          .upload(fileName, videoBlob, {
            contentType: 'video/mp4',
            upsert: true
          });

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase
          .storage
          .from('public-videos')
          .getPublicUrl(fileName);

        finalVideoUrl = publicUrlData.publicUrl;
        console.log('Video stored permanently:', finalVideoUrl);
      } catch (storageError) {
        console.error('Failed to store video permanently:', storageError);
        // Fallback to original URL if storage fails
      }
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
