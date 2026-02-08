import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, 
  Upload, 
  Video, 
  Image as ImageIcon, 
  Link2, 
  User, 
  Trash2,
  Edit,
  Check,
  X
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Persona {
  id: string;
  name: string;
  gender: string;
  bodyType: string;
  skinTone: string;
  thumbnail: string;
  createdAt: string;
}

const mockPersonas: Persona[] = [
  {
    id: "1",
    name: "John Professional",
    gender: "male",
    bodyType: "average",
    skinTone: "light",
    thumbnail: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face",
    createdAt: "2024-01-15",
  },
  {
    id: "2",
    name: "Sarah Speaker",
    gender: "female",
    bodyType: "slim",
    skinTone: "medium",
    thumbnail: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=face",
    createdAt: "2024-01-14",
  },
];

type InputSource = "video" | "youtube" | "photos";

export const Personas = () => {
  const [personas, setPersonas] = useState<Persona[]>(mockPersonas);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [inputSource, setInputSource] = useState<InputSource | null>(null);

  const handleDeletePersona = (id: string) => {
    setPersonas(personas.filter((p) => p.id !== id));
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
          <h1 className="text-3xl font-bold text-foreground">Personas</h1>
          <p className="text-muted-foreground mt-1">Manage your face & voice identities</p>
        </div>
        <Button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary-glow px-6 py-3 rounded-xl flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Create Persona
        </Button>
      </motion.div>

      {/* Personas Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence>
          {personas.map((persona, index) => (
            <motion.div
              key={persona.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ delay: index * 0.1 }}
            >
              <GlassCard className="relative group">
                {/* Thumbnail */}
                <div className="flex items-center gap-4 mb-4">
                  <div className="relative">
                    <img
                      src={persona.thumbnail}
                      alt={persona.name}
                      className="w-16 h-16 rounded-xl object-cover border-2 border-primary/20"
                    />
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-card flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground">{persona.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {persona.gender} • {persona.bodyType}
                    </p>
                  </div>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className="px-2 py-1 rounded-md bg-primary/10 text-primary text-xs">
                    {persona.gender}
                  </span>
                  <span className="px-2 py-1 rounded-md bg-muted text-muted-foreground text-xs">
                    {persona.bodyType}
                  </span>
                  <span className="px-2 py-1 rounded-md bg-muted text-muted-foreground text-xs">
                    {persona.skinTone}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-4 border-t border-border">
                  <span className="text-xs text-muted-foreground">
                    Created {persona.createdAt}
                  </span>
                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                      onClick={() => handleDeletePersona(persona.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </GlassCard>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Empty State / Add New */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <button
            onClick={() => setShowCreateModal(true)}
            className="w-full h-full min-h-[200px] rounded-xl border-2 border-dashed border-border hover:border-primary/50 transition-colors flex flex-col items-center justify-center gap-3 text-muted-foreground hover:text-foreground"
          >
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
              <Plus className="w-6 h-6" />
            </div>
            <span className="font-medium">Add New Persona</span>
          </button>
        </motion.div>
      </div>

      {/* Create Persona Modal */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="max-w-2xl bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Create New Persona</DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Source Selection */}
            {!inputSource ? (
              <div className="space-y-4">
                <Label>Choose Input Source</Label>
                <div className="grid grid-cols-3 gap-4">
                  <button
                    onClick={() => setInputSource("video")}
                    className="p-6 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all flex flex-col items-center gap-3"
                  >
                    <Video className="w-8 h-8 text-primary" />
                    <span className="font-medium">Video File</span>
                    <span className="text-xs text-muted-foreground text-center">
                      Best quality
                    </span>
                  </button>
                  <button
                    onClick={() => setInputSource("youtube")}
                    className="p-6 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all flex flex-col items-center gap-3"
                  >
                    <Link2 className="w-8 h-8 text-amber-400" />
                    <span className="font-medium">YouTube Link</span>
                    <span className="text-xs text-muted-foreground text-center">
                      Quick import
                    </span>
                  </button>
                  <button
                    onClick={() => setInputSource("photos")}
                    className="p-6 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all flex flex-col items-center gap-3"
                  >
                    <ImageIcon className="w-8 h-8 text-emerald-400" />
                    <span className="font-medium">Photos</span>
                    <span className="text-xs text-muted-foreground text-center">
                      Multiple angles
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Back button */}
                <button
                  onClick={() => setInputSource(null)}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                  Change source
                </button>

                {/* Upload Area */}
                <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer">
                  <Upload className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <p className="font-medium text-foreground mb-1">
                    {inputSource === "video" && "Drop video file here"}
                    {inputSource === "youtube" && "Paste YouTube URL"}
                    {inputSource === "photos" && "Drop photos here"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {inputSource === "video" && "MP4, MOV, WebM up to 500MB"}
                    {inputSource === "youtube" && "Any public YouTube video"}
                    {inputSource === "photos" && "JPG, PNG - 3-10 photos recommended"}
                  </p>
                </div>

                {/* Persona Details */}
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">Persona Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g., John Professional"
                      className="mt-1.5 bg-muted border-border"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label>Gender</Label>
                      <Select>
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
                      <Select>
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
                    <div>
                      <Label>Skin Tone</Label>
                      <Select>
                        <SelectTrigger className="mt-1.5 bg-muted border-border">
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="light">Light</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="dark">Dark</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Submit */}
                <div className="flex justify-end gap-3 pt-4">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setShowCreateModal(false);
                      setInputSource(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button className="btn-primary-glow px-6">
                    <User className="w-4 h-4 mr-2" />
                    Create Persona
                  </Button>
                </div>
              </motion.div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
