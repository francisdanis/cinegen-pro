import { motion } from "framer-motion";
import { Mic, Square, Pause, Play, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { cn } from "@/lib/utils";

interface AudioRecorderProps {
  maxDuration: number;
  onRecordingComplete: (blob: Blob, duration: number) => void;
  className?: string;
}

export const AudioRecorder = ({
  maxDuration,
  onRecordingComplete,
  className,
}: AudioRecorderProps) => {
  const {
    isRecording,
    isPaused,
    duration,
    audioBlob,
    audioUrl,
    error,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    clearRecording,
  } = useAudioRecorder();

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleConfirm = () => {
    if (audioBlob) {
      onRecordingComplete(audioBlob, duration);
    }
  };

  // Auto-stop at max duration
  if (isRecording && duration >= maxDuration) {
    stopRecording();
  }

  const isOverLimit = duration > maxDuration;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Recording Controls */}
      <div className="flex flex-col items-center gap-4 p-6 border-2 border-dashed border-border rounded-xl bg-muted/30">
        {/* Waveform Animation / Status */}
        <div className="relative w-full h-16 flex items-center justify-center">
          {isRecording && !isPaused ? (
            <div className="flex items-center gap-1">
              {[...Array(5)].map((_, i) => (
                <motion.div
                  key={i}
                  className="w-1 bg-destructive rounded-full"
                  animate={{
                    height: [12, 32, 12],
                  }}
                  transition={{
                    duration: 0.5,
                    repeat: Infinity,
                    delay: i * 0.1,
                  }}
                />
              ))}
            </div>
          ) : audioUrl ? (
            <audio src={audioUrl} controls className="w-full max-w-xs" />
          ) : (
            <p className="text-muted-foreground text-sm">
              Click the microphone to start recording
            </p>
          )}
        </div>

        {/* Duration Display */}
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "font-mono text-2xl font-bold",
              isOverLimit ? "text-destructive" : "text-foreground"
            )}
          >
            {formatTime(duration)}
          </span>
          <span className="text-muted-foreground">/</span>
          <span className="font-mono text-lg text-muted-foreground">
            {formatTime(maxDuration)}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full max-w-xs h-2 bg-muted rounded-full overflow-hidden">
          <motion.div
            className={cn(
              "h-full rounded-full",
              isOverLimit
                ? "bg-destructive"
                : "bg-gradient-to-r from-cyan-500 to-blue-600"
            )}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min((duration / maxDuration) * 100, 100)}%` }}
          />
        </div>

        {/* Control Buttons */}
        <div className="flex items-center gap-3">
          {!isRecording && !audioUrl && (
            <Button
              size="lg"
              className="w-16 h-16 rounded-full bg-destructive hover:bg-destructive/90"
              onClick={startRecording}
            >
              <Mic className="w-6 h-6" />
            </Button>
          )}

          {isRecording && (
            <>
              <Button
                variant="outline"
                size="icon"
                className="w-12 h-12 rounded-full"
                onClick={isPaused ? resumeRecording : pauseRecording}
              >
                {isPaused ? (
                  <Play className="w-5 h-5" />
                ) : (
                  <Pause className="w-5 h-5" />
                )}
              </Button>
              <Button
                size="lg"
                className="w-16 h-16 rounded-full bg-destructive hover:bg-destructive/90"
                onClick={stopRecording}
              >
                <Square className="w-5 h-5" />
              </Button>
            </>
          )}

          {audioUrl && (
            <>
              <Button
                variant="outline"
                size="icon"
                className="w-12 h-12 rounded-full"
                onClick={clearRecording}
              >
                <Trash2 className="w-5 h-5" />
              </Button>
              <Button
                size="lg"
                className="w-16 h-16 rounded-full btn-primary-glow"
                onClick={handleConfirm}
                disabled={isOverLimit}
              >
                <Check className="w-6 h-6" />
              </Button>
            </>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <p className="text-destructive text-sm">{error}</p>
        )}

        {/* Warning */}
        {isOverLimit && (
          <p className="text-destructive text-sm">
            Recording exceeds the {maxDuration}s template limit
          </p>
        )}
      </div>
    </div>
  );
};
