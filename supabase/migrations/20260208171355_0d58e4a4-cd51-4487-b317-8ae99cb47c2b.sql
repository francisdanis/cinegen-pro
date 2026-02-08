-- Create personas table to store user face/voice identities
CREATE TABLE public.personas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
  body_type TEXT NOT NULL CHECK (body_type IN ('slim', 'average', 'athletic')),
  skin_tone TEXT NOT NULL CHECK (skin_tone IN ('light', 'medium', 'dark')),
  source_type TEXT NOT NULL CHECK (source_type IN ('video', 'youtube', 'photos')),
  thumbnail_url TEXT,
  voice_id TEXT, -- ElevenLabs cloned voice ID
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create templates table for video templates
CREATE TABLE public.templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  duration INTEGER NOT NULL, -- duration in seconds
  thumbnail_url TEXT NOT NULL,
  video_url TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
  body_type TEXT NOT NULL CHECK (body_type IN ('slim', 'average', 'athletic')),
  featured BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create generations table to track video generation jobs
CREATE TABLE public.generations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  persona_id UUID NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES public.templates(id) ON DELETE CASCADE,
  script_text TEXT,
  audio_url TEXT, -- Generated audio from ElevenLabs
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'voice_synthesis', 'face_mapping', 'lip_sync', 'finalizing', 'completed', 'failed')),
  progress INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  output_url TEXT, -- Final generated video URL
  replicate_prediction_id TEXT, -- For polling Replicate status
  synclabs_job_id TEXT, -- For polling Sync Labs status
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for personas (users can only access their own)
CREATE POLICY "Users can view their own personas" 
ON public.personas FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own personas" 
ON public.personas FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own personas" 
ON public.personas FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own personas" 
ON public.personas FOR DELETE 
USING (auth.uid() = user_id);

-- RLS Policies for templates (public read access)
CREATE POLICY "Anyone can view templates" 
ON public.templates FOR SELECT 
USING (true);

-- RLS Policies for generations (users can only access their own)
CREATE POLICY "Users can view their own generations" 
ON public.generations FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own generations" 
ON public.generations FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own generations" 
ON public.generations FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own generations" 
ON public.generations FOR DELETE 
USING (auth.uid() = user_id);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_personas_updated_at
BEFORE UPDATE ON public.personas
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_generations_updated_at
BEFORE UPDATE ON public.generations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage bucket for persona assets and generated videos
INSERT INTO storage.buckets (id, name, public) VALUES ('persona-assets', 'persona-assets', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('generated-videos', 'generated-videos', true);

-- Storage policies for persona-assets
CREATE POLICY "Users can upload their own persona assets" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'persona-assets' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can view their own persona assets" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'persona-assets' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own persona assets" 
ON storage.objects FOR DELETE 
USING (bucket_id = 'persona-assets' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Storage policies for generated-videos
CREATE POLICY "Users can upload their own generated videos" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'generated-videos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can view their own generated videos" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'generated-videos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own generated videos" 
ON storage.objects FOR DELETE 
USING (bucket_id = 'generated-videos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Insert sample templates for demo
INSERT INTO public.templates (name, category, duration, thumbnail_url, video_url, gender, body_type, featured) VALUES
('Business Presenter', 'Corporate', 30, 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=300&fit=crop', 'https://example.com/templates/business-presenter.mp4', 'male', 'average', true),
('News Anchor', 'Media', 45, 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=400&h=300&fit=crop', 'https://example.com/templates/news-anchor.mp4', 'female', 'slim', true),
('Product Demo', 'Marketing', 60, 'https://images.unsplash.com/photo-1556740758-90de374c12ad?w=400&h=300&fit=crop', 'https://example.com/templates/product-demo.mp4', 'male', 'athletic', false),
('Tutorial Guide', 'Education', 90, 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=400&h=300&fit=crop', 'https://example.com/templates/tutorial-guide.mp4', 'female', 'average', false),
('Brand Ambassador', 'Marketing', 25, 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=300&fit=crop', 'https://example.com/templates/brand-ambassador.mp4', 'female', 'slim', true),
('Podcast Host', 'Media', 120, 'https://images.unsplash.com/photo-1589903308904-1010c2294adc?w=400&h=300&fit=crop', 'https://example.com/templates/podcast-host.mp4', 'male', 'average', false);