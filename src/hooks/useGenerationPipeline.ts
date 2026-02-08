import { useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  synthesizeVoice,
  startFaceSwap,
  checkReplicateStatus,
  startLipSync,
  checkSyncLabsStatus,
  updateGeneration,
  uploadPersonaAsset,
} from "@/lib/api";
import type { Persona, Template, Generation } from "@/lib/api";

export interface PipelineState {
  step: number; // 0-3 (voice, face, lip, finalize)
  progress: number; // 0-100
  status: 'idle' | 'running' | 'completed' | 'failed';
  error: { step: number; message: string } | null;
  outputUrl: string | null;
}

interface PipelineParams {
  userId: string;
  generation: Generation;
  persona: Persona;
  template: Template;
  scriptText: string;
  preRecordedAudioUrl?: string; // If provided, skip voice synthesis
}

const POLL_INTERVAL = 2000; // 2 seconds (optimized from 3s)

export const useGenerationPipeline = () => {
  const [state, setState] = useState<PipelineState>({
    step: 0,
    progress: 0,
    status: 'idle',
    error: null,
    outputUrl: null,
  });

  const abortRef = useRef(false);

  const updateProgress = useCallback((step: number, progress: number) => {
    setState(prev => ({ ...prev, step, progress }));
  }, []);

  const setError = useCallback((step: number, message: string) => {
    setState(prev => ({ 
      ...prev, 
      status: 'failed',
      error: { step, message } 
    }));
  }, []);

  const pollReplicateStatus = useCallback(async (
    predictionId: string,
    generationId: string,
    onProgress: (progress: number) => void
  ): Promise<string | null> => {
    let attempts = 0;
    const maxAttempts = 180; // 6 minutes max (with faster polling)

    while (attempts < maxAttempts && !abortRef.current) {
      const result = await checkReplicateStatus(predictionId);
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to check face swap status');
      }

      if (result.status === 'succeeded' && result.output) {
        return typeof result.output === 'string' ? result.output : result.output[0];
      }

      if (result.status === 'failed') {
        throw new Error(result.error || 'Face swap processing failed');
      }

      // Update progress based on attempts (25-50% range for face swap)
      const progressInRange = Math.min(25, (attempts / maxAttempts) * 25);
      onProgress(25 + progressInRange);

      attempts++;
      await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
    }

    if (abortRef.current) {
      throw new Error('Generation cancelled');
    }

    throw new Error('Face swap timed out');
  }, []);

  const pollSyncLabsStatus = useCallback(async (
    jobId: string,
    generationId: string,
    onProgress: (progress: number) => void
  ): Promise<string | null> => {
    let attempts = 0;
    const maxAttempts = 180; // 6 minutes max (with faster polling)

    while (attempts < maxAttempts && !abortRef.current) {
      const result = await checkSyncLabsStatus(jobId);
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to check lip sync status');
      }

      if (result.status === 'COMPLETED' && result.output_url) {
        return result.output_url;
      }

      if (result.status === 'FAILED') {
        throw new Error(result.error || 'Lip sync processing failed');
      }

      // Update progress based on attempts (50-75% range for lip sync)
      const progressInRange = Math.min(25, (attempts / maxAttempts) * 25);
      onProgress(50 + progressInRange);

      attempts++;
      await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
    }

    if (abortRef.current) {
      throw new Error('Generation cancelled');
    }

    throw new Error('Lip sync timed out');
  }, []);

  const runPipeline = useCallback(async (params: PipelineParams) => {
    const { userId, generation, persona, template, scriptText, preRecordedAudioUrl } = params;
    abortRef.current = false;

    setState({
      step: 0,
      progress: 0,
      status: 'running',
      error: null,
      outputUrl: null,
    });

    try {
      let audioUrl: string | null = null;

      // ===== Step 1: Voice Synthesis (0-25%) =====
      if (preRecordedAudioUrl) {
        // Skip voice synthesis if pre-recorded audio is provided
        updateProgress(0, 5);
        await updateGeneration(generation.id, { 
          status: 'voice_synthesis', 
          progress: 5,
          voice_started_at: new Date().toISOString()
        });
        
        audioUrl = preRecordedAudioUrl;
        
        updateProgress(0, 25);
        await updateGeneration(generation.id, { 
          status: 'voice_synthesis', 
          progress: 25,
          audio_url: audioUrl,
          voice_completed_at: new Date().toISOString()
        });
      } else {
        // Generate voice from text
        updateProgress(0, 5);
        await updateGeneration(generation.id, { 
          status: 'voice_synthesis', 
          progress: 5,
          voice_started_at: new Date().toISOString()
        });

        const voiceResult = await synthesizeVoice(scriptText, persona.voice_id || undefined);
        
        if (!voiceResult.success) {
          throw new Error(voiceResult.error || 'Voice synthesis failed');
        }

        if (abortRef.current) throw new Error('Generation cancelled');

        // Convert base64 audio to blob and upload to storage
        if (voiceResult.audio_base64) {
          const audioBlob = base64ToBlob(voiceResult.audio_base64, 'audio/mpeg');
          const audioFile = new File([audioBlob], `${generation.id}.mp3`, { type: 'audio/mpeg' });
          
          // Upload to Supabase storage
          const { error: uploadError } = await supabase.storage
            .from('generated-videos')
            .upload(`audio/${generation.id}.mp3`, audioFile, { upsert: true });
          
          if (uploadError) {
            console.warn('Audio upload warning:', uploadError);
          }
          
          const { data: urlData } = supabase.storage
            .from('generated-videos')
            .getPublicUrl(`audio/${generation.id}.mp3`);
          
          audioUrl = urlData.publicUrl;
        }

        updateProgress(0, 25);
        await updateGeneration(generation.id, { 
          status: 'voice_synthesis', 
          progress: 25,
          audio_url: audioUrl,
          voice_completed_at: new Date().toISOString()
        });
      }

      if (abortRef.current) throw new Error('Generation cancelled');

      // ===== Step 2: Face Swap (25-50%) =====
      updateProgress(1, 30);
      await updateGeneration(generation.id, { 
        status: 'face_mapping', 
        progress: 30,
        face_swap_started_at: new Date().toISOString()
      });

      const sourceFaceUrl = persona.thumbnail_url;
      if (!sourceFaceUrl) {
        throw new Error('Persona has no source image for face swap');
      }

      const faceSwapResult = await startFaceSwap(sourceFaceUrl, template.video_url);
      
      if (!faceSwapResult.success) {
        throw new Error(faceSwapResult.error || 'Failed to start face swap');
      }

      await updateGeneration(generation.id, { 
        replicate_prediction_id: faceSwapResult.prediction_id 
      });

      // Poll for face swap completion
      const faceSwappedVideoUrl = await pollReplicateStatus(
        faceSwapResult.prediction_id,
        generation.id,
        (progress) => updateProgress(1, progress)
      );

      updateProgress(1, 50);
      await updateGeneration(generation.id, { 
        status: 'face_mapping', 
        progress: 50,
        face_swap_completed_at: new Date().toISOString()
      });

      if (abortRef.current) throw new Error('Generation cancelled');

      // ===== Step 3: Lip Sync (50-75%) =====
      updateProgress(2, 55);
      await updateGeneration(generation.id, { 
        status: 'lip_sync', 
        progress: 55,
        lip_sync_started_at: new Date().toISOString()
      });

      if (!faceSwappedVideoUrl) {
        throw new Error('No video output from face swap');
      }

      if (!audioUrl) {
        throw new Error('No audio URL available for lip sync');
      }

      const lipSyncResult = await startLipSync(faceSwappedVideoUrl, audioUrl);
      
      if (!lipSyncResult.success) {
        throw new Error(lipSyncResult.error || 'Failed to start lip sync');
      }

      await updateGeneration(generation.id, { 
        synclabs_job_id: lipSyncResult.job_id 
      });

      // Poll for lip sync completion
      const finalVideoUrl = await pollSyncLabsStatus(
        lipSyncResult.job_id,
        generation.id,
        (progress) => updateProgress(2, progress)
      );

      updateProgress(2, 75);
      await updateGeneration(generation.id, { 
        status: 'lip_sync', 
        progress: 75,
        lip_sync_completed_at: new Date().toISOString()
      });

      if (abortRef.current) throw new Error('Generation cancelled');

      // ===== Step 4: Finalizing (75-100%) =====
      updateProgress(3, 80);
      await updateGeneration(generation.id, { 
        status: 'finalizing', 
        progress: 80,
        finalize_started_at: new Date().toISOString()
      });

      // Simulate some final processing
      for (let i = 85; i <= 95; i += 5) {
        if (abortRef.current) throw new Error('Generation cancelled');
        await new Promise(resolve => setTimeout(resolve, 500));
        updateProgress(3, i);
        await updateGeneration(generation.id, { progress: i });
      }

      // Complete!
      updateProgress(3, 100);
      await updateGeneration(generation.id, { 
        status: 'completed', 
        progress: 100,
        output_url: finalVideoUrl,
        finalize_completed_at: new Date().toISOString()
      });

      setState(prev => ({
        ...prev,
        status: 'completed',
        progress: 100,
        outputUrl: finalVideoUrl,
      }));

      return finalVideoUrl;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Generation failed';
      setError(state.step, errorMessage);
      
      await updateGeneration(generation.id, { 
        status: 'failed', 
        error_message: errorMessage 
      });

      throw error;
    }
  }, [updateProgress, setError, pollReplicateStatus, pollSyncLabsStatus, state.step]);

  const cancel = useCallback(() => {
    abortRef.current = true;
  }, []);

  const reset = useCallback(() => {
    abortRef.current = false;
    setState({
      step: 0,
      progress: 0,
      status: 'idle',
      error: null,
      outputUrl: null,
    });
  }, []);

  return {
    state,
    runPipeline,
    cancel,
    reset,
  };
};

// Helper function to convert base64 to Blob
function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}
