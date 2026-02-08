import { Clock } from "lucide-react";
import { motion } from "framer-motion";

interface TimeEstimateProps {
  currentStep: number;
  progress: number;
  startTime: number;
}

// Optimized times for each step in seconds (with improved pipeline)
const STEP_DURATIONS = {
  1: 8,    // Voice synthesis: ~8s (ElevenLabs is fast)
  2: 120,  // Face swap: ~2 min (faster with new model + GPU optimization)
  3: 90,   // Lip sync: ~1.5 min (lipsync-2 model is faster)
  4: 15,   // Finalize: ~15s
};

const TOTAL_ESTIMATED_TIME = Object.values(STEP_DURATIONS).reduce((a, b) => a + b, 0); // ~233s = ~4min

export const TimeEstimate = ({ currentStep, progress, startTime }: TimeEstimateProps) => {
  const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
  
  // Calculate remaining time based on current progress and elapsed time
  const calculateRemainingTime = () => {
    if (progress <= 0) return TOTAL_ESTIMATED_TIME;
    
    // Calculate time per percent based on elapsed time
    const timePerPercent = elapsedSeconds / progress;
    const remainingPercent = 100 - progress;
    
    // Estimate remaining time with some buffer
    const estimatedRemaining = Math.ceil(timePerPercent * remainingPercent);
    
    // Cap at maximum reasonable time (10 minutes)
    return Math.min(estimatedRemaining, 600);
  };

  const remainingSeconds = calculateRemainingTime();

  const formatTime = (seconds: number) => {
    if (seconds < 60) {
      return `${seconds}s`;
    }
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  };

  const getStepName = (step: number) => {
    switch (step) {
      case 1: return "Voice Synthesis";
      case 2: return "Face Mapping";
      case 3: return "Lip Sync";
      case 4: return "Finalizing";
      default: return "Processing";
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-2 p-4 rounded-xl bg-muted/50 border border-border"
    >
      <div className="flex items-center gap-2 text-muted-foreground">
        <Clock className="w-4 h-4" />
        <span className="text-sm">Estimated time remaining</span>
      </div>
      
      <div className="text-2xl font-bold text-foreground">
        ~{formatTime(remainingSeconds)}
      </div>
      
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>Current: {getStepName(currentStep)}</span>
        <span>•</span>
        <span>Elapsed: {formatTime(elapsedSeconds)}</span>
      </div>

      <div className="w-full bg-secondary rounded-full h-1.5 mt-2">
        <motion.div
          className="bg-primary h-1.5 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>
      <span className="text-xs text-muted-foreground">{progress}% complete</span>
    </motion.div>
  );
};
