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
  RefreshCw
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

interface HistoryItem {
  id: string;
  templateName: string;
  personaName: string;
  thumbnail: string;
  status: "completed" | "processing" | "failed";
  createdAt: string;
  duration: number;
}

const mockHistory: HistoryItem[] = [
  {
    id: "1",
    templateName: "Business Presenter",
    personaName: "John Professional",
    thumbnail: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=300&fit=crop",
    status: "completed",
    createdAt: "2024-01-15 14:30",
    duration: 28,
  },
  {
    id: "2",
    templateName: "News Anchor",
    personaName: "Sarah Speaker",
    thumbnail: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=400&h=300&fit=crop",
    status: "processing",
    createdAt: "2024-01-15 15:45",
    duration: 42,
  },
  {
    id: "3",
    templateName: "Product Demo",
    personaName: "John Professional",
    thumbnail: "https://images.unsplash.com/photo-1556740758-90de374c12ad?w=400&h=300&fit=crop",
    status: "completed",
    createdAt: "2024-01-14 10:20",
    duration: 55,
  },
  {
    id: "4",
    templateName: "Tutorial Guide",
    personaName: "Sarah Speaker",
    thumbnail: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=400&h=300&fit=crop",
    status: "failed",
    createdAt: "2024-01-14 08:15",
    duration: 0,
  },
];

export const History = () => {
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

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
        {mockHistory.map((item, index) => (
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
                  src={item.thumbnail}
                  alt={item.templateName}
                  className="w-full h-full object-cover"
                />
                {item.status === "completed" && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                    <button className="w-12 h-12 rounded-full bg-primary/90 flex items-center justify-center">
                      <Play className="w-5 h-5 text-primary-foreground ml-0.5" />
                    </button>
                  </div>
                )}
                {item.status === "processing" && (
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
                    <h3 className="font-semibold text-foreground">{item.templateName}</h3>
                    <p className="text-sm text-muted-foreground">with {item.personaName}</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
                    item.status === "completed" 
                      ? "bg-emerald-500/10 text-emerald-400"
                      : item.status === "processing"
                      ? "bg-amber-500/10 text-amber-400"
                      : "bg-destructive/10 text-destructive"
                  }`}>
                    {item.status === "completed" && "Completed"}
                    {item.status === "processing" && "Processing..."}
                    {item.status === "failed" && "Failed"}
                  </span>
                </div>

                <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    <span>{item.createdAt}</span>
                  </div>
                  {item.status === "completed" && (
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>{formatDuration(item.duration)}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 mt-4">
                  {item.status === "completed" && (
                    <>
                      <Button size="sm" className="btn-primary-glow">
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                      <Button size="sm" variant="outline" className="border-border">
                        <Play className="w-4 h-4 mr-2" />
                        Preview
                      </Button>
                    </>
                  )}
                  {item.status === "failed" && (
                    <Button size="sm" variant="outline" className="border-border">
                      <RefreshCw className="w-4 h-4 mr-2" />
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
                      <DropdownMenuItem className="text-destructive">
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
      {mockHistory.length === 0 && (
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
    </div>
  );
};
