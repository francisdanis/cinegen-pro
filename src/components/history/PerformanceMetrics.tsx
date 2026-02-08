import { motion } from "framer-motion";
import { Clock, Zap, Timer, TrendingUp } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface StepTiming {
  name: string;
  duration: number | null; // in seconds
  icon: React.ReactNode;
  color: string;
}

interface PerformanceMetricsProps {
  voiceStartedAt: string | null;
  voiceCompletedAt: string | null;
  faceSwapStartedAt: string | null;
  faceSwapCompletedAt: string | null;
  lipSyncStartedAt: string | null;
  lipSyncCompletedAt: string | null;
  finalizeStartedAt: string | null;
  finalizeCompletedAt: string | null;
  status: string;
}

const calculateDuration = (start: string | null, end: string | null): number | null => {
  if (!start || !end) return null;
  const startTime = new Date(start).getTime();
  const endTime = new Date(end).getTime();
  return Math.round((endTime - startTime) / 1000);
};

const formatSeconds = (seconds: number): string => {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
};

export const PerformanceMetrics = ({
  voiceStartedAt,
  voiceCompletedAt,
  faceSwapStartedAt,
  faceSwapCompletedAt,
  lipSyncStartedAt,
  lipSyncCompletedAt,
  finalizeStartedAt,
  finalizeCompletedAt,
  status,
}: PerformanceMetricsProps) => {
  // Only show for completed generations
  if (status !== "completed") return null;

  const steps: StepTiming[] = [
    {
      name: "Voice",
      duration: calculateDuration(voiceStartedAt, voiceCompletedAt),
      icon: <Zap className="w-3 h-3" />,
      color: "text-cyan-400",
    },
    {
      name: "Face Swap",
      duration: calculateDuration(faceSwapStartedAt, faceSwapCompletedAt),
      icon: <Timer className="w-3 h-3" />,
      color: "text-purple-400",
    },
    {
      name: "Lip Sync",
      duration: calculateDuration(lipSyncStartedAt, lipSyncCompletedAt),
      icon: <TrendingUp className="w-3 h-3" />,
      color: "text-amber-400",
    },
    {
      name: "Finalize",
      duration: calculateDuration(finalizeStartedAt, finalizeCompletedAt),
      icon: <Clock className="w-3 h-3" />,
      color: "text-emerald-400",
    },
  ];

  // Calculate total time
  const totalDuration = steps.reduce((acc, step) => acc + (step.duration || 0), 0);
  
  // Check if we have any timing data
  const hasTimingData = steps.some(step => step.duration !== null);
  
  if (!hasTimingData) return null;

  return (
    <TooltipProvider>
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-2 flex-wrap mt-2"
      >
        <span className="text-xs text-muted-foreground flex items-center gap-1">
          <Clock className="w-3 h-3" />
          Performance:
        </span>
        
        {steps.map((step, index) => (
          step.duration !== null && (
            <Tooltip key={step.name}>
              <TooltipTrigger asChild>
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: index * 0.1 }}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted/50 text-xs ${step.color}`}
                >
                  {step.icon}
                  <span>{formatSeconds(step.duration)}</span>
                </motion.div>
              </TooltipTrigger>
              <TooltipContent>
                <p>{step.name}: {formatSeconds(step.duration)}</p>
              </TooltipContent>
            </Tooltip>
          )
        ))}

        {totalDuration > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-xs text-primary font-medium">
                <span>Total: {formatSeconds(totalDuration)}</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>Total processing time</p>
            </TooltipContent>
          </Tooltip>
        )}
      </motion.div>
    </TooltipProvider>
  );
};
