import { motion, AnimatePresence, useSpring, useTransform } from "framer-motion";
import { Check, Loader2, Clock, Zap, AlertCircle, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMemo, useEffect, useState } from "react";

export interface ProgressStep {
  id: number;
  label: string;
  icon: string;
  description: string;
  estimatedSeconds: number;
}

interface StepEstimate {
  id: number;
  estimatedSeconds: number;
  confidence: 'high' | 'medium' | 'low';
}

interface DetailedProgressProps {
  steps: ProgressStep[];
  currentStep: number;
  progress: number;
  startTime: number;
  error?: { step: number; message: string } | null;
  historicalEstimates?: StepEstimate[];
  hasHistoricalData?: boolean;
}

// Pre-defined step configurations with realistic timing
const DEFAULT_STEP_TIMING: Record<number, number> = {
  0: 8,    // Voice synthesis: ~8s
  1: 120,  // Face swap: ~2 min
  2: 90,   // Lip sync: ~1.5 min
  3: 15,   // Finalize: ~15s
};

// Enhanced spring config for smoother animations
const springConfig = {
  stiffness: 100,
  damping: 30,
  mass: 1,
};

const stepTransition = {
  type: "spring" as const,
  stiffness: 300,
  damping: 25,
};

const staggerChildren = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.1,
    },
  },
};

const stepVariants = {
  hidden: { 
    opacity: 0, 
    x: -30,
    scale: 0.95,
  },
  visible: { 
    opacity: 1, 
    x: 0,
    scale: 1,
    transition: stepTransition,
  },
  active: {
    scale: 1.02,
    transition: {
      type: "spring" as const,
      stiffness: 400,
      damping: 25,
    },
  },
};

