-- 童话故事生成器数据库结构

-- 创建故事表
CREATE TABLE IF NOT EXISTS public.stories (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    character_name TEXT NOT NULL,
    character_age INTEGER NOT NULL CHECK (character_age >= 3 AND character_age <= 15),
    character_gender TEXT NOT NULL CHECK (character_gender IN ('male', 'female', 'other')),
    companion_type TEXT NOT NULL,
    plot_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'generating' CHECK (status IN ('generating', 'completed', 'failed')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 创建故事页面表
CREATE TABLE IF NOT EXISTS public.story_pages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
    page_number INTEGER NOT NULL,
    text TEXT NOT NULL,
    image_prompt TEXT NOT NULL,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(story_id, page_number)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_stories_created_at ON public.stories(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stories_status ON public.stories(status);
CREATE INDEX IF NOT EXISTS idx_story_pages_story_id ON public.story_pages(story_id);
CREATE INDEX IF NOT EXISTS idx_story_pages_page_number ON public.story_pages(story_id, page_number);

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_stories_updated_at BEFORE UPDATE ON public.stories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_story_pages_updated_at BEFORE UPDATE ON public.story_pages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 启用行级安全策略 (RLS)
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_pages ENABLE ROW LEVEL SECURITY;

-- 创建安全策略（允许所有操作，适合demo环境）
CREATE POLICY "Allow all operations on stories" ON public.stories FOR ALL USING (true);
CREATE POLICY "Allow all operations on story_pages" ON public.story_pages FOR ALL USING (true);

-- 创建存储桶（通过SQL函数）
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'story-images',
    'story-images',
    true,
    10485760,  -- 10MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
) ON CONFLICT (id) DO NOTHING;

-- 存储桶策略
CREATE POLICY "Allow public read access" ON storage.objects
    FOR SELECT USING (bucket_id = 'story-images');

CREATE POLICY "Allow public upload" ON storage.objects
    FOR INSERT WITH CHECK (bucket_id = 'story-images');

CREATE POLICY "Allow public update" ON storage.objects
    FOR UPDATE USING (bucket_id = 'story-images');

CREATE POLICY "Allow public delete" ON storage.objects
    FOR DELETE USING (bucket_id = 'story-images');