import { supabase } from "@/integrations/supabase/client";
import { withRetry, isRetryableError } from "./retry";

// Retry configuration for external APIs
const API_RETRY_OPTIONS = {
  maxAttempts: 3,
  baseDelayMs: 2000,
  maxDelayMs: 15000,
  onRetry: (attempt: number, error: unknown, nextDelayMs: number) => {
    console.warn(`API call failed (attempt ${attempt}), retrying in ${nextDelayMs}ms...`, error);
  },
};

export interface Persona {
  id: string;
  user_id: string;
  name: string;
  gender: string;
  body_type: string;
  skin_tone: string;
  source_type: string;
  thumbnail_url: string | null;
  voice_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Template {
  id: string;
  name: string;
  category: string;
  duration: number;
  thumbnail_url: string;
  video_url: string;
  gender: string;
  body_type: string;
  featured: boolean;
  created_at: string;
}

// Video Generation Settings
export interface VideoSettings {
  aspect_ratio: '16:9' | '9:16';
  resolution: '720p' | '1080p';
  voice_stability?: number;
  voice_similarity?: number;
  voice_style?: number;
  use_speaker_boost?: boolean;
  face_enhancer?: number; // 0.0 to 1.0 (replicate face swap)
  lip_sync_pads?: number[]; // [top, bottom, left, right] padding
  lip_sync_mode?: 'cut_off' | 'pad' | 'resize';
  visual_style?: 'clean' | 'cinematic' | 'analog' | 'webcam' | 'smartphone'; // Matches prompt-styles.ts // Visual filter
  public_share?: boolean; // If true, upload to storage and create public link
  // New realist audio settings
  ambience_type?: 'none' | 'office_busy' | 'cafe_noise' | 'street_city' | 'airport_terminal' | 'home_kitchen';
  audio_filter?: 'clean' | 'phone_call' | 'webcam_mic' | 'meeting_room';
}

export interface Generation {
  id: string;
  user_id: string;
  persona_id: string;
  template_id: string;
  script_text: string | null;
  audio_url: string | null;
  status: string;
  progress: number;
  error_message: string | null;
  output_url: string | null;
  replicate_prediction_id: string | null;
  synclabs_job_id: string | null;
  created_at: string;
  updated_at: string;
  // Performance timing fields
  voice_started_at: string | null;
  voice_completed_at: string | null;
  face_swap_started_at: string | null;
  face_swap_completed_at: string | null;
  lip_sync_started_at: string | null;
  lip_sync_completed_at: string | null;
  finalize_started_at: string | null;
  finalize_completed_at: string | null;
  // Joined data
  persona?: Persona;
  template?: Template;
  // Transient settings (not stored in DB but passed to pipeline)
  video_settings?: VideoSettings;
}

// Personas
export const fetchPersonas = async (): Promise<Persona[]> => {
  const { data, error } = await supabase
    .from('personas')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

export const createPersona = async (persona: Omit<Persona, 'id' | 'created_at' | 'updated_at'>): Promise<Persona> => {
  const { data, error } = await supabase
    .from('personas')
    .insert(persona)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deletePersona = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('personas')
    .delete()
    .eq('id', id);

  if (error) throw error;
};

// Templates
export const fetchTemplates = async (): Promise<Template[]> => {
  const { data, error } = await supabase
    .from('templates')
    .select('*')
    .order('featured', { ascending: false });

  if (error) throw error;
  return data || [];
};

export const deleteTemplate = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('templates')
    .delete()
    .eq('id', id);

  if (error) throw error;
};

export const updateTemplateFeatured = async (id: string, featured: boolean): Promise<void> => {
  const { error } = await supabase
    .from('templates')
    .update({ featured })
    .eq('id', id);

  if (error) throw error;
};

// Generations
export const fetchGenerations = async (): Promise<Generation[]> => {
  const { data, error } = await supabase
    .from('generations')
    .select(`
      *,
      persona:personas(*),
      template:templates(*)
    `)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

export const deleteGeneration = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('generations')
    .delete()
    .eq('id', id);

  if (error) throw error;
};

export const createGeneration = async (
  generation: Pick<Generation, 'persona_id' | 'template_id' | 'script_text' | 'user_id' | 'video_settings'>
): Promise<Generation> => {
  const { data, error } = await supabase
    .from('generations')
    .insert(generation)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const updateGeneration = async (
  id: string,
  updates: Partial<Pick<Generation, 'status' | 'progress' | 'error_message' | 'output_url' | 'audio_url' | 'replicate_prediction_id' | 'synclabs_job_id' | 'voice_started_at' | 'voice_completed_at' | 'face_swap_started_at' | 'face_swap_completed_at' | 'lip_sync_started_at' | 'lip_sync_completed_at' | 'finalize_started_at' | 'finalize_completed_at'>>
): Promise<Generation> => {
  const { data, error } = await supabase
    .from('generations')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// AI Pipeline Functions
export const synthesizeVoice = async (text: string, voiceId?: string) => {
  return withRetry(async () => {
    const { data, error } = await supabase.functions.invoke('voice-synthesis', {
      body: { text, voice_id: voiceId },
    });

    if (error) throw error;
    return data;
  }, API_RETRY_OPTIONS);
};

export const startFaceSwap = async (sourceFaceUrl: string, targetVideoUrl: string) => {
  return withRetry(async () => {
    const { data, error } = await supabase.functions.invoke('face-swap', {
      body: { source_face_url: sourceFaceUrl, target_video_url: targetVideoUrl },
    });

    if (error) throw error;
    return data;
  }, API_RETRY_OPTIONS);
};

export const checkReplicateStatus = async (predictionId: string) => {
  return withRetry(async () => {
    const { data, error } = await supabase.functions.invoke('replicate-status', {
      body: { prediction_id: predictionId },
    });

    if (error) throw error;
    return data;
  }, {
    ...API_RETRY_OPTIONS,
    maxAttempts: 2, // Less retries for status checks since they're polled frequently
  });
};

export const startLipSync = async (videoUrl: string, audioUrl: string) => {
  return withRetry(async () => {
    const { data, error } = await supabase.functions.invoke('lip-sync', {
      body: { video_url: videoUrl, audio_url: audioUrl },
    });

    if (error) throw error;
    return data;
  }, API_RETRY_OPTIONS);
};

export const checkSyncLabsStatus = async (jobId: string) => {
  return withRetry(async () => {
    const { data, error } = await supabase.functions.invoke('synclabs-status', {
      body: { job_id: jobId },
    });

    if (error) throw error;
    return data;
  }, {
    ...API_RETRY_OPTIONS,
    maxAttempts: 2, // Less retries for status checks
  });
};

// File Upload
export const uploadPersonaAsset = async (userId: string, file: File, filename: string): Promise<string> => {
  const path = `${userId}/${filename}`;

  const { error } = await supabase.storage
    .from('persona-assets')
    .upload(path, file, { upsert: true });

  if (error) throw error;

  const { data } = supabase.storage
    .from('persona-assets')
    .getPublicUrl(path);

  return data.publicUrl;
};

// Audio Denoising
export const denoiseAudio = async (audioFile: File): Promise<Blob> => {
  const formData = new FormData();
  formData.append('audio', audioFile);

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/audio-denoise`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: formData,
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Audio denoising failed');
  }

  return response.blob();
};

// Voice Cloning
export const cloneVoice = async (audioFile: File, voiceName: string): Promise<{ voice_id: string }> => {
  const formData = new FormData();
  formData.append('audio', audioFile);
  formData.append('name', voiceName);
  formData.append('description', `Voice clone for ${voiceName} - CineGen`);

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/voice-clone`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: formData,
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Voice cloning failed');
  }

  const data = await response.json();

  if (!data.success) {
    throw new Error(data.error || 'Voice cloning failed');
  }

  return { voice_id: data.voice_id };
};

// Upload audio to storage
export const uploadAudioFile = async (userId: string, audioBlob: Blob, filename: string): Promise<string> => {
  const path = `audio/${userId}/${filename}`;

  const { error } = await supabase.storage
    .from('generated-videos')
    .upload(path, audioBlob, {
      upsert: true,
      contentType: 'audio/webm',
    });

  if (error) throw error;

  const { data } = supabase.storage
    .from('generated-videos')
    .getPublicUrl(path);

  return data.publicUrl;
};

// YouTube Download
export const downloadYouTube = async (url: string): Promise<{
  success: boolean;
  videoId?: string;
  downloadUrl?: string;
  title?: string;
  thumbnailUrl?: string;
  error?: string;
  fallback?: boolean;
  manualDownloadUrl?: string;
}> => {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/youtube-download`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url }),
    }
  );

  return response.json();
};

// Create Template
export const createTemplate = async (
  videoFile: File,
  name: string,
  category: string,
  gender: string,
  bodyType: string,
  duration: number,
  trimStart: number,
  trimEnd: number,
  thumbnailBlob?: Blob | null
): Promise<{ success: boolean; template?: Template; error?: string }> => {
  const formData = new FormData();
  formData.append('video', videoFile);
  formData.append('name', name);
  formData.append('category', category);
  formData.append('gender', gender);
  formData.append('body_type', bodyType);
  formData.append('duration', duration.toString());
  formData.append('trim_start', trimStart.toString());
  formData.append('trim_end', trimEnd.toString());

  // Add thumbnail if captured from video
  if (thumbnailBlob) {
    formData.append('thumbnail', thumbnailBlob, 'thumbnail.jpg');
  }

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-template`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: formData,
    }
  );

