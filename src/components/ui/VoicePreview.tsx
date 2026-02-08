import { useState, useRef } from "react";
import { Volume2, Loader2, Square, Play } from "lucide-react";
import { Button } from "./button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface VoicePreviewProps {
  text: string;
  voiceId?: string | null;
  disabled?: boolean;
}

export const VoicePreview = ({ text, voiceId, disabled }: VoicePreviewProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Get a short preview of the text (first ~30 words or 200 chars)
  const getPreviewText = (fullText: string) => {
    const words = fullText.trim().split(/\s+/);
    const previewWords = words.slice(0, 30);
    let preview = previewWords.join(" ");
    
    if (preview.length > 200) {
      preview = preview.slice(0, 200);
    }
    
    if (words.length > 30 || fullText.length > 200) {
      preview += "...";
    }
    
    return preview;
  };

  const handlePreview = async () => {
    if (!text.trim()) {
      toast.error("Enter some text to preview");
      return;
    }

    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlaying(false);
    }

    setIsLoading(true);

    try {
      const previewText = getPreviewText(text);
      
      const { data, error } = await supabase.functions.invoke('voice-synthesis', {
        body: { 
          text: previewText, 
          voice_id: voiceId || undefined 
        },
      });

      if (error) throw error;

      if (!data.success || !data.audio_base64) {
        throw new Error(data.error || "No audio returned");
      }

      // Create audio from base64
      const audioUrl = `data:audio/mpeg;base64,${data.audio_base64}`;
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onended = () => {
        setIsPlaying(false);
        audioRef.current = null;
      };

      audio.onerror = () => {
        setIsPlaying(false);
        toast.error("Failed to play audio");
        audioRef.current = null;
      };

      await audio.play();
      setIsPlaying(true);

    } catch (error) {
      console.error("Voice preview error:", error);
      toast.error(error instanceof Error ? error.message : "Preview failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlaying(false);
    }
  };

  const isDisabled = disabled || !text.trim() || isLoading;

  return (
    <div className="flex items-center gap-2">
      {isPlaying ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleStop}
          className="flex items-center gap-2"
        >
          <Square className="w-3 h-3 fill-current" />
          Stop
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePreview}
          disabled={isDisabled}
          className="flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Volume2 className="w-3 h-3" />
              Preview Voice
            </>
          )}
        </Button>
      )}
      
      {!voiceId && (
        <span className="text-xs text-muted-foreground">
          (Using default voice)
        </span>
      )}
    </div>
  );
};
