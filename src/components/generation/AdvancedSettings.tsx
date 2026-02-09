import { VideoSettings } from "@/lib/api";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { Settings2, Mic, User, Music, Eye } from "lucide-react";

interface AdvancedSettingsProps {
    settings: VideoSettings;
    onSettingsChange: (settings: VideoSettings) => void;
}

export const AdvancedSettings = ({ settings, onSettingsChange }: AdvancedSettingsProps) => {
    const updateSetting = (key: keyof VideoSettings, value: any) => {
        onSettingsChange({
            ...settings,
            [key]: value,
        });
    };

    return (
        <Accordion type="single" collapsible className="w-full border rounded-lg bg-card/50">
            <AccordionItem value="advanced-settings" className="border-none">
                <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-2 text-sm font-medium">
                        <Settings2 className="w-4 h-4 text-primary" />
                        <span>Advanced Settings</span>
                        <span className="text-xs text-muted-foreground ml-2 font-normal">
                            (Voice stability, Face enhancement, Lip sync)
                        </span>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-4 pt-2 space-y-6">

                    {/* Visual Style Selector */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground/80">
                            <Eye className="w-4 h-4" />
                            Visual Style (Smart Prompts)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {['smartphone', 'webcam', 'cinematic', 'analog', 'clean'].map((style) => (
                                <div
                                    key={style}
                                    onClick={() => updateSetting('visual_style', style)}
                                    className={`cursor-pointer rounded-md p-2 border text-xs text-center transition-all ${settings.visual_style === style
                                        ? 'bg-primary/10 border-primary font-medium text-primary'
                                        : 'bg-background border-border hover:bg-muted'
                                        }`}
                                >
                                    {style.charAt(0).toUpperCase() + style.slice(1)}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Voice Settings */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground/80">
                            <Mic className="w-4 h-4" />
                            Voice & Audio Environment
                        </div>

                        <div className="space-y-3 pl-2 border-l-2 border-muted">

                            {/* Ambience Selector */}
                            <div className="space-y-2">
                                <Label className="text-xs">Background Ambience</Label>
                                <select
                                    className="w-full text-xs bg-background border rounded-md p-1.5"
                                    value={settings.ambience_type || 'none'}
                                    onChange={(e) => updateSetting('ambience_type', e.target.value)}
                                >
                                    <option value="none">None (Studio Silence)</option>
                                    <option value="office_busy">Busy Office</option>
                                    <option value="cafe_noise">Cafe / Restaurant</option>
                                    <option value="airport_terminal">Airport Terminal</option>
                                    <option value="street_city">City Street</option>
                                    <option value="home_kitchen">Home / Kitchen</option>
                                </select>
                            </div>

                            {/* Audio Filter Selector */}
                            <div className="space-y-2">
                                <Label className="text-xs">Microphone Quality</Label>
                                <select
                                    className="w-full text-xs bg-background border rounded-md p-1.5"
                                    value={settings.audio_filter || 'clean'}
                                    onChange={(e) => updateSetting('audio_filter', e.target.value)}
                                >
                                    <option value="clean">Studio Quality (Clean)</option>
                                    <option value="phone_call">Phone Call (Compressed)</option>
                                    <option value="webcam_mic">Webcam / Laptop Mic</option>
                                    <option value="meeting_room">Meeting Room (Echo)</option>
                                </select>
                            </div>

                            <div className="space-y-2 pt-2 border-t border-border/50">
                                <div className="flex justify-between">
                                    <Label className="text-xs">Stability ({Math.round((settings.voice_stability || 0.5) * 100)}%)</Label>
                                    <span className="text-xs text-muted-foreground">Variable vs. Stable</span>
                                </div>
                                <Slider
                                    value={[settings.voice_stability || 0.5]}
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    onValueChange={([val]) => updateSetting('voice_stability', val)}
                                />
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between">
                                    <Label className="text-xs">Similiarity ({Math.round((settings.voice_similarity || 0.75) * 100)}%)</Label>
                                    <span className="text-xs text-muted-foreground">Original vs. Consistent</span>
                                </div>
                                <Slider
                                    value={[settings.voice_similarity || 0.75]}
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    onValueChange={([val]) => updateSetting('voice_similarity', val)}
                                />
                            </div>

                            <div className="flex items-center justify-between pt-1">
                                <Label className="text-xs">Speaker Boost</Label>
                                <Switch
                                    checked={settings.use_speaker_boost ?? true}
                                    onCheckedChange={(val) => updateSetting('use_speaker_boost', val)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Video Quality */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground/80">
                            <User className="w-4 h-4" />
                            Video Quality
                        </div>

                        <div className="space-y-3 pl-2 border-l-2 border-muted">
                            <div className="space-y-2">
                                <div className="flex justify-between">
                                    <Label className="text-xs">Face Enhancer ({Math.round((settings.face_enhancer || 0.2) * 100)}%)</Label>
                                    <span className="text-xs text-muted-foreground">None vs. Strong</span>
                                </div>
                                <Slider
                                    value={[settings.face_enhancer || 0.2]}
                                    min={0}
                                    max={1}
                                    step={0.1}
                                    onValueChange={([val]) => updateSetting('face_enhancer', val)}
                                />
                                <p className="text-[10px] text-muted-foreground">
                                    Higher values may look artificial but cleaner.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Lip Sync */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground/80">
                            <Music className="w-4 h-4" />
                            Lip Synchronization
                        </div>

                        <div className="space-y-3 pl-2 border-l-2 border-muted">
                            <div className="space-y-2">
                                <div className="flex justify-between">
                                    <Label className="text-xs">Chin Padding ({settings.lip_sync_pads?.[1] || 10}px)</Label>
                                    <span className="text-xs text-muted-foreground">Fix cropped mouths</span>
                                </div>
                                <Slider
                                    value={[settings.lip_sync_pads?.[1] || 10]}
                                    min={0}
                                    max={50}
                                    step={1}
                                    onValueChange={([val]) => updateSetting('lip_sync_pads', [0, val, 0, 0])}
                                />
                            </div>
                        </div>
                    </div>

                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
};
