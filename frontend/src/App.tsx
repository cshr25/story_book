import { useState } from 'react'
import { StoryGenerator } from './components/StoryGenerator'
import { StoryViewer } from './components/StoryViewer'
import { supabase } from './lib/supabase'

export type Story = {
  id: string
  title: string
  character_name: string
  character_age: number
  character_gender: string
  companion_type: string
  plot_type: string
  pages?: StoryPage[]
}

export type StoryPage = {
  id: string
  page_number: number
  text: string
  image_url: string | null
  image_prompt: string
}

function App() {
  const [currentStory, setCurrentStory] = useState<Story | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleStoryGenerated = async (storyId: string) => {
    setIsLoading(true)
    try {
      const { data: story, error } = await supabase
        .from('stories')
        .select(`
          *,
          pages:story_pages(*)
        `)
        .eq('id', storyId)
        .single()

      if (error) throw error
      if (story) {
        setCurrentStory(story)
      }
    } catch (error) {
      console.error('Error fetching story:', error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-100 via-pink-100 to-yellow-100">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl md:text-5xl font-bold text-center mb-8 text-purple-800">
          童话故事生成器
        </h1>
        
        {!currentStory ? (
          <StoryGenerator onStoryGenerated={handleStoryGenerated} />
        ) : (
          <div>
            <button
              onClick={() => setCurrentStory(null)}
              className="mb-4 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              创建新故事
            </button>
            {isLoading ? (
              <div className="text-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
                <p className="mt-4 text-purple-700">正在加载故事...</p>
              </div>
            ) : (
              <StoryViewer story={currentStory} />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default App