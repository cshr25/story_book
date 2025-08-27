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

请返回JSON格式，不要包含markdown代码块，直接返回纯JSON，包含title（故事标题）和pages数组，每个page包含：
- page_number: 页码（1-6）
- text: 页面文字内容
- image_prompt: 英文图片生成提示词（描述该页面场景，适合儿童插图风格）

确保image_prompt使用英文，描述清晰具体，包含角色外观、场景、情感等细节。`

  try {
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
    
    try {
      // 改进的JSON解析逻辑
      return parseGPTResponse(content)
    } catch (parseError) {
      console.error('JSON parsing error:', parseError)
      console.error('Raw content:', content)
      throw new Error('Failed to parse story content as JSON')
    }
  } catch (error) {
    console.error('Error generating story:', error)
    throw error
  }
}

// 改进的GPT响应解析函数
function parseGPTResponse(content: string): any {
  try {
    // 1. 尝试直接解析
    return JSON.parse(content)
  } catch (parseError) {
    console.log('Direct JSON parse failed, trying alternatives...')
    
    try {
      // 2. 提取markdown中的JSON
      const jsonMatch = content.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/)
      if (jsonMatch) {
        console.log('Found JSON in markdown block')
        return JSON.parse(jsonMatch[1])
      }
      
      // 3. 查找可能的JSON对象 (以{开始，以}结束)
      const jsonObjectMatch = content.match(/\{[\s\S]*\}/)
      if (jsonObjectMatch) {
        console.log('Found JSON object in content')
        return JSON.parse(jsonObjectMatch[0])
      }
      
      throw new Error('无法提取有效的JSON内容')
    } catch (secondError) {
      console.error('Alternative parsing also failed:', secondError)
      throw new Error(`Failed to parse story content as JSON. Original content: ${content.substring(0, 500)}...`)
    }
  }
}

// 生成并永久存储图片
async function generateAndStoreImage(prompt: string, storyId: string, pageNumber: number): Promise<string | null> {
  const enhancedPrompt = `${prompt}, cute cartoon illustration for children, warm and friendly, pastel colors, hand-drawn style, high quality`
  
  try {
    console.log(`Generating image for page ${pageNumber}...`)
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

    // 下载图片到内存
    console.log(`Downloading image for page ${pageNumber}...`)
    const imageResponse = await fetch(temporaryImageUrl)
    if (!imageResponse.ok) {
      throw new Error(`Failed to download image: ${imageResponse.status}`)
    }

    const imageBlob = await imageResponse.blob()
    const imageBuffer = await imageBlob.arrayBuffer()

    // 上传到Supabase Storage
    console.log(`Uploading image for page ${pageNumber} to storage...`)
    const fileName = `${storyId}/page-${pageNumber}-${Date.now()}.png`
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('story-images')
      .upload(fileName, imageBuffer, {
        contentType: 'image/png',
        upsert: false
      })

    if (uploadError) {
      console.error(`Upload error for page ${pageNumber}:`, uploadError)
      throw uploadError
    }

    // 返回公共URL
    const { data: { publicUrl } } = supabase.storage
      .from('story-images')
      .getPublicUrl(fileName)

    console.log(`Image for page ${pageNumber} stored successfully: ${publicUrl}`)
    return publicUrl

  } catch (error) {
    console.error(`Error generating/storing image for page ${pageNumber}:`, error)
    return null
  }
}

// 后台异步生成故事内容和图片
async function generateContentInBackground(storyId: string, requestData: StoryGenerationRequest) {
  try {
    console.log(`Starting background generation for story ${storyId}`)

    // 1. 生成故事内容
    console.log('Generating story content...')
    await supabase
      .from('stories')
      .update({ status: 'generating_story' })
      .eq('id', storyId)

    const storyData = await generateStoryContent(requestData)
    
    // 2. 更新故事标题和状态
    console.log('Updating story with generated content...')
    await supabase
      .from('stories')
      .update({
        title: storyData.title,
        status: 'generating_images'
      })
      .eq('id', storyId)

    // 3. 逐页生成图片并保存页面数据
    console.log('Starting image generation for all pages...')
    for (let i = 0; i < storyData.pages.length; i++) {
      const page = storyData.pages[i]
      console.log(`Processing page ${page.page_number}...`)

      // 先保存页面文本内容
      await supabase
        .from('story_pages')
        .insert({
          story_id: storyId,
          page_number: page.page_number,
          text: page.text,
          image_prompt: page.image_prompt,
          image_url: null
        })

      // 生成并存储图片
      const imageUrl = await generateAndStoreImage(page.image_prompt, storyId, page.page_number)
      
      // 更新页面的图片URL
      if (imageUrl) {
        await supabase
          .from('story_pages')
          .update({ image_url: imageUrl })
          .eq('story_id', storyId)
          .eq('page_number', page.page_number)
      }

      console.log(`Page ${page.page_number} completed`)
    }

    // 4. 最终更新故事状态为完成
    console.log('Story generation completed successfully')
    await supabase
      .from('stories')
      .update({ status: 'completed' })
      .eq('id', storyId)

  } catch (error) {
    console.error('Error in background generation:', error)
    
    // 更新状态为失败
    await supabase
      .from('stories')
      .update({ 
        status: 'failed',
        error_message: error.message || 'Unknown error'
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

    console.log(`Creating new story for ${character_name}...`)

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
        status: 'generating_story'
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
      message: 'Story generation started. Please check status periodically.'
    }

    // 在后台异步生成内容（不等待）
    generateContentInBackground(storyId, requestData).catch(error => {
      console.error('Background generation failed:', error)
    })

    console.log(`Returning immediate response for story ${storyId}`)
    return new Response(
      JSON.stringify(response),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Error in story generation:', error)
    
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