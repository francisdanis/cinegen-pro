import { motion, AnimatePresence } from "framer-motion";
import { Check, Loader2, Clock, Zap, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMemo } from "react";

export interface ProgressStep {
  id: number;
  label: string;
  icon: string;
  description: string;
  estimatedSeconds: number;
}

interface DetailedProgressProps {
  steps: ProgressStep[];
  currentStep: number;
  progress: number;
  startTime: number;
  error?: { step: number; message: string } | null;
}

// Pre-defined step configurations with realistic timing
const DEFAULT_STEP_TIMING: Record<number, number> = {
  0: 8,    // Voice synthesis: ~8s
  1: 120,  // Face swap: ~2 min
  2: 90,   // Lip sync: ~1.5 min
  3: 15,   // Finalize: ~15s
};

export const DetailedProgress = ({
  steps,
  currentStep,
  progress,
  startTime,
  error,
}: DetailedProgressProps) => {
  const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);

  // Calculate step-specific progress and timing
  const stepData = useMemo(() => {
    return steps.map((step, index) => {
      const stepStartPercent = index * 25;
      const estimatedSeconds = step.estimatedSeconds || DEFAULT_STEP_TIMING[index] || 30;

      let stepProgress = 0;
      let status: 'pending' | 'active' | 'completed' | 'error' = 'pending';
      let remainingSeconds = estimatedSeconds;

      if (error?.step === index) {
        status = 'error';
        stepProgress = ((progress - stepStartPercent) / 25) * 100;
      } else if (index < currentStep) {
        status = 'completed';
        stepProgress = 100;
        remainingSeconds = 0;
      } else if (index === currentStep) {
        status = 'active';
        stepProgress = Math.max(0, Math.min(100, ((progress - stepStartPercent) / 25) * 100));
        
        // Calculate remaining time for this step based on progress
        if (stepProgress > 0) {
          const percentRemaining = 100 - stepProgress;
          remainingSeconds = Math.ceil((estimatedSeconds * percentRemaining) / 100);
        }
      }

      return {
        ...step,
        stepProgress,
        status,
        remainingSeconds,
        estimatedSeconds,
      };
    });
  }, [steps, currentStep, progress, error]);

  // Calculate total remaining time
  const totalRemainingSeconds = useMemo(() => {
    return stepData.reduce((total, step) => {
      if (step.status === 'completed') return total;
      if (step.status === 'active') return total + step.remainingSeconds;
      if (step.status === 'pending') return total + step.estimatedSeconds;
      return total;
    }, 0);
  }, [stepData]);

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  };

  const totalEstimatedSeconds = steps.reduce((sum, step, i) => 
    sum + (step.estimatedSeconds || DEFAULT_STEP_TIMING[i] || 30), 0
  );

  return (
    <div className="w-full space-y-6">
      {/* Header with total progress */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className="w-10 h-10 rounded-full border-2 border-primary/30 border-t-primary"
            />
            <Zap className="w-4 h-4 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">Generating your video</p>
            <p className="text-xs text-muted-foreground">
              {stepData[currentStep]?.label || 'Processing...'}
            </p>
          </div>
        </div>
        
        <div className="text-right">
          <div className="flex items-center gap-1.5 text-primary">
            <Clock className="w-4 h-4" />
            <span className="text-lg font-bold">~{formatTime(totalRemainingSeconds)}</span>
          </div>
          <p className="text-xs text-muted-foreground">remaining</p>
        </div>
      </div>

      {/* Main progress bar */}
      <div className="relative">
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className={cn(
              "h-full rounded-full relative overflow-hidden",
              error ? "bg-destructive" : "bg-gradient-to-r from-primary via-primary/80 to-accent"
            )}
          >
            {!error && (
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                animate={{ x: ['-100%', '100%'] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              />
            )}
          </motion.div>
        </div>
        
        {/* Progress percentage label */}
        <motion.div 
          className="absolute -top-6 text-xs font-mono text-primary"
          animate={{ left: `${Math.min(progress, 95)}%` }}
          transition={{ duration: 0.5 }}
        >
          {progress}%
        </motion.div>
      </div>

      {/* Detailed steps */}
      <div className="space-y-3">
        {stepData.map((step, index) => (
          <motion.div
            key={step.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            className={cn(
              "relative p-4 rounded-xl border transition-all duration-300",
              step.status === 'completed' && "bg-primary/5 border-primary/20",
              step.status === 'active' && !error && "bg-gradient-to-r from-primary/10 to-transparent border-primary/40 shadow-lg shadow-primary/10",
              step.status === 'error' && "bg-destructive/10 border-destructive/40",
              step.status === 'pending' && "bg-card/50 border-border/50 opacity-60"
            )}
          >
            <div className="flex items-center gap-4">
              {/* Step icon and status */}
              <div className="relative flex-shrink-0">
                <div className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center text-2xl",
                  step.status === 'completed' && "bg-primary/20",
                  step.status === 'active' && "bg-primary/10",
                  step.status === 'error' && "bg-destructive/20",
                  step.status === 'pending' && "bg-muted"
                )}>
                  {step.icon}
                </div>
                
                {/* Status indicator */}
                <AnimatePresence mode="wait">
                  {step.status === 'completed' && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center"
                    >
                      <Check className="w-3 h-3 text-primary-foreground" />
                    </motion.div>
                  )}
                  {step.status === 'active' && !error && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center"
                    >
                      <Loader2 className="w-3 h-3 text-primary-foreground animate-spin" />
                    </motion.div>
                  )}
                  {step.status === 'error' && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-destructive flex items-center justify-center"
                    >
                      <AlertCircle className="w-3 h-3 text-destructive-foreground" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Step info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4 className={cn(
                    "font-medium text-sm truncate",
                    step.status === 'active' || step.status === 'completed' 
                      ? "text-foreground" 
                      : "text-muted-foreground"
                  )}>
                    {step.label}
                  </h4>
                  
                  {/* Timing info */}
                  <div className="flex items-center gap-2 text-xs flex-shrink-0">
                    {step.status === 'completed' && (
                      <span className="text-primary font-medium">Done!</span>
                    )}
                    {step.status === 'active' && !error && (
                      <span className="text-primary font-mono">
                        ~{formatTime(step.remainingSeconds)}
                      </span>
                    )}
                    {step.status === 'pending' && (
                      <span className="text-muted-foreground">
                        ~{formatTime(step.estimatedSeconds)}
                      </span>
                    )}
                    {step.status === 'error' && (
                      <span className="text-destructive font-medium">Failed</span>
                    )}
                  </div>
                </div>

                {/* Description or error message */}
                <p className={cn(
                  "text-xs truncate",
                  step.status === 'error' ? "text-destructive" : "text-muted-foreground"
                )}>
                  {step.status === 'error' && error?.message ? error.message : step.description}
                </p>

                {/* Step progress bar */}
                {(step.status === 'active' || step.status === 'error') && (
                  <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${step.stepProgress}%` }}
                      transition={{ duration: 0.3 }}
                      className={cn(
                        "h-full rounded-full",
                        step.status === 'error' ? "bg-destructive" : "bg-primary"
                      )}
                    />
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Footer stats */}
      <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/50">
        <span>Total: ~{formatTime(totalEstimatedSeconds)}</span>
        <span>Elapsed: {formatTime(elapsedSeconds)}</span>
        <span>{stepData.filter(s => s.status === 'completed').length}/{steps.length} steps</span>
      </div>
    </div>
  );
};