  return response.json();
};

// Script Improvement
export const improveScript = async (text: string, type: 'meeting' | 'voiceover' = 'meeting'): Promise<string> => {
  const { data, error } = await supabase.functions.invoke('improve-script', {
    body: { text, type },
  });

  if (error) throw error;
  if (!data?.success) throw new Error(data?.error || 'Unknown error');

  return data.improved_text;
};

// Template Generator (AI)
export const generateSourceVideo = async (prompt: string): Promise<{ video_url: string; thumbnail_url: string }> => {
  return withRetry(async () => {
    // Increase timeout for video generation (can take 1-2 mins)
    const { data, error } = await supabase.functions.invoke('generate-source-video', {
      body: { prompt },
    });

    if (error) throw error;
    if (!data.success) throw new Error(data.error);

    return { video_url: data.video_url, thumbnail_url: data.thumbnail_url };
  }, { maxAttempts: 1, baseDelayMs: 5000 }); // 1 retry, 5s delay
};

// Voice Cloning
export const cloneVoice = async (audioFile: File, name: string): Promise<{ success: boolean; voice_id: string; message?: string; error?: string }> => {
  const formData = new FormData();
  formData.append('files', audioFile);
  formData.append('name', name);

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/clone-voice`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: formData,
    }
  );

  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || 'Voice cloning failed');
  }
  return data;
};

// Audio Denoising (Placeholder - could be another Edge Function or client-side lib)
export const denoiseAudio = async (audioFile: File): Promise<Blob> => {
  // For now, just return the original file as blob, assuming backend handles quality or we implement real denoising later.
  // Or we could use a simple filter here if we had a library.
  // Let's just pass it through for now to unblock the UI.
  console.log('Denoising requested for:', audioFile.name);
  return new Blob([audioFile], { type: audioFile.type });
};
