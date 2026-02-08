import { useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  Link2,
  X,
  Loader2,
  Scissors,
  Check,
  ExternalLink,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VideoTrimmer } from "./VideoTrimmer";
import { downloadYouTube, createTemplate } from "@/lib/api";
import { toast } from "sonner";

interface CreateTemplateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTemplateCreated: () => void;
}

type InputMode = "upload" | "youtube" | "url" | null;

export const CreateTemplateModal = ({
  open,
  onOpenChange,
  onTemplateCreated,
}: CreateTemplateModalProps) => {
  const [inputMode, setInputMode] = useState<InputMode>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [youtubeStep, setYoutubeStep] = useState<"input" | "download" | null>(null);
  const [youtubeMetadata, setYoutubeMetadata] = useState<{ title?: string; thumbnailUrl?: string; manualDownloadUrl?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [gender, setGender] = useState("");
  const [bodyType, setBodyType] = useState("");
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [thumbnailBlob, setThumbnailBlob] = useState<Blob | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("video/")) {
        toast.error("Please select a video file");
        return;
      }
      setVideoFile(file);
      setVideoUrl(URL.createObjectURL(file));
    }
  };

  const handleYoutubeImport = async () => {
    if (!youtubeUrl) {
      toast.error("Please enter a YouTube URL");
      return;
    }

    // Validate YouTube URL
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+$/;
    if (!youtubeRegex.test(youtubeUrl)) {
      toast.error("Please enter a valid YouTube URL");
      return;
    }

    setLoading(true);
    try {
      toast.info("Fetching video info...");
      
      const result = await downloadYouTube(youtubeUrl);
      
      if (result.success && result.downloadUrl) {
        // Direct download worked
        toast.info("Downloading video...");
        const videoResponse = await fetch(result.downloadUrl);
        const videoBlob = await videoResponse.blob();
        const file = new File([videoBlob], `${result.title || 'youtube-video'}.mp4`, { type: 'video/mp4' });
        
        setVideoFile(file);
        setVideoUrl(URL.createObjectURL(videoBlob));
        setName(result.title || '');
        setYoutubeStep(null);
        toast.success("Video imported successfully!");
      } else {
        // Fallback: Show guided download flow
        setYoutubeMetadata({
          title: result.title,
          thumbnailUrl: result.thumbnailUrl,
          manualDownloadUrl: result.manualDownloadUrl,
        });
        if (result.title) {
          setName(result.title);
        }
        setYoutubeStep("download");
        toast.info("Please download the video using the link below, then upload it.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to import YouTube video";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleManualVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("video/")) {
        toast.error("Please select a video file");
        return;
      }
      setVideoFile(file);
      setVideoUrl(URL.createObjectURL(file));
      setYoutubeStep(null);
    }
  };

  const handleCreateTemplate = async () => {
    if (!name || !category || !gender || !bodyType) {
      toast.error("Please fill all fields");
      return;
    }

    if (!videoFile || !videoUrl) {
      toast.error("Please select a video");
      return;
    }

    setCreating(true);
    try {
      toast.info("Uploading video and creating template...");
      
      const result = await createTemplate(
        videoFile,
        name,
        category,
        gender,
        bodyType,
        videoDuration,
        trimStart,
        trimEnd,
        thumbnailBlob
      );

      if (!result.success) {
        throw new Error(result.error || "Failed to create template");
      }

      toast.success("Template created successfully!");
      onTemplateCreated();
      resetForm();
      onOpenChange(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create template";
      toast.error(message);
    } finally {
      setCreating(false);
    }
  };

  const resetForm = () => {
    setInputMode(null);
    setVideoFile(null);
    setVideoUrl(null);
    setYoutubeUrl("");
    setYoutubeStep(null);
    setYoutubeMetadata(null);
    setName("");
    setCategory("");
    setGender("");
    setBodyType("");
    setTrimStart(0);
    setTrimEnd(0);
  };

  const handleTrimChange = (start: number, end: number, duration: number) => {
    setTrimStart(start);
    setTrimEnd(end);
    setVideoDuration(duration);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        onOpenChange(isOpen);
        if (!isOpen) resetForm();
      }}
    >
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Scissors className="w-5 h-5 text-primary" />
            Create Template
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Source Selection */}
          {!inputMode && !videoUrl && (
            <div className="space-y-4">
              <Label>Choose Video Source</Label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => {
                    setInputMode("upload");
                    fileInputRef.current?.click();
                  }}
                  className="p-8 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 transition-all flex flex-col items-center gap-3"
                >
                  <Upload className="w-10 h-10 text-primary" />
                  <span className="font-medium">Upload Video</span>
                  <span className="text-xs text-muted-foreground text-center">
                    MP4, MOV, WebM up to 500MB
                  </span>
                </button>
                <button
                  onClick={() => setInputMode("youtube")}
                  className="p-8 rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 transition-all flex flex-col items-center gap-3"
                >
                  <Link2 className="w-10 h-10 text-destructive" />
                  <span className="font-medium">YouTube Link</span>
                  <span className="text-xs text-muted-foreground text-center">
                    Import from YouTube
                  </span>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>
          )}

          {/* YouTube URL Input - Step 1: Enter URL */}
          {inputMode === "youtube" && !videoUrl && youtubeStep !== "download" && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <button
                onClick={() => {
                  setInputMode(null);
                  setYoutubeStep(null);
                  setYoutubeMetadata(null);
                }}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
                Change source
              </button>

              <div className="space-y-2">
                <Label>YouTube URL</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    className="flex-1 bg-muted border-border"
                  />
                  <Button
                    onClick={handleYoutubeImport}
                    disabled={loading}
                    className="btn-primary-glow"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Import"
                    )}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

          {/* YouTube URL Input - Step 2: Manual Download Flow */}
          {inputMode === "youtube" && !videoUrl && youtubeStep === "download" && youtubeMetadata && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <button
                onClick={() => {
                  setYoutubeStep(null);
                  setYoutubeMetadata(null);
                }}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
                Back
              </button>

              <div className="bg-muted/50 rounded-xl p-4 space-y-4">
                {youtubeMetadata.thumbnailUrl && (
                  <img 
                    src={youtubeMetadata.thumbnailUrl} 
                    alt={youtubeMetadata.title || "Video thumbnail"} 
                    className="w-full max-w-sm mx-auto rounded-lg"
                  />
                )}
                {youtubeMetadata.title && (
                  <p className="text-sm text-foreground font-medium text-center">{youtubeMetadata.title}</p>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-2 text-sm">
                  <span className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center shrink-0 text-xs font-medium">1</span>
                  <div>
                    <p className="font-medium">Download the video</p>
                    <a 
                      href={youtubeMetadata.manualDownloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline inline-flex items-center gap-1 mt-1"
                    >
                      Open Cobalt Tools <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-sm">
                  <span className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center shrink-0 text-xs font-medium">2</span>
                  <div className="flex-1">
                    <p className="font-medium mb-2">Upload the downloaded video</p>
                    <label className="block">
                      <div className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-border rounded-lg hover:border-primary/50 hover:bg-primary/5 cursor-pointer transition-all">
                        <Upload className="w-5 h-5 text-primary" />
                        <span className="text-sm font-medium">Choose file</span>
                      </div>
                      <input 
                        type="file" 
                        accept="video/*" 
                        className="hidden" 
                        onChange={handleManualVideoUpload}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Video Trimmer */}
          {videoUrl && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <button
                  onClick={() => {
                    setVideoFile(null);
                    setVideoUrl(null);
                    setInputMode(null);
                  }}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                  Change video
                </button>
                {videoFile && (
                  <span className="text-sm text-muted-foreground">
                    {videoFile.name}
                  </span>
                )}
              </div>

              {/* Trimmer */}
              <VideoTrimmer
                videoUrl={videoUrl}
                onTrimChange={handleTrimChange}
                onThumbnailCapture={setThumbnailBlob}
                maxDuration={60}
              />

              {/* Template Details */}
              <div className="space-y-4 pt-4 border-t border-border">
                <h3 className="font-semibold text-foreground">
                  Template Details
                </h3>

                <div>
                  <Label htmlFor="name">Template Name</Label>
                  <Input
                    id="name"
                    placeholder="e.g., Professional Presentation"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 bg-muted border-border"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label>Category</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger className="mt-1.5 bg-muted border-border">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Marketing">Marketing</SelectItem>
                        <SelectItem value="Education">Education</SelectItem>
                        <SelectItem value="Corporate">Corporate</SelectItem>
                        <SelectItem value="Social Media">
                          Social Media
                        </SelectItem>
                        <SelectItem value="Entertainment">
                          Entertainment
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Gender</Label>
                    <Select value={gender} onValueChange={setGender}>
                      <SelectTrigger className="mt-1.5 bg-muted border-border">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Body Type</Label>
                    <Select value={bodyType} onValueChange={setBodyType}>
                      <SelectTrigger className="mt-1.5 bg-muted border-border">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="slim">Slim</SelectItem>
                        <SelectItem value="average">Average</SelectItem>
                        <SelectItem value="athletic">Athletic</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="border-border"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateTemplate}
                  disabled={creating}
                  className="btn-primary-glow"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Create Template
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
