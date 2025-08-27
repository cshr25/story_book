import { useState } from 'react'
import type { Story } from '../App'

interface StoryViewerProps {
  story: Story
}

export function StoryViewer({ story }: StoryViewerProps) {
  const [currentPage, setCurrentPage] = useState(0)
  
  if (!story.pages || story.pages.length === 0) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">故事内容加载中...</p>
      </div>
    )
  }

  const sortedPages = [...story.pages].sort((a, b) => a.page_number - b.page_number)
  const page = sortedPages[currentPage]

  const handlePrevious = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handleNext = () => {
    if (currentPage < sortedPages.length - 1) {
      setCurrentPage(currentPage + 1)
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-6">
          <h2 className="text-2xl font-bold text-center">{story.title}</h2>
          <p className="text-center mt-2 opacity-90">
            主角: {story.character_name} ({story.character_age}岁)
          </p>
        </div>

        <div className="p-8">
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm text-gray-500">
                第 {currentPage + 1} 页，共 {sortedPages.length} 页
              </span>
              <div className="flex gap-2">
                {sortedPages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentPage(idx)}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      idx === currentPage ? 'bg-purple-600' : 'bg-gray-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="order-2 md:order-1">
              <div className="aspect-square rounded-lg overflow-hidden bg-gray-100">
                {page.image_url ? (
                  <img
                    src={page.image_url}
                    alt={`第${page.page_number}页插图`}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement
                      target.src = `https://via.placeholder.com/400x400/E9D5FF/9333EA?text=第${page.page_number}页`
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    <svg
                      className="w-24 h-24"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                )}
              </div>
            </div>

            <div className="order-1 md:order-2 flex flex-col justify-center">
              <div className="prose prose-lg">
                <p className="text-gray-700 leading-relaxed text-lg">
                  {page.text}
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center mt-8">
            <button
              onClick={handlePrevious}
              disabled={currentPage === 0}
              className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              上一页
            </button>

            <button
              onClick={handleNext}
              disabled={currentPage === sortedPages.length - 1}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              下一页
            </button>
          </div>
        </div>
      </div>

      {page.image_prompt && (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-600">
            <strong>图片提示词:</strong> {page.image_prompt}
          </p>
        </div>
      )}
    </div>
  )
}