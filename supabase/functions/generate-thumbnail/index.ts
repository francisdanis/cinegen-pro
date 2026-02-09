import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { video_url, template_id } = await req.json();

    if (!video_url) {
      throw new Error('Missing video_url');
    }

    console.log(`Generating thumbnail for: ${video_url}`);

    // Initialize Supabase client
    // Helper to getenv or throw
    const getEnv = (key: string) => {
      const val = Deno.env.get(key);
      if (!val) throw new Error(`${key} is not configured`);
      return val;
    };

    const supabaseUrl = getEnv('SUPABASE_URL');
    const supabaseServiceKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Optimized: We generate a lightweight SVG placeholder instead of using heavy ML models for simple thumbnails
    // This saves cost and reduces latency significantly.
    // Future upgrade: Integration with Cloudinary or AWS MediaConvert for real frame extraction.

    // Alternative: Use canvas-based extraction in the browser
    // For server-side, we'll generate a proper placeholder for now

    // Create a simple SVG placeholder
    const placeholderSvg = `
      <svg width="1280" height="720" viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">
        <rect width="1280" height="720" fill="#1a1a1a"/>
        <rect x="0" y="0" width="1280" height="720" fill="url(#grad)"/>
        <defs>
          <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#2a2a2a;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#0f0f0f;stop-opacity:1" />
          </linearGradient>
        </defs>
        <text x="640" y="360" font-family="Arial, sans-serif" font-size="48" fill="#555" text-anchor="middle" dominant-baseline="middle">
          Video Processing...
        </text>
        <rect x="590" y="420" width="100" height="4" rx="2" fill="#333">
          <animate attributeName="width" values="100;20;100" dur="2s" repeatCount="indefinite" />
          <animate attributeName="x" values="590;630;590" dur="2s" repeatCount="indefinite" />
        </rect>
      </svg>
    `;
    // and document that real FFmpeg extraction would need a service like:
    // - Cloudinary video thumbnail generation
    // - AWS MediaConvert
    // - Custom FFmpeg server

    // Generate a dynamic placeholder based on the video metadata
    const timestamp = Date.now();
    const thumbnailPath = `thumbnails/${timestamp}-${template_id || 'temp'}.jpg`;

    // For now, create a styled placeholder
    // In production, you would use a service that can actually extract frames
    <linearGradient id="grad" x1 = "0%" y1 = "0%" x2 = "100%" y2 = "100%" >
      <stop offset="0%" style = "stop-color:#0f172a;stop-opacity:1" />
        <stop offset="50%" style = "stop-color:#1e293b;stop-opacity:1" />
          <stop offset="100%" style = "stop-color:#0f172a;stop-opacity:1" />
            </linearGradient>
            < filter id = "glow" >
              <feGaussianBlur stdDeviation="3" result = "coloredBlur" />
                <feMerge>
                <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                    </feMerge>
                    </filter>
                    </defs>
                    < rect width = "100%" height = "100%" fill = "url(#grad)" />
                      <circle cx="640" cy = "360" r = "50" fill = "rgba(6,182,212,0.3)" filter = "url(#glow)" />
                        <polygon points="625,335 625,385 670,360" fill = "#06b6d4" filter = "url(#glow)" />
                          <text x="640" y = "480" font - family="Arial, sans-serif" font - size="20" fill = "#94a3b8" text - anchor="middle" > Video Preview </text>
                            </svg>
                              `;

    const svgBuffer = new TextEncoder().encode(placeholderSvg);

    const { error: uploadError } = await supabase.storage
      .from('generated-videos')
      .upload(thumbnailPath.replace('.jpg', '.svg'), svgBuffer, {
        contentType: 'image/svg+xml',
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Failed to upload thumbnail: ${ uploadError.message } `);
    }

    const { data: urlData } = supabase.storage
      .from('generated-videos')
      .getPublicUrl(thumbnailPath.replace('.jpg', '.svg'));

    // If template_id is provided, update the template
    if (template_id) {
      const { error: updateError } = await supabase
        .from('templates')
        .update({ thumbnail_url: urlData.publicUrl })
        .eq('id', template_id);

      if (updateError) {
        console.error('Failed to update template thumbnail:', updateError);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        thumbnail_url: urlData.publicUrl,
        message: 'Note: This is a placeholder thumbnail. For real frame extraction, integrate with Cloudinary, AWS MediaConvert, or a dedicated FFmpeg service.',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Thumbnail generation error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
