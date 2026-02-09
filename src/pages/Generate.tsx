import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowLeft, 
  ArrowRight, 
  Check, 
  Clock, 
  Mic, 
  Sparkles, 
  Type,
  User,
  Film,
  Play,
  Loader2,
  Bell,
  Eye
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DurationEnforcer } from "@/components/ui/DurationEnforcer";
import { DetailedProgress, ProgressStep } from "@/components/ui/DetailedProgress";
import { MergeAnimation } from "@/components/ui/MergeAnimation";
import { AudioRecorder } from "@/components/ui/AudioRecorder";
import { VoicePreview } from "@/components/ui/VoicePreview";
import { VideoPreviewModal } from "@/components/video/VideoPreviewModal";
import { useAuth } from "@/hooks/useAuth";
import { useGenerationPipeline } from "@/hooks/useGenerationPipeline";
import { useRealtimeGeneration } from "@/hooks/useRealtimeGeneration";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useGenerationTiming } from "@/hooks/useGenerationTiming";
import { 
  fetchPersonas, 
  fetchTemplates, 
  createGeneration,
  uploadAudioFile,
  Persona, 
  Template
} from "@/lib/api";
import { toast } from "sonner";

const generationSteps: ProgressStep[] = [
  { id: 1, label: "Voice Synthesis", icon: "🎙️", description: "Generating speech with your persona's cloned voice...", estimatedSeconds: 8 },
  { id: 2, label: "Face Mapping", icon: "🎭", description: "Swapping face and mapping facial geometry...", estimatedSeconds: 120 },
  { id: 3, label: "Lip Synchronization", icon: "🎬", description: "Matching audio to lip movements...", estimatedSeconds: 90 },
  { id: 4, label: "Final Render", icon: "✨", description: "Encoding and finalizing video output...", estimatedSeconds: 15 },
];

type WizardStep = "persona" | "template" | "script" | "generating" | "complete";

