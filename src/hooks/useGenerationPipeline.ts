import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  createGeneration,
  uploadAudioFile,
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
  preRecordedAudioUrl?: string;
}

export const useGenerationPipeline = () => {
  const [state, setState] = useState<PipelineState>({
    step: 0,
    progress: 0,
    status: 'idle',
    error: null,
    outputUrl: null,
  });

  const runPipeline = useCallback(async (params: PipelineParams) => {
    const { generation, scriptText, preRecordedAudioUrl } = params;

    setState({
      step: 0,
      progress: 0,
      status: 'running',
      error: null,
      outputUrl: null,
    });

    try {
      // Call server-side pipeline Edge Function
      // This runs autonomously - even if browser closes, it will complete
      const { data, error } = await supabase.functions.invoke('generate-video', {
        body: {
          generation_id: generation.id,
          script_text: scriptText || null,
          pre_recorded_audio_url: preRecordedAudioUrl || null,
          video_settings: generation.video_settings,
        },
      });

      if (error) {
        throw new Error(error.message || 'Failed to start generation pipeline');
      }

      if (!data.success) {
        throw new Error(data.error || 'Pipeline failed');
      }

      // Pipeline completed successfully
      setState(prev => ({
        ...prev,
        status: 'completed',
        progress: 100,
        outputUrl: data.output_url,
      }));

      return data.output_url;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Generation failed';
      setState(prev => ({
        ...prev,
        status: 'failed',
        error: { step: prev.step, message: errorMessage }
      }));

      throw error;
    }
  }, []);

  const cancel = useCallback(() => {
    // Note: Server-side pipeline cannot be cancelled once started
    // This just resets the local state
    setState(prev => ({
      ...prev,
      status: 'failed',
      error: { step: prev.step, message: 'Cancelled by user' }
    }));
  }, []);

  const reset = useCallback(() => {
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
