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
  Play
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DurationEnforcer } from "@/components/ui/DurationEnforcer";
import { SmartStepper, Step } from "@/components/ui/SmartStepper";
import { MergeAnimation } from "@/components/ui/MergeAnimation";

interface Persona {
  id: string;
  name: string;
  thumbnail: string;
}

interface Template {
  id: string;
  name: string;
  duration: number;
  thumbnail: string;
}

const mockPersonas: Persona[] = [
  {
    id: "1",
    name: "John Professional",
    thumbnail: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face",
  },
  {
    id: "2",
    name: "Sarah Speaker",
    thumbnail: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=face",
  },
];

const mockTemplates: Template[] = [
  {
    id: "1",
    name: "Business Presenter",
    duration: 30,
    thumbnail: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=300&fit=crop",
  },
  {
    id: "2",
    name: "News Anchor",
    duration: 45,
    thumbnail: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=400&h=300&fit=crop",
  },
  {
    id: "3",
    name: "Product Demo",
    duration: 60,
    thumbnail: "https://images.unsplash.com/photo-1556740758-90de374c12ad?w=400&h=300&fit=crop",
  },
];

const generationSteps: Step[] = [
  { id: 1, label: "Synthesizing Voice Clone", icon: "🎙️", description: "Creating your personalized voice..." },
  { id: 2, label: "Mapping Facial Geometry", icon: "🎭", description: "Analyzing and mapping face points..." },
  { id: 3, label: "Synchronizing Lips", icon: "🎬", description: "Matching audio to lip movements..." },
  { id: 4, label: "Finalizing Render", icon: "✨", description: "Encoding final video output..." },
];

type WizardStep = "persona" | "template" | "script" | "generating" | "complete";

export const Generate = () => {
  const [wizardStep, setWizardStep] = useState<WizardStep>("persona");
  const [selectedPersona, setSelectedPersona] = useState<Persona | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [inputMode, setInputMode] = useState<"text" | "audio">("text");
  const [scriptText, setScriptText] = useState("");
  const [estimatedDuration, setEstimatedDuration] = useState(0);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [currentGenStep, setCurrentGenStep] = useState(0);

  // Estimate duration from text (roughly 150 words per minute)
  useEffect(() => {
    const words = scriptText.trim().split(/\s+/).filter(Boolean).length;
    const duration = (words / 150) * 60;
    setEstimatedDuration(duration);
  }, [scriptText]);

  // Simulate generation progress
  useEffect(() => {
    if (wizardStep === "generating") {
      const interval = setInterval(() => {
        setGenerationProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            setWizardStep("complete");
            return 100;
          }
          const newProgress = prev + 1;
          setCurrentGenStep(Math.floor(newProgress / 25));
          return newProgress;
        });
      }, 100);
      return () => clearInterval(interval);
    }
  }, [wizardStep]);

  const canProceedToTemplate = selectedPersona !== null;
  const canProceedToScript = selectedTemplate !== null;
  const canGenerate = 
    selectedPersona && 
    selectedTemplate && 
    scriptText.trim() && 
    estimatedDuration <= selectedTemplate.duration;

  const handleStartGeneration = () => {
    setGenerationProgress(0);
    setCurrentGenStep(0);
    setWizardStep("generating");
  };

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

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {mockPersonas.map((persona) => (
                <button
                  key={persona.id}
                  onClick={() => setSelectedPersona(persona)}
                  className={`p-4 rounded-xl border-2 transition-all ${
                    selectedPersona?.id === persona.id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/30 bg-card"
                  }`}
                >
                  <img
                    src={persona.thumbnail}
                    alt={persona.name}
                    className="w-20 h-20 rounded-xl object-cover mx-auto mb-3"
                  />
                  <p className="font-medium text-foreground text-center">{persona.name}</p>
                  {selectedPersona?.id === persona.id && (
                    <div className="mt-2 flex justify-center">
                      <Check className="w-5 h-5 text-primary" />
                    </div>
                  )}
                </button>
              ))}
            </div>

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
              {mockTemplates.map((template) => (
                <button
                  key={template.id}
                  onClick={() => setSelectedTemplate(template)}
                  className={`rounded-xl border-2 overflow-hidden transition-all ${
                    selectedTemplate?.id === template.id
                      ? "border-primary ring-2 ring-primary/30"
                      : "border-border hover:border-primary/30"
                  }`}
                >
                  <div className="relative aspect-video">
                    <img
                      src={template.thumbnail}
                      alt={template.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/70 backdrop-blur-sm flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-400" />
                      <span className="text-xs font-medium text-white">{template.duration}s</span>
                    </div>
                  </div>
                  <div className="p-3 bg-card">
                    <p className="font-medium text-foreground">{template.name}</p>
                    <p className="text-xs text-amber-400 mt-1">
                      ⏱️ Limit: {template.duration}s
                    </p>
                  </div>
                </button>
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
                <DurationEnforcer
                  currentDuration={estimatedDuration}
                  maxDuration={selectedTemplate?.duration || 30}
                />
              </div>
            ) : (
              <div className="text-center py-12 border-2 border-dashed border-border rounded-xl">
                <button className="w-16 h-16 rounded-full bg-destructive/20 text-destructive flex items-center justify-center mx-auto mb-4 hover:bg-destructive/30 transition-colors">
                  <Mic className="w-8 h-8" />
                </button>
                <p className="text-muted-foreground">Click to start recording</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Max duration: {selectedTemplate?.duration}s
                </p>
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
                src={selectedTemplate?.thumbnail}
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
              personaImage={selectedPersona?.thumbnail || ""}
              templateImage={selectedTemplate?.thumbnail || ""}
            />

            {/* Smart Stepper */}
            <div className="max-w-3xl mx-auto">
              <SmartStepper
                steps={generationSteps}
                currentStep={currentGenStep}
                progress={generationProgress}
              />
            </div>

            {/* Cancel Button */}
            <div className="text-center pt-4">
              <Button variant="ghost" className="text-muted-foreground">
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
                  <img
                    src={selectedTemplate?.thumbnail}
                    alt="Generated video"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <button className="w-16 h-16 rounded-full bg-primary flex items-center justify-center glow-primary">
                      <Play className="w-7 h-7 text-primary-foreground ml-1" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground">{selectedTemplate?.name}</p>
                    <p className="text-sm text-muted-foreground">with {selectedPersona?.name}</p>
                  </div>
                  <Button className="btn-primary-glow">
                    Download
                  </Button>
                </div>
              </GlassCard>
            </div>

            <div className="flex justify-center gap-4 pt-4">
              <Button
                variant="ghost"
                onClick={() => {
                  setWizardStep("persona");
                  setSelectedPersona(null);
                  setSelectedTemplate(null);
                  setScriptText("");
                  setGenerationProgress(0);
                }}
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
    </div>
  );
};
