import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Loader2, Sparkles, Video, Save } from "lucide-react";
import { toast } from "sonner";
import { generateSourceVideo, createTemplate } from "@/lib/api";

interface TemplateGeneratorProps {
    userId: string;
    onTemplateCreated: () => void;
}

export const TemplateGenerator = ({ userId, onTemplateCreated }: TemplateGeneratorProps) => {
    const [isOpen, setIsOpen] = useState(false);
    const [prompt, setPrompt] = useState("");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<{ video_url: string; thumbnail_url: string } | null>(null);
    const [saving, setSaving] = useState(false);
    const [templateName, setTemplateName] = useState("");

    const handleGenerate = async () => {
        if (!prompt.trim()) return;

        setLoading(true);
        setResult(null);
        const toastId = toast.loading("Generating template (this takes ~1-2 mins)...");

        try {
            const data = await generateSourceVideo(prompt);
            setResult(data);
            toast.success("Template generated!", { id: toastId });
        } catch (error) {
            console.error(error);
            toast.error("Generation failed. Please try again.", { id: toastId });
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!result || !templateName.trim()) return;

        setSaving(true);
        const toastId = toast.loading("Saving template...");

        try {
            // Fetch the video blob to upload it properly via existing API
            const response = await fetch(result.video_url);
            const blob = await response.blob();
            const file = new File([blob], `${templateName.replace(/\s+/g, '_')}.mp4`, { type: 'video/mp4' });

            // Create thumbnail blob if available (optional optimization, api handles it)
            let thumbBlob = null;
            if (result.thumbnail_url) {
                const thumbRes = await fetch(result.thumbnail_url);
                thumbBlob = await thumbRes.blob();
            }

            await createTemplate(
                userId,
                file,
                templateName,
                'ai_generated',
                'neutral',
                'average',
                3, // duration (SVD is short)
                0,
                3,
                thumbBlob
            );

            toast.success("Template saved to library!", { id: toastId });
            onTemplateCreated();
            setIsOpen(false);

            // Reset state
            setPrompt("");
            setTemplateName("");
            setResult(null);

        } catch (error) {
            console.error(error);
            toast.error("Failed to save template", { id: toastId });
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="gap-2 border-dashed">
                    <Sparkles className="w-4 h-4 text-purple-500" />
                    Generate New Template
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>AI Template Generator</DialogTitle>
                </DialogHeader>

                <div className="space-y-4 py-4">
                    <div className="space-y-2">
                        <Label>Describe the scene</Label>
                        <Textarea
                            placeholder="e.g. A professional woman in a modern office, looking at the camera, nodding slightly, natural lighting, webcam style."
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            className="min-h-[100px]"
                        />
                        <p className="text-[11px] text-muted-foreground">
                            Tip: Mention "webcam view", "looking at camera", and "natural lighting" for best results.
                        </p>
                    </div>

                    {result && (
                        <div className="space-y-2 border rounded-lg p-2 bg-muted/50">
                            <Label>Preview</Label>
                            <div className="aspect-video rounded-md overflow-hidden bg-black relative">
                                <video
                                    src={result.video_url}
                                    autoPlay
                                    loop
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover"
                                />
                            </div>

                            <div className="pt-2 space-y-2">
                                <Label>Template Name</Label>
                                <div className="flex gap-2">
                                    <input
                                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                                        placeholder="My AI Template"
                                        value={templateName}
                                        onChange={(e) => setTemplateName(e.target.value)}
                                    />
                                    <Button onClick={handleSave} disabled={saving || !templateName.trim()}>
                                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    {!result && (
                        <Button
                            onClick={handleGenerate}
                            className="w-full"
                            disabled={loading || !prompt.trim()}
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Generating Video (may take 2m)...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-4 h-4 mr-2" />
                                    Generate with AI
                                </>
                            )}
                        </Button>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};
