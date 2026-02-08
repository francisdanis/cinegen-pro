import { useRef, useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Play, Pause, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface VideoTrimmerProps {
  videoUrl: string;
  onTrimChange: (start: number, end: number, duration: number) => void;
  maxDuration?: number;
}

export const VideoTrimmer = ({
  videoUrl,
  onTrimChange,
  maxDuration = 60,
}: VideoTrimmerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [thumbnails, setThumbnails] = useState<string[]>([]);

  useEffect(() => {
    if (videoRef.current) {
      const video = videoRef.current;
      
      video.onloadedmetadata = () => {
        const dur = video.duration;
        setDuration(dur);
        const end = Math.min(dur, maxDuration);
        setTrimEnd(end);
        onTrimChange(0, end, dur);
        generateThumbnails(video);
      };
    }
  }, [videoUrl, maxDuration, onTrimChange]);

  const generateThumbnails = async (video: HTMLVideoElement) => {
    const thumbs: string[] = [];
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 80;
    canvas.height = 45;

    const duration = video.duration;
    const numThumbs = 10;

    for (let i = 0; i < numThumbs; i++) {
      const time = (duration / numThumbs) * i;
      video.currentTime = time;
      
      await new Promise<void>((resolve) => {
        video.onseeked = () => {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          thumbs.push(canvas.toDataURL());
          resolve();
        };
      });
    }

    setThumbnails(thumbs);
    video.currentTime = 0;
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      if (videoRef.current.currentTime < trimStart || videoRef.current.currentTime >= trimEnd) {
        videoRef.current.currentTime = trimStart;
      }
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = useCallback(() => {
    if (videoRef.current) {
      const time = videoRef.current.currentTime;
      setCurrentTime(time);
      
      // Loop within trim range
      if (time >= trimEnd) {
        videoRef.current.currentTime = trimStart;
      }
    }
  }, [trimStart, trimEnd]);

  const handleTrimChange = (values: number[]) => {
    const [start, end] = values;
    const clampedEnd = Math.min(end, start + maxDuration);
    setTrimStart(start);
    setTrimEnd(clampedEnd);
    onTrimChange(start, clampedEnd, duration);
    
    if (videoRef.current && videoRef.current.currentTime < start) {
      videoRef.current.currentTime = start;
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const trimDuration = trimEnd - trimStart;

  return (
    <div className="space-y-4">
      {/* Video Preview */}
      <div className="relative aspect-video rounded-lg overflow-hidden bg-black">
        <video
          ref={videoRef}
          src={videoUrl}
          className="w-full h-full object-contain"
          onTimeUpdate={handleTimeUpdate}
          onEnded={() => setIsPlaying(false)}
        />
        
        {/* Play Button Overlay */}
        {!isPlaying && (
          <button
            onClick={togglePlay}
            className="absolute inset-0 flex items-center justify-center bg-black/30"
          >
            <div className="w-16 h-16 rounded-full bg-primary/90 flex items-center justify-center">
              <Play className="w-6 h-6 text-primary-foreground ml-1" />
            </div>
          </button>
        )}

        {/* Trim Indicator */}
        <div className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-sm flex items-center gap-2">
          <Scissors className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium text-white">
            {formatTime(trimDuration)}
          </span>
        </div>
      </div>

      {/* Timeline */}
      <div className="space-y-2">
        {/* Thumbnails Strip */}
        {thumbnails.length > 0 && (
          <div className="relative h-12 rounded-lg overflow-hidden bg-muted flex">
            {thumbnails.map((thumb, i) => (
              <div
                key={i}
                className="flex-1 h-full bg-cover bg-center"
                style={{ backgroundImage: `url(${thumb})` }}
              />
            ))}
            
            {/* Trim Overlay */}
            <div
              className="absolute inset-y-0 left-0 bg-black/60"
              style={{ width: `${(trimStart / duration) * 100}%` }}
            />
            <div
              className="absolute inset-y-0 right-0 bg-black/60"
              style={{ width: `${((duration - trimEnd) / duration) * 100}%` }}
            />
            
            {/* Selected Range */}
            <div
              className="absolute inset-y-0 border-2 border-primary rounded"
              style={{
                left: `${(trimStart / duration) * 100}%`,
                width: `${((trimEnd - trimStart) / duration) * 100}%`,
              }}
            />
            
            {/* Playhead */}
            <motion.div
              className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg"
              style={{
                left: `${(currentTime / duration) * 100}%`,
              }}
            />
          </div>
        )}

        {/* Trim Slider */}
        <div className="px-2">
          <Slider
            value={[trimStart, trimEnd]}
            max={duration}
            step={0.1}
            onValueChange={handleTrimChange}
            className="w-full"
          />
        </div>

        {/* Time Labels */}
        <div className="flex items-center justify-between text-sm text-muted-foreground px-2">
          <span>Start: {formatTime(trimStart)}</span>
          <span className="text-primary font-medium">
            Duration: {formatTime(trimDuration)}
            {trimDuration >= maxDuration && (
              <span className="text-amber-400 ml-2">(max)</span>
            )}
          </span>
          <span>End: {formatTime(trimEnd)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4">
        <Button
          variant="outline"
          size="sm"
          onClick={togglePlay}
          className="border-border"
        >
          {isPlaying ? (
            <>
              <Pause className="w-4 h-4 mr-2" />
              Pause
            </>
          ) : (
            <>
              <Play className="w-4 h-4 mr-2" />
              Preview
            </>
          )}
        </Button>
      </div>
    </div>
  );
};