export const Generate = () => {
  const { user } = useAuth();
  const pipeline = useGenerationPipeline();
  const notifications = usePushNotifications();
  const timing = useGenerationTiming();
  const [wizardStep, setWizardStep] = useState<WizardStep>("persona");
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPersona, setSelectedPersona] = useState<Persona | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [inputMode, setInputMode] = useState<"text" | "audio">("text");
  const [scriptText, setScriptText] = useState("");
  const [estimatedDuration, setEstimatedDuration] = useState(0);
  const [recordedAudio, setRecordedAudio] = useState<{ blob: Blob; duration: number } | null>(null);
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [generationStartTime, setGenerationStartTime] = useState<number>(0);
  const [showVideoPreview, setShowVideoPreview] = useState(false);
  
  // Subscribe to realtime updates for the current generation
  const realtimeGeneration = useRealtimeGeneration(generationId);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [personasData, templatesData] = await Promise.all([
        fetchPersonas(),
        fetchTemplates()
      ]);
      setPersonas(personasData);
      setTemplates(templatesData);
    } catch {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  // Estimate duration from text (roughly 150 words per minute)
  useEffect(() => {
    const words = scriptText.trim().split(/\s+/).filter(Boolean).length;
    const duration = (words / 150) * 60;
    setEstimatedDuration(duration);
  }, [scriptText]);

  // Track realtime updates to detect completion/failure
  useEffect(() => {
    if (!realtimeGeneration.generation) return;
    
    const gen = realtimeGeneration.generation;
    
    if (gen.status === 'completed' && gen.output_url && wizardStep === 'generating') {
      setWizardStep('complete');
      toast.success("Video generated successfully!");
      notifications.notifyGenerationComplete(
        selectedPersona?.name || 'Video',
        selectedTemplate?.name || 'Template'
      );
    } else if (gen.status === 'failed' && wizardStep === 'generating') {
      toast.error(gen.error_message || 'Generation failed');
      notifications.notifyGenerationFailed(gen.error_message || 'Unknown error');
      // Stay on generating step to show error, user can cancel/retry
    }
  }, [realtimeGeneration.generation?.status, realtimeGeneration.generation?.output_url, wizardStep, notifications, selectedPersona, selectedTemplate]);

  const canProceedToTemplate = selectedPersona !== null;
  const canProceedToScript = selectedTemplate !== null;
  const canGenerateText = 
    selectedPersona && 
    selectedTemplate && 
    scriptText.trim() && 
    estimatedDuration <= selectedTemplate.duration;
  const canGenerateAudio = 
    selectedPersona && 
    selectedTemplate && 
    recordedAudio && 
    recordedAudio.duration <= selectedTemplate.duration;
  const canGenerate = inputMode === "text" ? canGenerateText : canGenerateAudio;

  const handleStartGeneration = async () => {
    if (!user || !selectedPersona || !selectedTemplate) return;

    setWizardStep("generating");
    setGenerationStartTime(Date.now());

    // Request notification permission
    if (notifications.isSupported && notifications.permission === "default") {
      await notifications.requestPermission();
    }

    try {
      // If using recorded audio, upload it first
      let audioUrl: string | undefined;
      if (inputMode === "audio" && recordedAudio) {
        audioUrl = await uploadAudioFile(
          user.id,
          recordedAudio.blob,
          `${Date.now()}-recording.webm`
        );
      }

      // Create generation record
      const generation = await createGeneration({
        user_id: user.id,
        persona_id: selectedPersona.id,
        template_id: selectedTemplate.id,
        script_text: inputMode === "text" ? scriptText : null,
      });
      
      setGenerationId(generation.id);

      // Start the server-side pipeline
      // This triggers the Edge Function which will process everything
      // The function may timeout, but we track progress via realtime
      pipeline.runPipeline({
        userId: user.id,
        generation,
        persona: selectedPersona,
        template: selectedTemplate,
        scriptText: inputMode === "text" ? scriptText : "",
        preRecordedAudioUrl: audioUrl,
      }).then(() => {
        // Pipeline completed via direct response
        setWizardStep("complete");
        toast.success("Video generated successfully!");
        notifications.notifyGenerationComplete(selectedPersona.name, selectedTemplate.name);
      }).catch((error) => {
        // Pipeline returned an error (may still be processing via realtime)
        const errorMessage = error instanceof Error ? error.message : 'Generation failed';
        // Don't show error toast immediately - let realtime updates determine final status
        console.warn('Pipeline direct response error:', errorMessage);
      });

      // Don't wait for pipeline - we'll track via realtime updates

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Generation failed';
      toast.error(errorMessage);
      notifications.notifyGenerationFailed(errorMessage);
      setWizardStep("script"); // Go back to script step on immediate error
    }
  };

  const handleRecordingComplete = (blob: Blob, duration: number) => {
    setRecordedAudio({ blob, duration });
  };

  const resetWizard = () => {
    setWizardStep("persona");
    setSelectedPersona(null);
    setSelectedTemplate(null);
    setScriptText("");
    setRecordedAudio(null);
    setGenerationId(null);
    pipeline.reset();
  };

  const handleCancelGeneration = () => {
    pipeline.cancel();
    resetWizard();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  const renderStepContent = () => {
    switch (wizardStep) {
      case "persona":
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-2">Select Persona</h2>
              <p className="text-muted-foreground">Choose the face and voice for your video</p>
            </div>

            {personas.length === 0 ? (
              <div className="text-center py-12">
                <User className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-4">No personas yet. Create one first!</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {personas.map((persona) => (
                  <button
                    key={persona.id}
                    onClick={() => setSelectedPersona(persona)}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      selectedPersona?.id === persona.id
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/30 bg-card"
                    }`}
                  >
                    <div className="w-20 h-20 rounded-xl bg-muted flex items-center justify-center mx-auto mb-3 overflow-hidden">
                      {persona.thumbnail_url ? (
                        <img
                          src={persona.thumbnail_url}
                          alt={persona.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-10 h-10 text-muted-foreground" />
                      )}
                    </div>
                    <p className="font-medium text-foreground text-center">{persona.name}</p>
                    {selectedPersona?.id === persona.id && (
                      <div className="mt-2 flex justify-center">
                        <Check className="w-5 h-5 text-primary" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-6">
              <Button
                onClick={() => setWizardStep("template")}
                disabled={!canProceedToTemplate}
                className="btn-primary-glow px-6"
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </motion.div>
        );

      case "template":
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-2">Select Template</h2>
              <p className="text-muted-foreground">Pick a video template that matches your persona</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {templates.map((template) => (
                <div
                  key={template.id}
                  className={`rounded-xl border-2 overflow-hidden transition-all cursor-pointer ${
                    selectedTemplate?.id === template.id
                      ? "border-primary ring-2 ring-primary/30"
                      : "border-border hover:border-primary/30"
                  }`}
                  onClick={() => setSelectedTemplate(template)}
                >
                  <div className="relative aspect-video group">
                    <img
                      src={template.thumbnail_url}
                      alt={template.name}
                      className="w-full h-full object-cover"
                    />
                    {/* Preview button overlay */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTemplate(template);
                        setShowVideoPreview(true);
                      }}
                      className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/90 text-primary-foreground text-sm font-medium">
                        <Eye className="w-4 h-4" />
                        Preview Video
                      </div>
                    </button>
                    <div className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/70 backdrop-blur-sm flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-400" />
                      <span className="text-xs font-medium text-white">{template.duration}s</span>
                    </div>
                    {selectedTemplate?.id === template.id && (
                      <div className="absolute top-2 right-2">
                        <Check className="w-6 h-6 text-primary bg-white rounded-full p-0.5" />
                      </div>
                    )}
                  </div>
                  <div className="p-3 bg-card">
                    <p className="font-medium text-foreground">{template.name}</p>
                    <p className="text-xs text-amber-400 mt-1">
                      ⏱️ Limit: {template.duration}s
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-between pt-6">
              <Button
                variant="ghost"
                onClick={() => setWizardStep("persona")}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <Button
                onClick={() => setWizardStep("script")}
                disabled={!canProceedToScript}
                className="btn-primary-glow px-6"
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </motion.div>
        );

      case "script":
        return (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-2">Create Script</h2>
              <p className="text-muted-foreground">
                Enter text or record audio (max {selectedTemplate?.duration}s)
              </p>
            </div>

            {/* Input Mode Toggle */}
            <div className="flex justify-center gap-4 mb-6">
              <button
                onClick={() => setInputMode("text")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                  inputMode === "text"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <Type className="w-4 h-4" />
                Text to Speech
              </button>
              <button
                onClick={() => setInputMode("audio")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                  inputMode === "audio"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <Mic className="w-4 h-4" />
                Record Audio
              </button>
            </div>

            {/* Input Area */}
            {inputMode === "text" ? (
              <div className="space-y-4">
                <Textarea
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  placeholder="Enter your script here... The AI will synthesize speech from this text using your persona's cloned voice."
                  className="min-h-[200px] bg-muted border-border resize-none"
                />
                
                {/* Voice Preview Button */}
                <div className="flex items-center justify-between">
                  <VoicePreview
                    text={scriptText}
                    voiceId={selectedPersona?.voice_id}
                    disabled={!scriptText.trim()}
                  />
                  <DurationEnforcer
                    currentDuration={estimatedDuration}
                    maxDuration={selectedTemplate?.duration || 30}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <AudioRecorder
                  maxDuration={selectedTemplate?.duration || 30}
                  onRecordingComplete={handleRecordingComplete}
                />
                {recordedAudio && (
                  <div className="flex items-center justify-center gap-2 text-emerald-400 text-sm">
                    <Check className="w-4 h-4" />
                    Audio recorded ({Math.round(recordedAudio.duration)}s)
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between pt-6">
              <Button
                variant="ghost"
                onClick={() => setWizardStep("template")}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <Button
                onClick={handleStartGeneration}
                disabled={!canGenerate}
                className="btn-primary-glow px-8"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Video
              </Button>
            </div>
          </motion.div>
        );

      case "generating":
        return (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-8"
          >
            {/* Background blur template */}
            <div className="absolute inset-0 -z-10 overflow-hidden">
              <img
                src={selectedTemplate?.thumbnail_url}
                alt=""
                className="w-full h-full object-cover opacity-20 blur-3xl scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/60" />
            </div>

            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-2">
                Processing Your Video
              </h2>
              <p className="text-muted-foreground">
                AI is creating your personalized video
              </p>
            </div>

            {/* Merge Animation */}
            <MergeAnimation
              personaImage={selectedPersona?.thumbnail_url || "/placeholder.svg"}
              templateImage={selectedTemplate?.thumbnail_url || "/placeholder.svg"}
            />

            {/* Detailed Progress with Time Estimates */}
            <div className="max-w-2xl mx-auto">
              <DetailedProgress
                steps={generationSteps}
                currentStep={realtimeGeneration.generation?.progress 
                  ? Math.floor(realtimeGeneration.generation.progress / 25)
                  : pipeline.state.step}
                progress={realtimeGeneration.generation?.progress ?? pipeline.state.progress}
                startTime={generationStartTime}
                error={pipeline.state.error}
                historicalEstimates={timing.getStepEstimates}
                hasHistoricalData={timing.hasHistoricalData}
              />
              {realtimeGeneration.isSubscribed && (
                <p className="text-xs text-center text-muted-foreground mt-4 flex items-center justify-center gap-2">
                  🔴 Live updates enabled
                  {timing.hasHistoricalData && (
                    <span className="text-primary">• Estimates based on {timing.dataPoints} past generations</span>
                  )}
                </p>
              )}
            </div>

            {/* Notification Permission Button */}
            {notifications.isSupported && notifications.permission !== "granted" && (
              <div className="text-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={notifications.requestPermission}
                  className="gap-2"
                >
                  <Bell className="w-4 h-4" />
                  Enable notifications
                </Button>
              </div>
            )}

            {/* Cancel Button */}
            <div className="text-center pt-4">
              <Button 
                variant="ghost" 
                className="text-muted-foreground"
                onClick={handleCancelGeneration}
              >
                Cancel Generation
              </Button>
            </div>
          </motion.div>
        );

      case "complete":
        return (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center space-y-6"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.2 }}
              className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto"
            >
              <Check className="w-10 h-10 text-emerald-400" />
            </motion.div>

            <div>
              <h2 className="text-2xl font-bold text-foreground mb-2">
                Video Generated!
              </h2>
              <p className="text-muted-foreground">
                Your AI video is ready to download
              </p>
            </div>

            {/* Preview */}
            <div className="max-w-lg mx-auto">
              <GlassCard>
                <div className="relative aspect-video rounded-lg overflow-hidden mb-4 bg-muted flex items-center justify-center">
                  {pipeline.state.outputUrl ? (
                    <video
                      src={pipeline.state.outputUrl}
                      controls
                      className="w-full h-full object-cover"
                      poster={selectedTemplate?.thumbnail_url}
                    />
                  ) : (
                    <>
                      <img
                        src={selectedTemplate?.thumbnail_url}
                        alt="Generated video"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-background/30 flex items-center justify-center">
                        <button className="w-16 h-16 rounded-full bg-primary flex items-center justify-center glow-primary">
                          <Play className="w-7 h-7 text-primary-foreground ml-1" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground">{selectedTemplate?.name}</p>
                    <p className="text-sm text-muted-foreground">with {selectedPersona?.name}</p>
                  </div>
                  {pipeline.state.outputUrl && (
                    <Button 
                      className="btn-primary-glow"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = pipeline.state.outputUrl!;
                        link.download = `${selectedPersona?.name}-${selectedTemplate?.name}.mp4`;
                        link.click();
                      }}
                    >
                      Download
                    </Button>
                  )}
                </div>
              </GlassCard>
            </div>

            <div className="flex justify-center gap-4 pt-4">
              <Button
                variant="ghost"
                onClick={resetWizard}
              >
                Create Another
              </Button>
            </div>
          </motion.div>
        );
    }
  };

  return (
    <div className="min-h-screen p-8 relative">
      {/* Progress Indicator */}
      {wizardStep !== "generating" && wizardStep !== "complete" && (
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-2">
            {[
              { step: "persona", icon: User, label: "Persona" },
              { step: "template", icon: Film, label: "Template" },
              { step: "script", icon: Type, label: "Script" },
            ].map((item, index) => {
              const Icon = item.icon;
              const isActive = wizardStep === item.step;
              const isPast = 
                (item.step === "persona" && ["template", "script"].includes(wizardStep)) ||
                (item.step === "template" && wizardStep === "script");

              return (
                <div key={item.step} className="flex items-center">
                  <div
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : isPast
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-sm font-medium hidden sm:inline">{item.label}</span>
                  </div>
                  {index < 2 && (
                    <div className={`w-8 h-0.5 mx-1 ${isPast ? "bg-primary" : "bg-border"}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="max-w-4xl mx-auto">
        <AnimatePresence mode="wait">
          {renderStepContent()}
        </AnimatePresence>
      </div>

      {/* Video Preview Modal */}
      <VideoPreviewModal
        template={selectedTemplate}
        open={showVideoPreview}
        onOpenChange={setShowVideoPreview}
      />
    </div>
  );
};
