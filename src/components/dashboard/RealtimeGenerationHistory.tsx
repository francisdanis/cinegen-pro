import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Play, 
  Download, 
  Loader2, 
  CheckCircle, 
  XCircle,
  Clock,
  RefreshCw
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { Generation, fetchGenerations } from "@/lib/api";

interface RealtimeGenerationHistoryProps {
  onNavigate: (path: string) => void;
  limit?: number;
}

const statusConfig = {
  pending: { 
    label: "Pending", 
    color: "text-muted-foreground", 
    bgColor: "bg-muted/50",
    icon: Clock 
  },
  voice_synthesis: { 
    label: "Voice Synthesis", 
    color: "text-cyan-400", 
    bgColor: "bg-cyan-500/10",
    icon: Loader2 
  },
  face_mapping: { 
    label: "Face Mapping", 
    color: "text-amber-400", 
    bgColor: "bg-amber-500/10",
    icon: Loader2 
  },
  lip_syncing: { 
    label: "Lip Syncing", 
    color: "text-purple-400", 
    bgColor: "bg-purple-500/10",
    icon: Loader2 
  },
  finalizing: { 
    label: "Finalizing", 
    color: "text-blue-400", 
    bgColor: "bg-blue-500/10",
    icon: Loader2 
  },
  completed: { 
    label: "Completed", 
    color: "text-emerald-400", 
    bgColor: "bg-emerald-500/10",
    icon: CheckCircle 
  },
  failed: { 
    label: "Failed", 
    color: "text-destructive", 
    bgColor: "bg-destructive/10",
    icon: XCircle 
  },
};

export const RealtimeGenerationHistory = ({ 
  onNavigate, 
  limit = 5 
}: RealtimeGenerationHistoryProps) => {
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadGenerations();
    
    // Subscribe to realtime updates
    const channel = supabase
      .channel('dashboard-generations')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'generations',
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newGen = payload.new as Generation;
            setGenerations(prev => [newGen, ...prev].slice(0, limit));
          } else if (payload.eventType === 'UPDATE') {
            const updatedGen = payload.new as Generation;
            setGenerations(prev => 
              prev.map(g => g.id === updatedGen.id ? { ...g, ...updatedGen } : g)
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = payload.old.id;
            setGenerations(prev => prev.filter(g => g.id !== deletedId));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [limit]);

  const loadGenerations = async () => {
    try {
      const data = await fetchGenerations();
      setGenerations(data.slice(0, limit));
    } catch (error) {
      console.error("Failed to load generations:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusConfig = (status: string) => {
    return statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  if (loading) {
    return (
      <GlassCard className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </GlassCard>
    );
  }

  if (generations.length === 0) {
    return (
      <GlassCard className="text-center py-8">
        <p className="text-muted-foreground">No generations yet. Start creating!</p>
        <Button
          onClick={() => onNavigate("/generate")}
          className="mt-4"
          variant="outline"
        >
          Create Your First Video
        </Button>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-3">
      <AnimatePresence mode="popLayout">
        {generations.map((generation, index) => {
          const status = getStatusConfig(generation.status);
          const StatusIcon = status.icon;
          const isProcessing = !["completed", "failed"].includes(generation.status);

          return (
            <motion.div
              key={generation.id}
              layout
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ delay: index * 0.05 }}
            >
              <GlassCard className="overflow-hidden">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1">
                    {/* Thumbnail */}
                    <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center overflow-hidden shrink-0">
                      {generation.template?.thumbnail_url ? (
                        <img 
                          src={generation.template.thumbnail_url} 
                          alt="" 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Play className="w-5 h-5 text-muted-foreground" />
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground truncate">
                          {generation.template?.name || "Video Generation"}
                        </p>
                        {isProcessing && (
                          <span className="flex items-center gap-1 text-xs text-primary">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                            Live
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{generation.persona?.name || "Unknown Persona"}</span>
                        <span>•</span>
                        <span>{formatTimeAgo(generation.created_at)}</span>
                      </div>

                      {/* Progress bar for processing items */}
                      {isProcessing && (
                        <div className="mt-2">
                          <Progress value={generation.progress} className="h-1.5" />
                          <p className="text-xs text-muted-foreground mt-1">
                            {generation.progress}% complete
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Status & Actions */}
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${status.bgColor} ${status.color}`}>
                      <StatusIcon className={`w-3.5 h-3.5 ${isProcessing ? "animate-spin" : ""}`} />
                      {status.label}
                    </span>

                    {generation.status === "completed" && generation.output_url && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-primary hover:text-primary"
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = generation.output_url!;
                          link.download = `video-${generation.id}.mp4`;
                          link.click();
                        }}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                    )}

                    {generation.status === "failed" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => onNavigate("/generate")}
                        title="Retry generation"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Error message */}
                {generation.status === "failed" && generation.error_message && (
                  <div className="mt-3 p-2 rounded-lg bg-destructive/5 border border-destructive/20">
                    <p className="text-xs text-destructive">
                      {generation.error_message}
                    </p>
                  </div>
                )}
              </GlassCard>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
