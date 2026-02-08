import { motion } from "framer-motion";
import { User, Film, Sparkles, Clock, TrendingUp, Play } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/button";

interface DashboardProps {
  onNavigate: (path: string) => void;
}

const stats = [
  { label: "Total Personas", value: "3", icon: User, color: "text-cyan-400" },
  { label: "Templates Used", value: "12", icon: Film, color: "text-amber-400" },
  { label: "Videos Generated", value: "24", icon: Sparkles, color: "text-purple-400" },
  { label: "Processing Time", value: "2.4h", icon: Clock, color: "text-emerald-400" },
];

const recentGenerations = [
  { id: 1, template: "Business Presenter", status: "completed", time: "2 hours ago" },
  { id: 2, template: "News Anchor", status: "completed", time: "5 hours ago" },
  { id: 3, template: "Product Demo", status: "processing", time: "Just now" },
];

export const Dashboard = ({ onNavigate }: DashboardProps) => {
  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold text-foreground">Welcome to CineGen</h1>
          <p className="text-muted-foreground mt-1">Create hyper-realistic AI videos in minutes</p>
        </div>
        <Button
          onClick={() => onNavigate("/generate")}
          className="btn-primary-glow px-6 py-3 rounded-xl flex items-center gap-2"
        >
          <Sparkles className="w-5 h-5" />
          New Generation
        </Button>
      </motion.div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-6"
      >
        <GlassCard hover onClick={() => onNavigate("/personas")}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-cyan-500/10 flex items-center justify-center">
              <User className="w-7 h-7 text-cyan-400" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Create Persona</h3>
              <p className="text-sm text-muted-foreground">Upload face & voice</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard hover onClick={() => onNavigate("/templates")}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Film className="w-7 h-7 text-amber-400" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Browse Templates</h3>
              <p className="text-sm text-muted-foreground">Premium video templates</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard hover onClick={() => onNavigate("/generate")}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-purple-500/10 flex items-center justify-center">
              <Sparkles className="w-7 h-7 text-purple-400" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Generate Video</h3>
              <p className="text-sm text-muted-foreground">Start AI pipeline</p>
            </div>
          </div>
        </GlassCard>
      </motion.div>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-4"
      >
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <GlassCard key={stat.label} className="text-center">
              <Icon className={`w-8 h-8 mx-auto mb-3 ${stat.color}`} />
              <p className="text-3xl font-bold text-foreground">{stat.value}</p>
              <p className="text-sm text-muted-foreground mt-1">{stat.label}</p>
            </GlassCard>
          );
        })}
      </motion.div>

      {/* Recent Activity */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Recent Generations
          </h2>
          <Button
            variant="ghost"
            onClick={() => onNavigate("/history")}
            className="text-muted-foreground hover:text-foreground"
          >
            View All
          </Button>
        </div>

        <div className="space-y-3">
          {recentGenerations.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 + index * 0.1 }}
            >
              <GlassCard className="flex items-center justify-between py-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                    <Play className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{item.template}</p>
                    <p className="text-sm text-muted-foreground">{item.time}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  item.status === "completed" 
                    ? "bg-emerald-500/10 text-emerald-400" 
                    : "bg-amber-500/10 text-amber-400"
                }`}>
                  {item.status === "completed" ? "Completed" : "Processing..."}
                </span>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
