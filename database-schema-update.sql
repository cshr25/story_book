-- 数据库Schema更新 - 支持异步处理和细粒度状态
-- 在Supabase SQL编辑器中运行此脚本

-- 1. 更新stories表的状态约束，支持更多状态
ALTER TABLE public.stories 
DROP CONSTRAINT IF EXISTS stories_status_check;

ALTER TABLE public.stories
ADD CONSTRAINT stories_status_check 
CHECK (status IN (
  'generating_story',      -- 正在生成故事文本
  'generating_images',     -- 正在生成图片
  'completed',            -- 完成
  'failed'               -- 失败
));

-- 2. 为stories表添加错误信息字段
ALTER TABLE public.stories 
ADD COLUMN IF NOT EXISTS error_message TEXT;

-- 3. 为stories表添加进度信息字段（可选）
ALTER TABLE public.stories 
ADD COLUMN IF NOT EXISTS progress_current INTEGER DEFAULT 0;

ALTER TABLE public.stories 
ADD COLUMN IF NOT EXISTS progress_total INTEGER DEFAULT 6;

-- 4. 为更好的查询性能添加索引
CREATE INDEX IF NOT EXISTS idx_stories_status_updated ON public.stories(status, updated_at DESC);

-- 5. 更新现有记录的状态（如果有的话）
UPDATE public.stories 
SET status = 'failed' 
WHERE status = 'generating';

-- 6. 验证更新
SELECT 'Schema updated successfully! New status options available:' as message
UNION ALL
SELECT '- generating_story: 正在生成故事文本' as message
UNION ALL  
SELECT '- generating_images: 正在生成图片' as message
UNION ALL
SELECT '- completed: 完成' as message
UNION ALL
SELECT '- failed: 失败' as message;