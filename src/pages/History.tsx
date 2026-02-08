import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { 
  Calendar as CalendarIcon, 
  Clock, 
  Download, 
  Filter, 
  MoreVertical, 
  Play, 
  Search,
  Trash2,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle,
  XCircle,
  AlertCircle
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { PerformanceMetrics } from "@/components/history/PerformanceMetrics";
import { useRealtimeGenerations } from "@/hooks/useRealtimeGeneration";
import { Generation, updateGeneration } from "@/lib/api";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface HistoryProps {
  onNavigate?: (path: string) => void;
}

const ITEMS_PER_PAGE = 10;

const statusOptions = [
  { value: "all", label: "All Statuses", icon: null },
  { value: "completed", label: "Completed", icon: CheckCircle },
  { value: "failed", label: "Failed", icon: XCircle },
  { value: "processing", label: "Processing", icon: AlertCircle },
];

export const History = ({ onNavigate }: HistoryProps) => {
  const { user } = useAuth();
  const { generations, loading, refetch } = useRealtimeGenerations(user?.id || null);
  
  // Search & Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  
  // UI State
  const [selectedVideo, setSelectedVideo] = useState<Generation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Generation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // Filter generations
  const filteredGenerations = useMemo(() => {
    return generations.filter((gen) => {
      // Search filter
      const templateName = gen.template?.name || "";
      const personaName = gen.persona?.name || "";
      const matchesSearch = 
        templateName.toLowerCase().includes(search.toLowerCase()) ||
        personaName.toLowerCase().includes(search.toLowerCase());
      
      if (!matchesSearch) return false;

      // Status filter
      if (statusFilter !== "all") {
        if (statusFilter === "processing") {
          if (["completed", "failed"].includes(gen.status)) return false;
        } else if (gen.status !== statusFilter) {
          return false;
        }
      }

      // Date range filter
      const genDate = new Date(gen.created_at);
      if (startDate && genDate < startDate) return false;
      if (endDate) {
        const endOfDay = new Date(endDate);
        endOfDay.setHours(23, 59, 59, 999);
        if (genDate > endOfDay) return false;
      }

      return true;
    });
  }, [generations, search, statusFilter, startDate, endDate]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredGenerations.length / ITEMS_PER_PAGE);
  const paginatedGenerations = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredGenerations.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredGenerations, currentPage]);

  // Reset to page 1 when filters change
  const handleFilterChange = () => {
    setCurrentPage(1);
  };

  // Active filters count
  const activeFiltersCount = [
    statusFilter !== "all",
    !!startDate,
    !!endDate,
  ].filter(Boolean).length;

  const clearAllFilters = () => {
    setStatusFilter("all");
    setStartDate(undefined);
    setEndDate(undefined);
    setSearch("");
    setCurrentPage(1);
  };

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
      await updateGeneration(generation.id, {
        status: 'pending',
        progress: 0,
        error_message: null,
        output_url: null,
        replicate_prediction_id: null,
        synclabs_job_id: null,
      });

      toast.success("Generation queued for retry!");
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
    <div className="p-8 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold text-foreground">History</h1>
          <p className="text-muted-foreground mt-1">
            View and manage your generated videos
            {filteredGenerations.length > 0 && (
              <span className="ml-2 text-sm">
                ({filteredGenerations.length} {filteredGenerations.length === 1 ? "video" : "videos"})
              </span>
            )}
          </p>
        </div>
      </motion.div>

      {/* Search & Filters Bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by template or persona name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                handleFilterChange();
              }}
              className="pl-10 bg-muted border-border"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter Toggle Button */}
          <Button 
            variant="outline" 
            className="border-border shrink-0"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="w-4 h-4 mr-2" />
            Filters
            {activeFiltersCount > 0 && (
              <Badge variant="secondary" className="ml-2 bg-primary/20 text-primary">
                {activeFiltersCount}
              </Badge>
            )}
          </Button>
        </div>

        {/* Expanded Filters */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <GlassCard className="p-4">
                <div className="flex flex-wrap gap-4 items-end">
                  {/* Status Filter */}
                  <div className="space-y-2 min-w-[180px]">
                    <label className="text-sm font-medium text-foreground">Status</label>
                    <Select 
                      value={statusFilter} 
                      onValueChange={(value) => {
                        setStatusFilter(value);
                        handleFilterChange();
                      }}
                    >
                      <SelectTrigger className="bg-muted border-border">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            <div className="flex items-center gap-2">
                              {option.icon && <option.icon className="w-4 h-4" />}
                              {option.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Start Date */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">From</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-[160px] justify-start text-left font-normal bg-muted border-border",
                            !startDate && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {startDate ? format(startDate, "PP") : "Start date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={startDate}
                          onSelect={(date) => {
                            setStartDate(date);
                            handleFilterChange();
                          }}
                          initialFocus
                          className="pointer-events-auto"
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* End Date */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">To</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-[160px] justify-start text-left font-normal bg-muted border-border",
                            !endDate && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {endDate ? format(endDate, "PP") : "End date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={endDate}
                          onSelect={(date) => {
                            setEndDate(date);
                            handleFilterChange();
                          }}
                          initialFocus
                          className="pointer-events-auto"
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Clear Filters */}
                  {activeFiltersCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearAllFilters}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="w-4 h-4 mr-1" />
                      Clear all
                    </Button>
                  )}
                </div>

                {/* Active Filter Tags */}
                {activeFiltersCount > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-border">
                    {statusFilter !== "all" && (
                      <Badge variant="secondary" className="gap-1">
                        Status: {statusOptions.find(s => s.value === statusFilter)?.label}
                        <button onClick={() => setStatusFilter("all")}>
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    )}
                    {startDate && (
                      <Badge variant="secondary" className="gap-1">
                        From: {format(startDate, "PP")}
                        <button onClick={() => setStartDate(undefined)}>
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    )}
                    {endDate && (
                      <Badge variant="secondary" className="gap-1">
                        To: {format(endDate, "PP")}
                        <button onClick={() => setEndDate(undefined)}>
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    )}
                  </div>
                )}
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* History List */}
      <div className="space-y-4">
        <AnimatePresence mode="popLayout">
          {paginatedGenerations.map((item, index) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ delay: index * 0.05 }}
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
                      <CalendarIcon className="w-4 h-4" />
                      <span>{new Date(item.created_at).toLocaleString()}</span>
                    </div>
                    {item.template?.duration && item.status === "completed" && (
                      <div className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>{formatDuration(item.template.duration)}</span>
                      </div>
                    )}
                  </div>

                  {/* Performance Metrics */}
                  <PerformanceMetrics
                    voiceStartedAt={item.voice_started_at}
                    voiceCompletedAt={item.voice_completed_at}
                    faceSwapStartedAt={item.face_swap_started_at}
                    faceSwapCompletedAt={item.face_swap_completed_at}
                    lipSyncStartedAt={item.lip_sync_started_at}
                    lipSyncCompletedAt={item.lip_sync_completed_at}
                    finalizeStartedAt={item.finalize_started_at}
                    finalizeCompletedAt={item.finalize_completed_at}
                    status={item.status}
                  />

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

                  {/* Error message */}
                  {item.status === "failed" && item.error_message && (
                    <div className="mt-3 p-2 rounded-lg bg-destructive/5 border border-destructive/20">
                      <p className="text-xs text-destructive line-clamp-2">
                        {item.error_message}
                      </p>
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
        </AnimatePresence>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center justify-center gap-2 pt-4"
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="border-border"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          
          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
              // Show first, last, current, and adjacent pages
              const showPage = 
                page === 1 || 
                page === totalPages || 
                Math.abs(page - currentPage) <= 1;
              
              const showEllipsis = 
                (page === 2 && currentPage > 3) ||
                (page === totalPages - 1 && currentPage < totalPages - 2);
              
              if (showEllipsis) {
                return <span key={page} className="px-2 text-muted-foreground">...</span>;
              }
              
              if (!showPage) return null;
              
              return (
                <Button
                  key={page}
                  variant={currentPage === page ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentPage(page)}
                  className={cn(
                    "w-8 h-8 p-0",
                    currentPage === page ? "" : "border-border"
                  )}
                >
                  {page}
                </Button>
              );
            })}
          </div>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="border-border"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </motion.div>
      )}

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
          <p className="text-muted-foreground">
            {search || activeFiltersCount > 0 
              ? "No generations match your filters." 
              : "No generations yet."}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {search || activeFiltersCount > 0 
              ? "Try adjusting your search or filters."
              : "Start by creating a new video!"}
          </p>
          {(search || activeFiltersCount > 0) && (
            <Button
              variant="outline"
              onClick={clearAllFilters}
              className="mt-4"
            >
              Clear filters
            </Button>
          )}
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
