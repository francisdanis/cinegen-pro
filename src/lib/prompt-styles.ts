export type VisualStyle = 'cinematic' | 'smartphone' | 'webcam' | 'analog' | 'clean';

interface PromptTemplate {
    base: string;
    negative: string;
    suffix: string;
}

export const PROMPT_STYLES: Record<VisualStyle, PromptTemplate> = {
    smartphone: {
        base: "POV smartphone footage, posted on snapanstagram, vertical video, front camera selfie, casual candid moment, handheld camera shake, authentic user generated content",
        suffix: "high bit rate, phone camera distortion, imperfect lighting, skin texture, 4k",
        negative: "professional studio lighting, tripod, perfect makeup, 3d render, cartoon, illustration, professional movie camera, bokeh"
    },
    webcam: {
        base: "Webcam recording, zoom call aesthetic, looking directly at monitor, slightly low angle, office/bedroom background, screen glow on face",
        suffix: "logitech c920, computer camera, video conference quality, unpolished",
        negative: "professional cinematography, depth of field, studio, 8k, highly detailed, perfect lighting"
    },
    cinematic: {
        base: "Cinematic film shot, professional movie scene, dramatic lighting, shot on ARRI Alexa",
        suffix: "color graded, shallow depth of field, anamorphic lens, 4k, ultra detailed",
        negative: "amateur, grainy, blurry, low quality, phone camera, webcam, text, watermark"
    },
    analog: {
        base: "Vintage analog film, 16mm kodak portra 400, nostalgic vibe, film grain",
        suffix: "soft focus, light leaks, retro aesthetic",
        negative: "digital, sharp, hd, modern, 3d, cgi"
    },
    clean: {
        base: "High quality video, sharp focus, neutral lighting",
        suffix: "4k, clear",
        negative: "blurry, dark, noisy, distorted"
    }
};

/**
 * Enhances a user's basic prompt with a specific visual style.
 * @param userPrompt The raw input from the user (e.g., "A woman talking about crypto")
 * @param style The selected visual style
 * @returns The optimized prompt string
 */
export function enhancePrompt(userPrompt: string, style: VisualStyle = 'smartphone'): string {
    const template = PROMPT_STYLES[style];

    // Clean up user prompt
    const cleanedUserPrompt = userPrompt.trim().replace(/\.$/, "");

    return `${template.base}, ${cleanedUserPrompt}, ${template.suffix}`;
}

/**
 * Returns the negative prompt for a given style to avoid unwanted artifacts.
 */
export function getNegativePrompt(style: VisualStyle = 'smartphone'): string {
    return PROMPT_STYLES[style].negative;
}