export const DetailedProgress = ({
  steps,
  currentStep,
  progress,
  startTime,
  error,
  historicalEstimates,
  hasHistoricalData = false,
}: DetailedProgressProps) => {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  
  // Animated progress value using spring
  const animatedProgress = useSpring(0, springConfig);
  
  useEffect(() => {
    animatedProgress.set(progress);
  }, [progress, animatedProgress]);

  // Update elapsed time every second
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  // Get step estimate (prefer historical data if available)
  const getStepEstimate = (stepIndex: number) => {
    if (historicalEstimates) {
      const historical = historicalEstimates.find(e => e.id === stepIndex);
      if (historical) {
        return historical.estimatedSeconds;
      }
    }
    return steps[stepIndex]?.estimatedSeconds || DEFAULT_STEP_TIMING[stepIndex] || 30;
  };

  // Calculate step-specific progress and timing
  const stepData = useMemo(() => {
    return steps.map((step, index) => {
      const stepStartPercent = index * 25;
      const estimatedSeconds = getStepEstimate(index);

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

      const historical = historicalEstimates?.find(e => e.id === index);

      return {
        ...step,
        stepProgress,
        status,
        remainingSeconds,
        estimatedSeconds,
        confidence: historical?.confidence || 'low',
      };
    });
  }, [steps, currentStep, progress, error, historicalEstimates]);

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

  const totalEstimatedSeconds = steps.reduce((sum, _, i) => 
    sum + getStepEstimate(i), 0
  );

  return (
    <motion.div 
      className="w-full space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      {/* Header with total progress */}
      <motion.div 
        className="flex items-center justify-between"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className="w-10 h-10 rounded-full border-2 border-primary/30 border-t-primary"
            />
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3, type: "spring" }}
            >
              <Zap className="w-4 h-4 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </motion.div>
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">Generating your video</p>
            <AnimatePresence mode="wait">
              <motion.p 
                key={currentStep}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.2 }}
                className="text-xs text-muted-foreground"
              >
                {stepData[currentStep]?.label || 'Processing...'}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
        
        <div className="text-right">
          <motion.div 
            className="flex items-center gap-1.5 text-primary"
            key={totalRemainingSeconds}
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 500 }}
          >
            <Clock className="w-4 h-4" />
            <span className="text-lg font-bold tabular-nums">~{formatTime(totalRemainingSeconds)}</span>
          </motion.div>
          <div className="flex items-center gap-1 justify-end">
            <p className="text-xs text-muted-foreground">remaining</p>
            {hasHistoricalData && (
              <motion.div
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 }}
                className="flex items-center gap-0.5"
                title="Based on your previous generations"
              >
                <TrendingUp className="w-3 h-3 text-primary" />
              </motion.div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Main progress bar */}
      <div className="relative pt-6">
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <motion.div
            style={{ width: useTransform(animatedProgress, (v) => `${v}%`) }}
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
          className="absolute top-0 text-xs font-mono text-primary font-bold bg-background px-1 rounded"
          style={{ 
            left: useTransform(animatedProgress, (v) => `${Math.min(v, 95)}%`),
            transform: 'translateX(-50%)',
          }}
        >
          <motion.span
            key={progress}
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {progress}%
          </motion.span>
        </motion.div>
      </div>

      {/* Detailed steps */}
      <motion.div 
        className="space-y-3"
        variants={staggerChildren}
        initial="hidden"
        animate="visible"
      >
        <AnimatePresence mode="sync">
          {stepData.map((step) => (
            <motion.div
              key={step.id}
              variants={stepVariants}
              animate={step.status === 'active' ? 'active' : 'visible'}
              layout
              layoutId={`step-${step.id}`}
              className={cn(
                "relative p-4 rounded-xl border transition-colors duration-500",
                step.status === 'completed' && "bg-primary/5 border-primary/20",
                step.status === 'active' && !error && "bg-gradient-to-r from-primary/10 to-transparent border-primary/40 shadow-lg shadow-primary/10",
                step.status === 'error' && "bg-destructive/10 border-destructive/40",
                step.status === 'pending' && "bg-card/50 border-border/50 opacity-60"
              )}
            >
              <div className="flex items-center gap-4">
                {/* Step icon and status */}
                <div className="relative flex-shrink-0">
                  <motion.div 
                    className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center text-2xl",
                      step.status === 'completed' && "bg-primary/20",
                      step.status === 'active' && "bg-primary/10",
                      step.status === 'error' && "bg-destructive/20",
                      step.status === 'pending' && "bg-muted"
                    )}
                    whileHover={{ scale: 1.05 }}
                    transition={{ type: "spring", stiffness: 400 }}
                  >
                    {step.icon}
                  </motion.div>
                  
                  {/* Status indicator */}
                  <AnimatePresence mode="wait">
                    {step.status === 'completed' && (
                      <motion.div
                        initial={{ scale: 0, rotate: -180 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0, rotate: 180 }}
                        transition={{ type: "spring", stiffness: 500, damping: 25 }}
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
                        transition={{ type: "spring", stiffness: 500 }}
                        className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center"
                      >
                        <Loader2 className="w-3 h-3 text-primary-foreground animate-spin" />
                      </motion.div>
                    )}
                    {step.status === 'error' && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: [0, 1.2, 1] }}
                        exit={{ scale: 0 }}
                        transition={{ duration: 0.3 }}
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
                      "font-medium text-sm truncate transition-colors duration-300",
                      step.status === 'active' || step.status === 'completed' 
                        ? "text-foreground" 
                        : "text-muted-foreground"
                    )}>
                      {step.label}
                    </h4>
                    
                    {/* Timing info */}
                    <div className="flex items-center gap-2 text-xs flex-shrink-0">
                      <AnimatePresence mode="wait">
                        {step.status === 'completed' && (
                          <motion.span 
                            key="done"
                            initial={{ opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -10 }}
                            className="text-primary font-medium"
                          >
                            Done!
                          </motion.span>
                        )}
                        {step.status === 'active' && !error && (
                          <motion.span 
                            key={`remaining-${step.remainingSeconds}`}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="text-primary font-mono tabular-nums"
                          >
                            ~{formatTime(step.remainingSeconds)}
                          </motion.span>
                        )}
                        {step.status === 'pending' && (
                          <motion.div
                            key="pending"
                            className="flex items-center gap-1"
                          >
                            <span className="text-muted-foreground tabular-nums">
                              ~{formatTime(step.estimatedSeconds)}
                            </span>
                            {step.confidence === 'high' && (
                              <TrendingUp className="w-3 h-3 text-primary" />
                            )}
                          </motion.div>
                        )}
                        {step.status === 'error' && (
                          <motion.span 
                            key="failed"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="text-destructive font-medium"
                          >
                            Failed
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Description or error message */}
                  <p className={cn(
                    "text-xs truncate transition-colors duration-300",
                    step.status === 'error' ? "text-destructive" : "text-muted-foreground"
                  )}>
                    {step.status === 'error' && error?.message ? error.message : step.description}
                  </p>

                  {/* Step progress bar */}
                  <AnimatePresence>
                    {(step.status === 'active' || step.status === 'error') && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0, marginTop: 0 }}
                        animate={{ opacity: 1, height: 6, marginTop: 8 }}
                        exit={{ opacity: 0, height: 0, marginTop: 0 }}
                        transition={{ duration: 0.3 }}
                        className="bg-muted rounded-full overflow-hidden"
                      >
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${step.stepProgress}%` }}
                          transition={{ duration: 0.5, ease: "easeOut" }}
                          className={cn(
                            "h-full rounded-full",
                            step.status === 'error' ? "bg-destructive" : "bg-primary"
                          )}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Active step glow effect */}
              {step.status === 'active' && !error && (
                <motion.div
                  className="absolute inset-0 rounded-xl bg-primary/5 -z-10"
                  animate={{ 
                    opacity: [0.3, 0.6, 0.3],
                    scale: [1, 1.02, 1],
                  }}
                  transition={{ 
                    duration: 2, 
                    repeat: Infinity, 
                    ease: "easeInOut" 
                  }}
                />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      {/* Footer stats */}
      <motion.div 
        className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <span className="tabular-nums">Total: ~{formatTime(totalEstimatedSeconds)}</span>
        <motion.span 
          key={elapsedSeconds}
          className="tabular-nums"
        >
          Elapsed: {formatTime(elapsedSeconds)}
        </motion.span>
        <span>{stepData.filter(s => s.status === 'completed').length}/{steps.length} steps</span>
      </motion.div>
    </motion.div>
  );
};
