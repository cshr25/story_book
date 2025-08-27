import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

interface StoryGeneratorProps {
  onStoryGenerated: (storyId: string) => void
}

interface GenerationStatus {
  status: 'generating_story' | 'generating_images' | 'completed' | 'failed'
  message: string
  progress?: number
}

export function StoryGenerator({ onStoryGenerated }: StoryGeneratorProps) {
  const [formData, setFormData] = useState({
    character_name: '',
    character_age: 5,
    character_gender: 'female',
    companion_type: '小兔子',
    plot_type: '冒险故事'
  })
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState('')
  const [generationStatus, setGenerationStatus] = useState<GenerationStatus | null>(null)
  const [currentStoryId, setCurrentStoryId] = useState<string | null>(null)
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const companionTypes = [
    '小兔子', '小熊', '小鸟', '小狗', '小猫', 
    '魔法精灵', '机器人', '小龙', '独角兽'
  ]

  const plotTypes = [
    '冒险故事', '友谊故事', '成长故事', '魔法故事',
    '探索故事', '勇气故事', '梦想故事', '家庭故事'
  ]

  // 清理轮询定时器
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
    }
  }, [])

  // 轮询故事生成状态
  const pollStoryStatus = async (storyId: string) => {
    let attempts = 0
    const maxAttempts = 120 // 最多轮询10分钟 (120 * 5秒)

    const poll = async () => {
      try {
        const { data: story, error } = await supabase
          .from('stories')
          .select('status, title, error_message, progress_current, progress_total')
          .eq('id', storyId)
          .single()

        if (error) {
          console.error('轮询错误:', error)
          return
        }

        attempts++

        // 更新状态显示
        switch (story.status) {
          case 'generating_story':
            setGenerationStatus({
              status: 'generating_story',
              message: '正在创作故事内容...',
              progress: 20
            })
            break
          case 'generating_images':
            const progress = story.progress_current && story.progress_total 
              ? 20 + (story.progress_current / story.progress_total) * 70
              : 50
            setGenerationStatus({
              status: 'generating_images',
              message: `正在绘制插图... (${story.progress_current || 0}/${story.progress_total || 6})`,
              progress
            })
            break
          case 'completed':
            // 检查是否有剩余图片需要生成
            const { data: remainingPages } = await supabase
              .from('story_pages')
              .select('page_number')
              .eq('story_id', storyId)
              .is('image_url', null)
            
            if (remainingPages && remainingPages.length > 0) {
              // 还有图片未生成，调用剩余图片生成函数
              setGenerationStatus({
                status: 'generating_images',
                message: `正在生成剩余插图... (还需${remainingPages.length}张)`,
                progress: 80
              })
              
              try {
                await supabase.functions.invoke('generate-remaining-images', {
                  body: { story_id: storyId }
                })
                // 继续轮询等待最终完成
              } catch (error) {
                console.error('调用剩余图片生成失败:', error)
              }
            } else {
              // 所有图片都已生成，真正完成
              setGenerationStatus({
                status: 'completed',
                message: '故事生成完成！',
                progress: 100
              })
              if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current)
              }
              setTimeout(() => {
                onStoryGenerated(storyId)
              }, 1500)
              return
            }
            break
          case 'failed':
            setGenerationStatus({
              status: 'failed',
              message: story.error_message || '生成失败，请重试',
              progress: 0
            })
            if (pollIntervalRef.current) {
              clearInterval(pollIntervalRef.current)
            }
            setIsGenerating(false)
            setError('生成故事失败: ' + (story.error_message || '未知错误'))
            return
        }

        // 超时处理
        if (attempts > maxAttempts) {
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current)
          }
          setIsGenerating(false)
          setError('生成超时，请稍后重试')
        }
      } catch (err) {
        console.error('轮询状态时出错:', err)
      }
    }

    // 立即执行一次，然后设置定期轮询
    poll()
    pollIntervalRef.current = setInterval(poll, 5000) // 每5秒轮询一次
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsGenerating(true)
    setGenerationStatus(null)
    setCurrentStoryId(null)

    try {
      const { data, error } = await supabase.functions.invoke('generate-story-and-images-quick', {
        body: formData
      })

      if (error) throw error

      if (data?.success && data?.story_id) {
        setCurrentStoryId(data.story_id)
        setGenerationStatus({
          status: 'generating_story',
          message: '故事生成已开始...',
          progress: 10
        })
        // 开始轮询状态
        pollStoryStatus(data.story_id)
      } else {
        throw new Error('未能获取故事ID')
      }
    } catch (err) {
      console.error('生成故事时出错:', err)
      setError('启动故事生成失败，请稍后重试')
      setIsGenerating(false)
      setGenerationStatus(null)
    }
  }

  const handleCancel = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
    }
    setIsGenerating(false)
    setGenerationStatus(null)
    setCurrentStoryId(null)
    setError('')
  }

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-xl p-8">
      <h2 className="text-2xl font-bold mb-6 text-purple-800">创建你的童话故事</h2>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            主角姓名
          </label>
          <input
            type="text"
            required
            value={formData.character_name}
            onChange={(e) => setFormData({ ...formData, character_name: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            placeholder="请输入主角的名字"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              年龄
            </label>
            <input
              type="number"
              required
              min="3"
              max="15"
              value={formData.character_age}
              onChange={(e) => setFormData({ ...formData, character_age: parseInt(e.target.value) })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              性别
            </label>
            <select
              value={formData.character_gender}
              onChange={(e) => setFormData({ ...formData, character_gender: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="male">男孩</option>
              <option value="female">女孩</option>
              <option value="other">其他</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            故事伙伴
          </label>
          <div className="grid grid-cols-3 gap-2">
            {companionTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setFormData({ ...formData, companion_type: type })}
                className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                  formData.companion_type === type
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            故事类型
          </label>
          <div className="grid grid-cols-2 gap-2">
            {plotTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setFormData({ ...formData, plot_type: type })}
                className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                  formData.plot_type === type
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-100 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* 生成状态显示 */}
        {generationStatus && (
          <div className="p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg border border-purple-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-purple-800 font-medium">{generationStatus.message}</span>
              <span className="text-purple-600 text-sm">{Math.round(generationStatus.progress || 0)}%</span>
            </div>
            
            {/* 进度条 */}
            <div className="w-full bg-purple-200 rounded-full h-2 overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-purple-600 to-pink-600 transition-all duration-500 ease-out"
                style={{ width: `${generationStatus.progress || 0}%` }}
              ></div>
            </div>

            {/* 状态图标 */}
            <div className="flex items-center mt-3">
              {generationStatus.status === 'generating_story' && (
                <>
                  <svg className="animate-spin h-4 w-4 text-purple-600 mr-2" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span className="text-purple-700 text-sm">AI正在创作您的专属故事</span>
                </>
              )}
              {generationStatus.status === 'generating_images' && (
                <>
                  <svg className="animate-pulse h-4 w-4 text-pink-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                  </svg>
                  <span className="text-pink-700 text-sm">AI正在为故事绘制精美插图</span>
                </>
              )}
              {generationStatus.status === 'completed' && (
                <>
                  <svg className="h-4 w-4 text-green-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="text-green-700 text-sm">故事生成完成，即将跳转...</span>
                </>
              )}
              {generationStatus.status === 'failed' && (
                <>
                  <svg className="h-4 w-4 text-red-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span className="text-red-700 text-sm">生成失败</span>
                </>
              )}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="submit"
            disabled={isGenerating || !formData.character_name}
            className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-semibold hover:from-purple-700 hover:to-pink-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                正在生成神奇的故事...
              </span>
            ) : (
              '生成故事'
            )}
          </button>

          {/* 取消按钮 */}
          {isGenerating && (
            <button
              type="button"
              onClick={handleCancel}
              className="w-full py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              取消生成
            </button>
          )}
        </div>
      </form>
    </div>
  )
}