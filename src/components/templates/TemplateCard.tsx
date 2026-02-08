import { useState, useRef } from "react";
import { Clock, Play, Volume2, VolumeX, Trash2, MoreVertical, Star, Loader2 } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Template, updateTemplateFeatured } from "@/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface TemplateCardProps {
  template: Template;
  onSelect?: (template: Template) => void;
  onDelete?: (template: Template) => void;
  onUpdate?: () => void;
  formatDuration: (seconds: number) => string;
  featured?: boolean;
  isAdmin?: boolean;
}

export const TemplateCard = ({ 
  template, 
  onSelect, 
  onDelete,
  onUpdate,
  formatDuration, 
  featured,
  isAdmin 
}: TemplateCardProps) => {
  const [isHovering, setIsHovering] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [togglingFeatured, setTogglingFeatured] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleMouseEnter = () => {
    setIsHovering(true);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {
        // Autoplay might be blocked, that's okay
      });
    }
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMuted(!isMuted);
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete?.(template);
  };

  const handleToggleFeatured = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setTogglingFeatured(true);
    try {
      await updateTemplateFeatured(template.id, !template.featured);
      toast.success(template.featured ? "Removed from featured" : "Marked as featured");
      onUpdate?.();
    } catch {
      toast.error("Failed to update template");
    } finally {
      setTogglingFeatured(false);
    }
  };

  return (
    <GlassCard
      hover
      onClick={() => onSelect?.(template)}
      className={featured ? "border-accent/30" : ""}
    >
      {/* Thumbnail / Video Preview */}
      <div 
        className="relative aspect-video rounded-lg overflow-hidden mb-4 group"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* Thumbnail Image */}
        <img
          src={template.thumbnail_url}
          alt={template.name}
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            isHovering ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* Video Preview */}
        <video
          ref={videoRef}
          src={template.video_url}
          muted={isMuted}
          loop
          playsInline
          preload="metadata"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            isHovering ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Hover Overlay */}
        <div className={`absolute inset-0 bg-gradient-to-t from-black/60 to-transparent transition-opacity flex items-center justify-center ${
          isHovering ? 'opacity-100' : 'opacity-0'
        }`}>
          {!isHovering && (
            <div className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Play className="w-5 h-5 text-primary-foreground ml-0.5" />
            </div>
          )}
        </div>

        {/* Mute Button - only visible when hovering */}
        {isHovering && (
          <button
            onClick={toggleMute}
            className="absolute bottom-10 left-2 p-1.5 rounded-md bg-black/70 backdrop-blur-sm hover:bg-black/90 transition-colors z-10"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-white" />
            ) : (
              <Volume2 className="w-4 h-4 text-white" />
            )}
          </button>
        )}

        {/* Admin Actions */}
        {isAdmin && (
          <div className="absolute top-2 right-2 z-10">
            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="h-8 w-8 p-0 bg-black/50 hover:bg-black/70"
                >
                  <MoreVertical className="w-4 h-4 text-white" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleToggleFeatured} disabled={togglingFeatured}>
                  {togglingFeatured ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Star className={`w-4 h-4 mr-2 ${template.featured ? 'fill-amber-400 text-amber-400' : ''}`} />
                  )}
                  {template.featured ? "Remove from Featured" : "Mark as Featured"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  className="text-destructive"
                  onClick={handleDelete}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Template
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
        
        {/* Duration Badge */}
        <div className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/70 backdrop-blur-sm flex items-center gap-1">
          <Clock className="w-3 h-3 text-amber-400" />
          <span className="text-xs font-medium text-white">
            {formatDuration(template.duration)}
          </span>
        </div>

        {featured && (
          <div className="absolute top-2 left-2 px-2 py-1 rounded-md bg-accent text-accent-foreground text-xs font-medium">
            Featured
          </div>
        )}
      </div>

      {/* Info */}
      <h3 className="font-semibold text-foreground mb-1">{template.name}</h3>
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{template.category}</span>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-muted text-muted-foreground text-xs">
            {template.gender}
          </span>
        </div>
      </div>
    </GlassCard>
  );
};
