import { serve } from 'https://deno.land/std@0.208.0/http/server.ts'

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

// 生成故事内容
async function generateStoryContent(request: StoryGenerationRequest): Promise<any[]> {
  const prompt = `请为一个${request.character_age}岁的${request.character_gender === 'male' ? '男孩' : request.character_gender === 'female' ? '女孩' : '孩子'}"${request.character_name}"创作一个温馨的童话故事。

故事要求：
- 主角：${request.character_name}（${request.character_age}岁）
- 伙伴：${request.companion_type}
- 主题：${request.plot_type}
- 故事长度：6页
- 每页文字：150-200字
- 风格：温馨、积极、富有教育意义

请返回JSON格式，包含title（故事标题）和pages数组，每个page包含：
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
            content: '你是一个专业的儿童故事作家，擅长创作富有想象力和教育意义的童话故事。请严格按照JSON格式返回内容。'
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
      throw new Error(`OpenAI API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices[0].message.content
    
    try {
      return JSON.parse(content)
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

// 生成图片
async function generateImage(prompt: string): Promise<string> {
  const enhancedPrompt = `${prompt}, cute cartoon illustration for children, warm and friendly, pastel colors, hand-drawn style, high quality`
  
  try {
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
      throw new Error(`DALL-E API error: ${response.status}`)
    }

    const data = await response.json()
    return data.data[0].url
  } catch (error) {
    console.error('Error generating image:', error)
    throw error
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

    // 创建Supabase客户端
    const supabaseResponse = await fetch(`${SUPABASE_URL}/rest/v1/stories`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        'apikey': SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify({
        title: '生成中...',
        character_name,
        character_age,
        character_gender,
        companion_type,
        plot_type,
        status: 'generating'
      })
    })

    if (!supabaseResponse.ok) {
      throw new Error('Failed to create story record')
    }

    const [story] = await supabaseResponse.json()
    const storyId = story.id

    // 生成故事内容
    console.log('Generating story content...')
    const storyData = await generateStoryContent(requestData)
    
    // 更新故事标题
    await fetch(`${SUPABASE_URL}/rest/v1/stories?id=eq.${storyId}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        'apikey': SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title: storyData.title,
        status: 'completed'
      })
    })

    // 并行生成所有页面的图片
    console.log('Generating images for all pages...')
    const imagePromises = storyData.pages.map(async (page: any) => {
      try {
        const imageUrl = await generateImage(page.image_prompt)
        return { ...page, image_url: imageUrl }
      } catch (error) {
        console.error(`Failed to generate image for page ${page.page_number}:`, error)
        return page // 返回没有图片的页面
      }
    })

    const pagesWithImages = await Promise.all(imagePromises)

    // 批量插入页面数据
    const pagesData = pagesWithImages.map((page: any) => ({
      story_id: storyId,
      page_number: page.page_number,
      text: page.text,
      image_prompt: page.image_prompt,
      image_url: page.image_url || null
    }))

    await fetch(`${SUPABASE_URL}/rest/v1/story_pages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        'apikey': SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(pagesData)
    })

    console.log('Story generation completed successfully')

    return new Response(
      JSON.stringify({
        success: true,
        story_id: storyId,
        message: 'Story generated successfully'
      }),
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