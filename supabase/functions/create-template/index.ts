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
    const formData = await req.formData();
    const videoFile = formData.get('video') as File;
    const thumbnailFile = formData.get('thumbnail') as File | null;
    const name = formData.get('name') as string;
    const category = formData.get('category') as string;
    const gender = formData.get('gender') as string;
    const bodyType = formData.get('body_type') as string;
    const duration = parseInt(formData.get('duration') as string) || 0;
    const trimStart = parseFloat(formData.get('trim_start') as string) || 0;
    const trimEnd = parseFloat(formData.get('trim_end') as string) || duration;

    if (!videoFile || !name || !category || !gender || !bodyType) {
      throw new Error('Missing required fields');
    }

    console.log(`Creating template: ${name}, duration: ${duration}s, trim: ${trimStart}-${trimEnd}, hasThumbnail: ${!!thumbnailFile}`);

    // Helper to getenv or throw
    const getEnv = (key: string) => {
      const val = Deno.env.get(key);
      if (!val) throw new Error(`${key} is not configured`);
      return val;
    };

    // Initialize Supabase client
    const supabaseUrl = getEnv('SUPABASE_URL');
    const supabaseServiceKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Generate unique filename
    const timestamp = Date.now();
    const videoExt = videoFile.name.split('.').pop() || 'mp4';
    const videoPath = `templates/${timestamp}-${name.replace(/\s+/g, '-').toLowerCase()}.${videoExt}`;
    const thumbnailPath = `templates/${timestamp}-${name.replace(/\s+/g, '-').toLowerCase()}-thumb.jpg`;

    // Upload video to storage
    const videoBuffer = await videoFile.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from('generated-videos')
      .upload(videoPath, videoBuffer, {
        contentType: videoFile.type,
        upsert: true,
      });

    if (uploadError) {
      console.error('Video upload error:', uploadError);
      throw new Error(`Failed to upload video: ${uploadError.message}`);
    }

    // Get public URL for video
    const { data: videoUrlData } = supabase.storage
      .from('generated-videos')
      .getPublicUrl(videoPath);

    // Handle thumbnail - either use uploaded one or create placeholder
    let thumbnailUrl = '';

    if (thumbnailFile) {
      // Use the uploaded thumbnail from client-side capture
      console.log('Uploading captured thumbnail...');
      const thumbBuffer = await thumbnailFile.arrayBuffer();
      const { error: thumbError } = await supabase.storage
        .from('generated-videos')
        .upload(thumbnailPath, thumbBuffer, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (!thumbError) {
        const { data: thumbUrlData } = supabase.storage
          .from('generated-videos')
          .getPublicUrl(thumbnailPath);
        thumbnailUrl = thumbUrlData.publicUrl;
        console.log('Thumbnail uploaded successfully');
      } else {
        console.error('Thumbnail upload error:', thumbError);
      }
    }

    // Fallback: Generate placeholder thumbnail if none provided
    if (!thumbnailUrl) {
      console.log('Generating placeholder thumbnail...');
      const placeholderSvg = `
        <svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style="stop-color:#1a1a2e;stop-opacity:1" />
              <stop offset="100%" style="stop-color:#16213e;stop-opacity:1" />
            </linearGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#grad)"/>
          <text x="50%" y="45%" font-family="Arial, sans-serif" font-size="48" fill="#fff" text-anchor="middle">${name}</text>
          <text x="50%" y="55%" font-family="Arial, sans-serif" font-size="24" fill="#888" text-anchor="middle">${category} • ${Math.round(trimEnd - trimStart)}s</text>
          <circle cx="640" cy="400" r="40" fill="rgba(255,255,255,0.2)"/>
          <polygon points="630,380 630,420 660,400" fill="#fff"/>
        </svg>
      `;

      const svgBuffer = new TextEncoder().encode(placeholderSvg);

      const { error: svgError } = await supabase.storage
        .from('generated-videos')
        .upload(thumbnailPath.replace('.jpg', '.svg'), svgBuffer, {
          contentType: 'image/svg+xml',
          upsert: true,
        });

      if (!svgError) {
        const { data: thumbUrlData } = supabase.storage
          .from('generated-videos')
          .getPublicUrl(thumbnailPath.replace('.jpg', '.svg'));
        thumbnailUrl = thumbUrlData.publicUrl;
      }
    }

    // Fallback to video URL if all else fails
    if (!thumbnailUrl) {
      thumbnailUrl = videoUrlData.publicUrl;
    }

    // Calculate actual duration from trim points
    const actualDuration = Math.round(trimEnd - trimStart);

    // Insert template into database
    const { data: template, error: dbError } = await supabase
      .from('templates')
      .insert({
        name,
        category,
        gender,
        body_type: bodyType,
        duration: actualDuration,
        video_url: videoUrlData.publicUrl,
        thumbnail_url: thumbnailUrl || videoUrlData.publicUrl,
        featured: false,
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database insert error:', dbError);
      throw new Error(`Failed to create template: ${dbError.message}`);
    }

    console.log('Template created successfully:', template.id);

    return new Response(
      JSON.stringify({
        success: true,
        template,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Create template error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
