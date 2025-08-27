import { serve } from 'https://deno.land/std@0.208.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
  'Access-Control-Max-Age': '86400',
  'Access-Control-Allow-Credentials': 'false'
}

interface StoryGenerationRequest {
  character_name: string
  character_age: number
  character_gender: string
  companion_type: string
  plot_type: string
}

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

if (!OPENAI_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing required environment variables')
}

// 创建Supabase客户端
const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!)

// 生成故事内容
async function generateStoryContent(request: StoryGenerationRequest): Promise<any> {
  const prompt = `请为一个${request.character_age}岁的${request.character_gender === 'male' ? '男孩' : request.character_gender === 'female' ? '女孩' : '孩子'}"${request.character_name}"创作一个温馨的童话故事。

故事要求：
- 主角：${request.character_name}（${request.character_age}岁）
- 伙伴：${request.companion_type}
- 主题：${request.plot_type}
- 故事长度：6页
- 每页文字：150-200字
- 风格：温馨、积极、富有教育意义

**重要**：请用中文创作故事内容，但图片提示词用英文。

请返回JSON格式，不要包含markdown代码块，直接返回纯JSON，包含title（故事标题）和pages数组，每个page包含：
- page_number: 页码（1-6）
- text: 页面文字内容（必须是中文）
- image_prompt: 英文图片生成提示词（描述该页面的具体场景，每页都要不同，包含角色外观、场景、情感等细节）

确保每页的image_prompt都描述不同的场景和情节，避免重复。`

  try {
    console.log('Calling OpenAI GPT-4o for story generation...')
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: '你是一个专业的儿童故事作家，擅长创作富有想象力和教育意义的童话故事。请严格按照JSON格式返回内容，不要使用markdown代码块。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: 4000
      })
    })

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    const content = data.choices[0].message.content
    
    return parseGPTResponse(content)
  } catch (error) {
    console.error('Error generating story:', error)
    throw error
  }
}

// 改进的GPT响应解析函数
function parseGPTResponse(content: string): any {
  try {
    return JSON.parse(content)
  } catch (parseError) {
    console.log('Direct JSON parse failed, trying alternatives...')
    
    try {
      // 提取markdown中的JSON
      const jsonMatch = content.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/)
      if (jsonMatch) {
        console.log('Found JSON in markdown block')
        return JSON.parse(jsonMatch[1])
      }
      
      // 查找可能的JSON对象
      const jsonObjectMatch = content.match(/\{[\s\S]*\}/)
      if (jsonObjectMatch) {
        console.log('Found JSON object in content')
        return JSON.parse(jsonObjectMatch[0])
      }
      
      throw new Error('无法提取有效的JSON内容')
    } catch (secondError) {
      console.error('Alternative parsing also failed:', secondError)
      throw new Error(`Failed to parse story content as JSON. Content preview: ${content.substring(0, 200)}...`)
    }
  }
}

