import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, 
  Upload, 
  Video, 
  Image as ImageIcon, 
  Link2, 
  User, 
  Trash2,
  Check,
  X,
  Loader2,
  Mic,
  Volume2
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
import { useAuth } from "@/hooks/useAuth";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { fetchPersonas, createPersona, deletePersona, uploadPersonaAsset, cloneVoice, denoiseAudio, Persona } from "@/lib/api";
import { toast } from "sonner";

type InputSource = "video" | "youtube" | "photos";

export const Personas = () => {
  const { user } = useAuth();
  const audioRecorder = useAudioRecorder();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [inputSource, setInputSource] = useState<InputSource | null>(null);
  const [creating, setCreating] = useState(false);
  const [cloningVoice, setCloningVoice] = useState(false);
  const [denoising, setDenoising] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [gender, setGender] = useState("");
  const [bodyType, setBodyType] = useState("");
  const [skinTone, setSkinTone] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [voiceAudioFile, setVoiceAudioFile] = useState<File | null>(null);
  const [voiceId, setVoiceId] = useState<string | null>(null);

  useEffect(() => {
    loadPersonas();
  }, []);

  const loadPersonas = async () => {
    try {
      const data = await fetchPersonas();
      setPersonas(data);
    } catch (error) {
      toast.error("Failed to load personas");
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePersona = async (id: string) => {
    try {
      await deletePersona(id);
      setPersonas(personas.filter((p) => p.id !== id));
      toast.success("Persona deleted");
    } catch (error) {
      toast.error("Failed to delete persona");
    }
  };

  const handleCreatePersona = async () => {
    if (!user || !inputSource || !name || !gender || !bodyType || !skinTone) {
      toast.error("Please fill all fields");
      return;
    }

    setCreating(true);
    try {
      let thumbnailUrl = null;

      if (thumbnailFile) {
        thumbnailUrl = await uploadPersonaAsset(
          user.id,
          thumbnailFile,
          `${Date.now()}-${thumbnailFile.name}`
        );
      }

      const newPersona = await createPersona({
        user_id: user.id,
        name,
        gender,
        body_type: bodyType,
        skin_tone: skinTone,
        source_type: inputSource,
        thumbnail_url: thumbnailUrl,
        voice_id: voiceId,
      });

      setPersonas([newPersona, ...personas]);
      toast.success("Persona created successfully!");
      resetForm();
      setShowCreateModal(false);
    } catch (error) {
      toast.error("Failed to create persona");
    } finally {
      setCreating(false);
    }
  };

  const handleVoiceClone = async (withDenoise: boolean = false) => {
    if (!voiceAudioFile || !name) {
      toast.error("Please provide a name and voice sample");
      return;
    }

    setCloningVoice(true);
    try {
      let audioToClone: File = voiceAudioFile;

      // Optionally denoise the audio first
      if (withDenoise) {
        setDenoising(true);
        toast.info("Denoising audio...");
        const denoisedBlob = await denoiseAudio(voiceAudioFile);
        audioToClone = new File([denoisedBlob], voiceAudioFile.name.replace(/\.[^.]+$/, '.mp3'), {
          type: 'audio/mpeg',
        });
        setDenoising(false);
        toast.success("Audio denoised!");
      }

      const result = await cloneVoice(audioToClone, name);
      setVoiceId(result.voice_id);
      toast.success("Voice cloned successfully!");
    } catch (error) {
      setDenoising(false);
      const message = error instanceof Error ? error.message : "Voice cloning failed";
      toast.error(message);
    } finally {
      setCloningVoice(false);
    }
  };

  const handleRecordedVoice = async (withDenoise: boolean = false) => {
    if (!audioRecorder.audioBlob || !name) {
      toast.error("Please provide a name and record a voice sample");
      return;
    }

    setCloningVoice(true);
    try {
      // Convert blob to file
      let audioFile = new File([audioRecorder.audioBlob], `${name}-voice.webm`, {
        type: 'audio/webm',
      });

      // Optionally denoise the audio first
      if (withDenoise) {
        setDenoising(true);
        toast.info("Denoising audio...");
        const denoisedBlob = await denoiseAudio(audioFile);
        audioFile = new File([denoisedBlob], `${name}-voice.mp3`, {
          type: 'audio/mpeg',
        });
        setDenoising(false);
        toast.success("Audio denoised!");
      }

      const result = await cloneVoice(audioFile, name);
      setVoiceId(result.voice_id);
      audioRecorder.clearRecording();
      toast.success("Voice cloned successfully!");
    } catch (error) {
      setDenoising(false);
      const message = error instanceof Error ? error.message : "Voice cloning failed";
      toast.error(message);
    } finally {
      setCloningVoice(false);
    }
  };

  const resetForm = () => {
    setName("");
    setGender("");
    setBodyType("");
    setSkinTone("");
    setInputSource(null);
    setThumbnailFile(null);
    setVoiceAudioFile(null);
    setVoiceId(null);
    audioRecorder.clearRecording();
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
                    <div className="w-16 h-16 rounded-xl bg-muted flex items-center justify-center overflow-hidden border-2 border-primary/20">
                      {persona.thumbnail_url ? (
                        <img
                          src={persona.thumbnail_url}
                          alt={persona.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-8 h-8 text-muted-foreground" />
                      )}
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-card flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground">{persona.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {persona.gender} • {persona.body_type}
                    </p>
                  </div>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className="px-2 py-1 rounded-md bg-primary/10 text-primary text-xs">
                    {persona.gender}
                  </span>
                  <span className="px-2 py-1 rounded-md bg-muted text-muted-foreground text-xs">
                    {persona.body_type}
                  </span>
                  <span className="px-2 py-1 rounded-md bg-muted text-muted-foreground text-xs">
                    {persona.skin_tone}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-4 border-t border-border">
                  <span className="text-xs text-muted-foreground">
                    {new Date(persona.created_at).toLocaleDateString()}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-destructive hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => handleDeletePersona(persona.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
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
      <Dialog open={showCreateModal} onOpenChange={(open) => {
        setShowCreateModal(open);
        if (!open) resetForm();
      }}>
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
                <label className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary/50 transition-colors cursor-pointer block">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setThumbnailFile(e.target.files?.[0] || null)}
                  />
                  <Upload className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <p className="font-medium text-foreground mb-1">
                    {thumbnailFile ? thumbnailFile.name : "Drop file here or click to upload"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {inputSource === "video" && "MP4, MOV, WebM up to 500MB"}
                    {inputSource === "youtube" && "Or paste YouTube URL below"}
                    {inputSource === "photos" && "JPG, PNG - 3-10 photos recommended"}
                  </p>
                </label>

                {/* Persona Details */}
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">Persona Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g., John Professional"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 bg-muted border-border"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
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
                    <div>
                      <Label>Skin Tone</Label>
                      <Select value={skinTone} onValueChange={setSkinTone}>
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

                {/* Voice Cloning Section */}
                <div className="space-y-4 pt-4 border-t border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="flex items-center gap-2">
                        <Mic className="w-4 h-4 text-primary" />
                        Voice Cloning (Optional)
                      </Label>
                      <p className="text-xs text-muted-foreground mt-1">
                        Upload or record 10-30 seconds of clear speech
                      </p>
                    </div>
                    {voiceId && (
                      <div className="flex items-center gap-2 text-emerald-400 text-sm">
                        <Check className="w-4 h-4" />
                        Voice cloned
                      </div>
                    )}
                  </div>

                  {!voiceId ? (
                    <div className="grid grid-cols-2 gap-4">
                      {/* Upload Audio */}
                      <label className="border-2 border-dashed border-border rounded-xl p-4 text-center hover:border-primary/50 transition-colors cursor-pointer block">
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => setVoiceAudioFile(e.target.files?.[0] || null)}
                        />
                        <Upload className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                        <p className="text-sm font-medium text-foreground">
                          {voiceAudioFile ? voiceAudioFile.name : "Upload Audio"}
                        </p>
                        <p className="text-xs text-muted-foreground">MP3, WAV, M4A</p>
                      </label>

                      {/* Record Audio */}
                      <div className="border-2 border-dashed border-border rounded-xl p-4 text-center">
                        {audioRecorder.isRecording ? (
                          <div className="space-y-2">
                            <div className="flex items-center justify-center gap-1">
                              {[...Array(3)].map((_, i) => (
                                <motion.div
                                  key={i}
                                  className="w-1 bg-destructive rounded-full"
                                  animate={{ height: [8, 20, 8] }}
                                  transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.1 }}
                                />
                              ))}
                            </div>
                            <p className="text-sm font-mono">{Math.floor(audioRecorder.duration)}s</p>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={audioRecorder.stopRecording}
                            >
                              Stop
                            </Button>
                          </div>
                        ) : audioRecorder.audioUrl ? (
                          <div className="space-y-2">
                            <audio src={audioRecorder.audioUrl} controls className="w-full h-8" />
                            <div className="flex justify-center gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={audioRecorder.clearRecording}
                              >
                                Clear
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={audioRecorder.startRecording}
                            className="w-full h-full flex flex-col items-center justify-center gap-2"
                          >
                            <Mic className="w-8 h-8 text-muted-foreground" />
                            <p className="text-sm font-medium text-foreground">Record Voice</p>
                            <p className="text-xs text-muted-foreground">Click to start</p>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 p-4 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                      <Volume2 className="w-5 h-5 text-emerald-400" />
                      <p className="text-sm text-foreground">Voice successfully cloned!</p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ml-auto"
                        onClick={() => {
                          setVoiceId(null);
                          setVoiceAudioFile(null);
                          audioRecorder.clearRecording();
                        }}
                      >
                        Change
                      </Button>
                    </div>
                  )}

                  {/* Clone Voice Buttons */}
                  {!voiceId && (voiceAudioFile || audioRecorder.audioBlob) && (
                    <div className="flex gap-2">
                      <Button
                        onClick={() => voiceAudioFile ? handleVoiceClone(false) : handleRecordedVoice(false)}
                        disabled={cloningVoice || !name}
                        className="flex-1"
                        variant="outline"
                      >
                        {cloningVoice && !denoising ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Cloning...
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4 mr-2" />
                            Clone Voice
                          </>
                        )}
                      </Button>
                      <Button
                        onClick={() => voiceAudioFile ? handleVoiceClone(true) : handleRecordedVoice(true)}
                        disabled={cloningVoice || !name}
                        className="flex-1 btn-primary-glow"
                      >
                        {denoising ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Denoising...
                          </>
                        ) : cloningVoice ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Cloning...
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-4 h-4 mr-2" />
                            Denoise & Clone
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>

                {/* Submit */}
                <div className="flex justify-end gap-3 pt-4">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setShowCreateModal(false);
                      resetForm();
                    }}
                  >
                    Cancel
                  </Button>
                  <Button 
                    className="btn-primary-glow px-6"
                    onClick={handleCreatePersona}
                    disabled={creating || cloningVoice || !name || !gender || !bodyType || !skinTone}
                  >
                    {creating ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <User className="w-4 h-4 mr-2" />
                        Create Persona
                      </>
                    )}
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
