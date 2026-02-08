import { motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Step {
  id: number;
  label: string;
  icon: string;
  description: string;
}

interface SmartStepperProps {
  steps: Step[];
  currentStep: number;
  progress: number;
  error?: { step: number; message: string } | null;
}

export const SmartStepper = ({ steps, currentStep, progress, error }: SmartStepperProps) => {
  return (
    <div className="w-full space-y-6">
      {/* Progress Bar */}
      <div className="relative h-2 bg-muted rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className={cn(
            "absolute h-full rounded-full",
            error ? "bg-destructive" : "bg-gradient-to-r from-cyan-500 to-blue-600"
          )}
        />
        {!error && (
          <motion.div
            className="absolute h-full w-20 bg-shimmer-gradient"
            animate={{ x: ["-100%", "500%"] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            style={{ left: `${progress - 10}%` }}
          />
        )}
      </div>

      {/* Steps */}
      <div className="grid grid-cols-4 gap-4">
        {steps.map((step, index) => {
          const isCompleted = index < currentStep;
          const isActive = index === currentStep;
          const hasError = error?.step === index;

          return (
            <motion.div
              key={step.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={cn(
                "relative p-4 rounded-xl border transition-all duration-300",
                isCompleted && "bg-primary/10 border-primary/30",
                isActive && !hasError && "bg-primary/5 border-primary/50 glow-primary",
                hasError && "bg-destructive/10 border-destructive/50",
                !isCompleted && !isActive && !hasError && "bg-card border-border opacity-50"
              )}
            >
              {/* Icon */}
              <div className="flex items-center gap-3 mb-2">
                <span className="text-2xl">{step.icon}</span>
                {isCompleted && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="w-5 h-5 rounded-full bg-primary flex items-center justify-center"
                  >
                    <Check className="w-3 h-3 text-primary-foreground" />
                  </motion.div>
                )}
                {isActive && !hasError && (
                  <Loader2 className="w-5 h-5 text-primary animate-spin" />
                )}
              </div>

              {/* Label */}
              <p className={cn(
                "text-sm font-medium",
                isActive || isCompleted ? "text-foreground" : "text-muted-foreground"
              )}>
                {step.label}
              </p>

              {/* Description */}
              {isActive && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={cn(
                    "text-xs mt-1",
                    hasError ? "text-destructive" : "text-muted-foreground"
                  )}
                >
                  {hasError ? error.message : step.description}
                </motion.p>
              )}

              {/* Progress percentage for active step */}
              {isActive && !hasError && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute top-2 right-2 text-xs font-mono text-primary"
                >
                  {Math.round((progress - (index * 25)) * 4)}%
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
