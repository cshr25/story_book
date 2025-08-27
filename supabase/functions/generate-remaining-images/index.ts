import { serve } from 'https://deno.land/std@0.208.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
  'Access-Control-Max-Age': '86400',
  'Access-Control-Allow-Credentials': 'false'
}

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!)

// 生成并存储图片
async function generateAndStoreImage(prompt: string, storyId: string, pageNumber: number): Promise<string | null> {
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
    console.log(`[Page ${pageNumber}] Generating remaining image...`)
    
    // 生成图片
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

    // 下载图片
    const imageResponse = await fetch(temporaryImageUrl)
    if (!imageResponse.ok) {
      throw new Error(`Failed to download image: ${imageResponse.status}`)
    }

    const imageBuffer = await imageResponse.arrayBuffer()

    // 上传到Supabase Storage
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

    // 返回公共URL
    const { data: { publicUrl } } = supabase.storage
      .from('story-images')
      .getPublicUrl(fileName)

    console.log(`[Page ${pageNumber}] Remaining image generated successfully`)
    return publicUrl

  } catch (error) {
    console.error(`[Page ${pageNumber}] Error generating remaining image:`, error)
    return null
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const { story_id } = await req.json()
    
    if (!story_id) {
      throw new Error('Missing story_id')
    }

    console.log(`Generating remaining images for story ${story_id}`)

    // 获取还没有图片的页面
    const { data: pages, error: pagesError } = await supabase
      .from('story_pages')
      .select('page_number, image_prompt, image_url')
      .eq('story_id', story_id)
      .is('image_url', null)
      .order('page_number')

    if (pagesError) {
      throw new Error(`Failed to fetch pages: ${pagesError.message}`)
    }

    if (!pages || pages.length === 0) {
      return new Response(JSON.stringify({
        success: true,
        message: 'All images already generated'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log(`Found ${pages.length} pages without images`)

    // 处理最多3张剩余图片
    const pagesToProcess = pages.slice(0, 3)
    let processedCount = 0

    for (const page of pagesToProcess) {
      console.log(`Processing remaining page ${page.page_number}`)
      
      const imageUrl = await generateAndStoreImage(page.image_prompt, story_id, page.page_number)
      
      if (imageUrl) {
        // 更新页面的图片URL
        await supabase
          .from('story_pages')
          .update({ image_url: imageUrl })
          .eq('story_id', story_id)
          .eq('page_number', page.page_number)
        
        processedCount++
        console.log(`Page ${page.page_number}: ✅ Remaining image generated`)
      }

      // 短暂延迟
      await new Promise(resolve => setTimeout(resolve, 1000))
    }

    // 检查是否所有图片都完成了
    const { data: remainingPages } = await supabase
      .from('story_pages')
      .select('page_number')
      .eq('story_id', story_id)
      .is('image_url', null)

    const allComplete = !remainingPages || remainingPages.length === 0

    // 如果所有图片都完成，更新故事状态
    if (allComplete) {
      await supabase
        .from('stories')
        .update({ status: 'completed' })
        .eq('id', story_id)
      
      console.log(`Story ${story_id} fully completed!`)
    }

    return new Response(JSON.stringify({
      success: true,
      processed: processedCount,
      remaining: remainingPages?.length || 0,
      completed: allComplete
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Error generating remaining images:', error)
    
    return new Response(JSON.stringify({
      success: false,
      error: error.message || 'Internal server error'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})