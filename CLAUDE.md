# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Chinese fairy tale generator application that creates AI-powered children's stories with illustrations. The project uses OpenAI GPT-4o for story generation and DALL-E 3 for image generation.

**Tech Stack:**
- Frontend: React 18 + TypeScript + TailwindCSS + Vite
- Backend: Supabase (PostgreSQL + Edge Functions)
- AI Services: OpenAI GPT-4o + DALL-E 3
- Language: Bilingual (Chinese UI, English image prompts)

## Development Commands

**Frontend Development (run from `/frontend` directory):**
- `npm run dev` - Start development server
- `npm run build` - Build production bundle (includes TypeScript compilation)
- `npm run lint` - Run ESLint with TypeScript support
- `npm run type-check` - Run TypeScript type checking without emitting files
- `npm run format` - Format code with Prettier
- `npm run preview` - Preview production build locally
- `npm run clean` - Clean build artifacts and cache

**Requirements:**
- Node.js 18+ and npm 9+
- All development commands must be run from the `frontend/` directory

## Architecture

### Core Components
- **Story Generation Flow**: User input → GPT-4o story generation → DALL-E 3 image generation → Supabase storage
- **Database**: PostgreSQL with two main tables: `stories` (metadata) and `story_pages` (content + images)
- **Edge Function**: `generate-story-and-images-quick` handles the complete story generation pipeline
- **Storage**: Supabase storage bucket `story-images` for generated illustrations

### Key Technical Patterns
- Stories are generated as 6-page children's books with 150-200 characters per page
- Image prompts are generated in English but story content is in Chinese
- All image generation uses enhanced prompts with consistent children's illustration styling
- Database uses RLS (Row Level Security) with permissive policies for demo environment
- Error handling includes fallbacks for failed image generation

### Environment Variables Required
**Frontend (.env.local):**
- `VITE_SUPABASE_URL` - Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Supabase anonymous key

**Supabase Edge Functions:**
- `OPENAI_API_KEY` - OpenAI API key with GPT-4o and DALL-E 3 access
- `SUPABASE_URL` - Supabase project URL  
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key

## Database Schema

The database uses two main tables:
- `stories`: Metadata including character info, story type, and generation status
- `story_pages`: Individual page content with text, image prompts, and image URLs

Character ages are constrained to 3-15 years, and the system supports male/female/other gender options.

## Deployment

The project supports multiple deployment methods:
- Docker (using included Dockerfile)
- Vercel (frontend deployment)
- Traditional server deployment

Database setup requires running the `schema.sql` file and deploying the Supabase Edge Function.