import { motion } from "framer-motion";
import { AlertTriangle, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface DurationEnforcerProps {
  currentDuration: number;
  maxDuration: number;
}

export const DurationEnforcer = ({ currentDuration, maxDuration }: DurationEnforcerProps) => {
  const percentage = Math.min((currentDuration / maxDuration) * 100, 100);
  const isOverLimit = currentDuration > maxDuration;
  const isNearLimit = percentage > 80 && !isOverLimit;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Duration</span>
        <div className="flex items-center gap-2">
          <span className={cn(
            "font-mono font-medium",
            isOverLimit && "text-destructive",
            isNearLimit && "text-amber-500",
            !isOverLimit && !isNearLimit && "text-foreground"
          )}>
            {formatTime(currentDuration)}
          </span>
          <span className="text-muted-foreground">/</span>
          <span className="font-mono text-muted-foreground">{formatTime(maxDuration)}</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative h-3 bg-muted rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.3 }}
          className={cn(
            "absolute h-full rounded-full transition-colors duration-300",
            isOverLimit && "bg-destructive",
            isNearLimit && "bg-gradient-to-r from-amber-500 to-orange-500",
            !isOverLimit && !isNearLimit && "bg-gradient-to-r from-cyan-500 to-blue-600"
          )}
        />
        
        {/* Max limit marker */}
        <div className="absolute right-0 top-0 h-full w-0.5 bg-foreground/30" />
      </div>

      {/* Status Message */}
      {isOverLimit && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 text-sm text-destructive"
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Input is too long. Please cut {formatTime(currentDuration - maxDuration)}</span>
        </motion.div>
      )}

      {!isOverLimit && percentage > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          {isNearLimit ? (
            <>
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Approaching time limit</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4 text-primary" />
              <span>{formatTime(maxDuration - currentDuration)} remaining</span>
            </>
          )}
        </motion.div>
      )}
    </div>
  );
};