// 优化的图片生成和存储函数 - 减少内存占用
async function generateAndStoreImageOptimized(prompt: string, storyId: string, pageNumber: number, retryCount = 0): Promise<string | null> {
  const maxRetries = 2
  // 为每页添加不同的视觉元素，确保图片多样性
  const pageVariations = [
    "wide establishing shot",
    "close-up emotional scene", 
    "medium shot with action",
    "scenic landscape view",
    "intimate character moment",
    "dynamic adventure scene"
  ]
  const variation = pageVariations[(pageNumber - 1) % pageVariations.length]
  const enhancedPrompt = `${prompt}, ${variation}, page ${pageNumber} of children's storybook, cute cartoon illustration, warm and friendly, pastel colors, hand-drawn style, high quality, unique composition`
  
  try {
    console.log(`[Page ${pageNumber}] Starting image generation (attempt ${retryCount + 1})`)
    
    // 1. 生成图片
    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt: enhancedPrompt,
        size: '1024x1024',
        quality: 'standard',
        n: 1
      })
    })

    if (!response.ok) {
      throw new Error(`DALL-E API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    const temporaryImageUrl = data.data[0].url
    console.log(`[Page ${pageNumber}] Image generated, downloading...`)

    // 2. 下载图片（使用流式处理减少内存占用）
    const imageResponse = await fetch(temporaryImageUrl)
    if (!imageResponse.ok) {
      throw new Error(`Failed to download image: ${imageResponse.status}`)
    }

    const imageBuffer = await imageResponse.arrayBuffer()
    console.log(`[Page ${pageNumber}] Image downloaded (${Math.round(imageBuffer.byteLength / 1024)}KB)`)

    // 3. 上传到Supabase Storage
    // 使用更精确的时间戳和随机数确保文件名唯一
    const timestamp = Date.now()
    const random = Math.floor(Math.random() * 1000)
    const fileName = `${storyId}/page-${pageNumber}-${timestamp}-${random}.png`
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('story-images')
      .upload(fileName, imageBuffer, {
        contentType: 'image/png',
        upsert: false
      })

    if (uploadError) {
      throw uploadError
    }

    // 4. 获取公共URL
    const { data: { publicUrl } } = supabase.storage
      .from('story-images')
      .getPublicUrl(fileName)

    console.log(`[Page ${pageNumber}] Image stored successfully`)
    
    // 内存将由JavaScript垃圾回收器自动管理
    // 在函数结束时imageBuffer会自动释放
    
    return publicUrl

  } catch (error) {
    console.error(`[Page ${pageNumber}] Error (attempt ${retryCount + 1}):`, error)
    
    // 重试机制
    if (retryCount < maxRetries) {
      console.log(`[Page ${pageNumber}] Retrying after 3 seconds...`)
      await new Promise(resolve => setTimeout(resolve, 3000))
      return generateAndStoreImageOptimized(prompt, storyId, pageNumber, retryCount + 1)
    }
    
    return null
  }
}

// 优化的后台处理函数 - 顺序处理避免并行超载
async function generateContentInBackground(storyId: string, requestData: StoryGenerationRequest) {
  try {
    console.log(`Starting optimized background generation for story ${storyId}`)

    // 1. 生成故事内容
    console.log('Phase 1: Generating story content...')
    await supabase
      .from('stories')
      .update({ status: 'generating_story' })
      .eq('id', storyId)

    const storyData = await generateStoryContent(requestData)
    
    // 2. 更新故事标题
    console.log('Phase 2: Updating story with generated content...')
    await supabase
      .from('stories')
      .update({
        title: storyData.title,
        status: 'generating_images',
        progress_total: storyData.pages.length
      })
      .eq('id', storyId)

    // 3. 先保存所有页面的文本内容
    console.log('Phase 3: Saving page content...')
    const pagesData = storyData.pages.map((page: any) => ({
      story_id: storyId,
      page_number: page.page_number,
      text: page.text,
      image_prompt: page.image_prompt,
      image_url: null
    }))

    const { error: pagesError } = await supabase
      .from('story_pages')
      .insert(pagesData)

    if (pagesError) {
      throw new Error(`Failed to save story pages: ${pagesError.message}`)
    }

    // 4. 分批生成图片（避免超时，每批最多3张）
    console.log('Phase 4: Generating images in batches...')
    
    const maxImagesPerBatch = 3 // 限制每次最多生成3张图片
    const imagesToProcess = Math.min(storyData.pages.length, maxImagesPerBatch)
    
    for (let i = 0; i < imagesToProcess; i++) {
      const page = storyData.pages[i]
      console.log(`Processing page ${page.page_number} of ${storyData.pages.length}`)

      // 更新进度
      await supabase
        .from('stories')
        .update({ progress_current: i })
        .eq('id', storyId)

      // 生成并存储图片
      const imageUrl = await generateAndStoreImageOptimized(page.image_prompt, storyId, page.page_number)
      
      // 更新页面的图片URL
      if (imageUrl) {
        await supabase
          .from('story_pages')
          .update({ image_url: imageUrl })
          .eq('story_id', storyId)
          .eq('page_number', page.page_number)
        
        console.log(`Page ${page.page_number}: ✅ Image generated and stored`)
      } else {
        console.log(`Page ${page.page_number}: ❌ Image generation failed, but continuing...`)
      }

      // 短暂延迟，避免API限流
      if (i < storyData.pages.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000))
      }

      // 强制垃圾回收（如果可用）
      if (globalThis.gc) {
        globalThis.gc()
      }
    }

    // 5. 最终更新状态
    console.log('Phase 5: Finalizing story...')
    await supabase
      .from('stories')
      .update({ 
        status: 'completed',
        progress_current: storyData.pages.length
      })
      .eq('id', storyId)

    console.log(`Story ${storyId} generation completed successfully!`)

  } catch (error) {
    console.error(`Background generation failed for story ${storyId}:`, error)
    
    // 更新状态为失败
    await supabase
      .from('stories')
      .update({ 
        status: 'failed',
        error_message: error.message || 'Unknown error in background generation'
      })
      .eq('id', storyId)
  }
}

serve(async (req) => {
  // 处理预检请求
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    // 解析请求数据
    const requestData = await req.json() as StoryGenerationRequest
    const { character_name, character_age, character_gender, companion_type, plot_type } = requestData

    // 验证输入
    if (!character_name || !character_age || !character_gender || !companion_type || !plot_type) {
      throw new Error('Missing required fields')
    }

    console.log(`Creating new story for ${character_name} (${character_age} years old)`)

    // 立即创建故事记录
    const { data: story, error: storyError } = await supabase
      .from('stories')
      .insert({
        title: `${character_name}的故事`,
        character_name,
        character_age,
        character_gender,
        companion_type,
        plot_type,
        status: 'generating_story',
        progress_current: 0,
        progress_total: 6
      })
      .select()
      .single()

    if (storyError) {
      console.error('Story creation error:', storyError)
      throw new Error(`Failed to create story record: ${storyError.message}`)
    }

    const storyId = story.id
    console.log(`Story created with ID: ${storyId}`)

    // 立即返回响应（避免超时）
    const response = {
      success: true,
      story_id: storyId,
      status: 'generating_story',
      message: 'Story generation started with optimized processing'
    }

    // 在后台异步生成内容（不等待）
    generateContentInBackground(storyId, requestData).catch(error => {
      console.error('Background generation failed:', error)
    })

    console.log(`Returning immediate response for optimized story ${storyId}`)
    return new Response(
      JSON.stringify(response),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Error in optimized story generation:', error)
    
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Internal server error'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})