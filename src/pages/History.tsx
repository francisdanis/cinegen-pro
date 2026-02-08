import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Calendar, 
  Clock, 
  Download, 
  Filter, 
  MoreVertical, 
  Play, 
  Search,
  Trash2,
  RefreshCw,
  Loader2
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { VideoPlayerModal } from "@/components/video/VideoPlayerModal";
import { useAuth } from "@/hooks/useAuth";
import { useRealtimeGenerations } from "@/hooks/useRealtimeGeneration";
import { Generation, updateGeneration } from "@/lib/api";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface HistoryProps {
  onNavigate?: (path: string) => void;
}

export const History = ({ onNavigate }: HistoryProps) => {
  const { user } = useAuth();
  const { generations, loading, refetch } = useRealtimeGenerations(user?.id || null);
  const [search, setSearch] = useState("");
  const [selectedVideo, setSelectedVideo] = useState<Generation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Generation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [retrying, setRetrying] = useState<string | null>(null);

  const filteredGenerations = generations.filter((gen) => {
    const templateName = gen.template?.name || "";
    const personaName = gen.persona?.name || "";
    return (
      templateName.toLowerCase().includes(search.toLowerCase()) ||
      personaName.toLowerCase().includes(search.toLowerCase())
    );
  });

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-emerald-500/10 text-emerald-400";
      case "failed":
        return "bg-destructive/10 text-destructive";
      default:
        return "bg-amber-500/10 text-amber-400";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "completed":
        return "Completed";
      case "failed":
        return "Failed";
      case "voice_synthesis":
        return "Synthesizing Voice...";
      case "face_mapping":
        return "Mapping Face...";
      case "lip_sync":
        return "Lip Syncing...";
      case "finalizing":
        return "Finalizing...";
      default:
        return "Processing...";
    }
  };

  const handleDownload = async (url: string, filename: string) => {
    try {
      toast.info("Starting download...");
      const response = await fetch(url);
      if (!response.ok) throw new Error("Download failed");
      
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      window.URL.revokeObjectURL(blobUrl);
      toast.success("Download complete!");
    } catch {
      toast.error("Failed to download video");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    
    setDeleting(true);
    try {
      const { error } = await supabase
        .from("generations")
        .delete()
        .eq("id", deleteTarget.id);
      
      if (error) throw error;
      
      toast.success("Generation deleted");
      setDeleteTarget(null);
      refetch();
    } catch {
      toast.error("Failed to delete generation");
    } finally {
      setDeleting(false);
    }
  };

  const handleRetry = async (generation: Generation) => {
    if (!generation.persona || !generation.template) {
      toast.error("Missing persona or template data for retry");
      return;
    }

    setRetrying(generation.id);
    try {
      // Reset the generation status to pending
      await updateGeneration(generation.id, {
        status: 'pending',
        progress: 0,
        error_message: null,
        output_url: null,
        replicate_prediction_id: null,
        synclabs_job_id: null,
      });

      toast.success("Generation queued for retry!");
      
      // Navigate to generate page
      onNavigate?.('/generate');
    } catch {
      toast.error("Failed to restart generation");
    } finally {
      setRetrying(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold text-foreground">History</h1>
          <p className="text-muted-foreground mt-1">View and manage your generated videos</p>
        </div>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex gap-4"
      >
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search generations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-muted border-border"
          />
        </div>
        <Button variant="outline" className="border-border">
          <Filter className="w-4 h-4 mr-2" />
          Filter
        </Button>
      </motion.div>

      {/* History List */}
      <div className="space-y-4">
        {filteredGenerations.map((item, index) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + index * 0.1 }}
          >
            <GlassCard className="flex flex-col sm:flex-row gap-4 p-4">
              {/* Thumbnail */}
              <div className="relative w-full sm:w-48 aspect-video rounded-lg overflow-hidden flex-shrink-0">
                <img
                  src={item.template?.thumbnail_url || "/placeholder.svg"}
                  alt={item.template?.name || "Video"}
                  className="w-full h-full object-cover"
                />
                {item.status === "completed" && item.output_url && (
                  <button
                    onClick={() => setSelectedVideo(item)}
                    className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                  >
                    <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center">
                      <Play className="w-5 h-5 text-primary-foreground ml-0.5" />
                    </div>
                  </button>
                )}
                {!["completed", "failed"].includes(item.status) && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
                  </div>
                )}
                {item.status === "failed" && (
                  <div className="absolute inset-0 bg-destructive/40 flex items-center justify-center">
                    <span className="text-sm font-medium text-white">Failed</span>
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-foreground">
                      {item.template?.name || "Unknown Template"}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      with {item.persona?.name || "Unknown Persona"}
                    </p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium flex-shrink-0 ${getStatusColor(item.status)}`}>
                    {getStatusLabel(item.status)}
                  </span>
                </div>

                <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    <span>{new Date(item.created_at).toLocaleString()}</span>
                  </div>
                  {item.template?.duration && item.status === "completed" && (
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>{formatDuration(item.template.duration)}</span>
                    </div>
                  )}
                </div>

                {/* Progress bar for processing items */}
                {!["completed", "failed"].includes(item.status) && (
                  <div className="mt-3">
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full transition-all duration-500"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{item.progress}% complete</p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 mt-4">
                  {item.status === "completed" && item.output_url && (
                    <>
                      <Button 
                        size="sm" 
                        className="btn-primary-glow"
                        onClick={() => handleDownload(
                          item.output_url!, 
                          `${item.template?.name || "video"}-${item.persona?.name || "persona"}.mp4`
                        )}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="border-border"
                        onClick={() => setSelectedVideo(item)}
                      >
                        <Play className="w-4 h-4 mr-2" />
                        Preview
                      </Button>
                    </>
                  )}
                  {item.status === "failed" && (
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="border-border"
                      onClick={() => handleRetry(item)}
                      disabled={retrying === item.id}
                    >
                      {retrying === item.id ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4 mr-2" />
                      )}
                      Retry
                    </Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" variant="ghost">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem 
                        className="text-destructive"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>

      {/* Empty State */}
      {filteredGenerations.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-16"
        >
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
            <Clock className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground">No generations yet.</p>
          <p className="text-sm text-muted-foreground mt-1">
            Start by creating a new video!
          </p>
        </motion.div>
      )}

      {/* Video Player Modal */}
      <VideoPlayerModal
        open={!!selectedVideo}
        onOpenChange={(open) => !open && setSelectedVideo(null)}
        videoUrl={selectedVideo?.output_url || ""}
        title={`${selectedVideo?.template?.name || "Video"} - ${selectedVideo?.persona?.name || "Persona"}`}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Generation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deleteTarget?.template?.name}" generated with {deleteTarget?.persona?.name}. 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
