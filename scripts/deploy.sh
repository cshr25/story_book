#!/bin/bash

# 童话故事生成器 - 部署脚本

set -e  # 遇到错误立即停止

echo "🎉 童话故事生成器 - 自动部署脚本"
echo "================================"

# 检查环境
echo "🔍 检查环境..."

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js 未安装，请先安装 Node.js 18+"
    exit 1
fi

# 检查 pnpm
if ! command -v pnpm &> /dev/null; then
    echo "⚠️ pnpm 未安装，正在安装..."
    npm install -g pnpm
fi

# 检查 Supabase CLI
if ! command -v supabase &> /dev/null; then
    echo "⚠️ Supabase CLI 未安装，请参考 https://supabase.com/docs/guides/cli 安装"
    echo "或者跳过后端部署，只部署前端"
    read -p "是否继续（只部署前端）? [y/N]: " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
    SKIP_BACKEND=true
fi

echo "✅ 环境检查通过"

# 选择部署方式
echo "
🚀 请选择部署方式："
echo "1. Docker 部署（推荐）"
echo "2. Vercel 部署"
echo "3. 传统服务器部署"
echo "4. 只构建，不部署"

read -p "请输入选择 [1-4]: " DEPLOY_TYPE

case $DEPLOY_TYPE in
    1)
        DEPLOY_METHOD="docker"
        ;;
    2)
        DEPLOY_METHOD="vercel"
        ;;
    3)
        DEPLOY_METHOD="traditional"
        ;;
    4)
        DEPLOY_METHOD="build-only"
        ;;
    *)
        echo "❌ 无效的选择，默认使用 Docker 部署"
        DEPLOY_METHOD="docker"
        ;;
esac

# 检查环境变量
echo "
🔑 检查环境变量..."

if [ ! -f "frontend/.env.local" ]; then
    echo "⚠️ 未找到 frontend/.env.local 文件"
    if [ -f ".env.example" ]; then
        echo "📋 正在复制 .env.example 到 frontend/.env.local"
        cp .env.example frontend/.env.local
        echo "❗️ 请编辑 frontend/.env.local 文件，填入实际的 Supabase 配置"
        read -p "是否现在编辑？ [y/N]: " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            ${EDITOR:-nano} frontend/.env.local
        fi
    else
        echo "❌ 未找到 .env.example 文件，请手动创建 frontend/.env.local"
        exit 1
    fi
fi

# 后端部署
if [ "$SKIP_BACKEND" != "true" ]; then
    echo "
🔗 部署 Supabase 后端..."
    
    # 检查是否登录
    if ! supabase projects list &>/dev/null; then
        echo "⚠️ 未登录 Supabase，请先登录"
        supabase login
    fi
    
    # 部署数据库结构
    echo "🗃️ 部署数据库结构..."
    if [ -f "supabase/schema.sql" ]; then
        supabase db push
    fi
    
    # 部署 Edge Functions
    echo "⚡️ 部署 Edge Functions..."
    if [ -d "supabase/functions" ]; then
        supabase functions deploy --no-verify-jwt
    fi
    
    echo "✅ 后端部署完成"
fi

# 前端构建
echo "
🏠 正在构建前端..."
cd frontend

# 安装依赖
echo "📦 安装依赖..."
pnpm install

# 构建项目
echo "🔨 正在构建..."
pnpm build

echo "✅ 前端构建完成"

cd ..

# 根据选择的方式部署
case $DEPLOY_METHOD in
    "docker")
        echo "
🐳 正在使用 Docker 部署..."
        
        # 检查 Docker
        if ! command -v docker &> /dev/null; then
            echo "❌ Docker 未安装，请先安装 Docker"
            exit 1
        fi
        
        # 构建 Docker 镜像
        echo "🔨 构建 Docker 镜像..."
        docker build -t fairy-tale-generator .
        
        # 运行容器
        echo "🚀 启动容器..."
        docker run -d -p 3000:80 --name fairy-tale-app fairy-tale-generator
        
        echo "✅ Docker 部署完成！"
        echo "🌐 应用可以通过 http://localhost:3000 访问"
        ;;
        
    "vercel")
        echo "
▲ 正在使用 Vercel 部署..."
        
        # 检查 Vercel CLI
        if ! command -v vercel &> /dev/null; then
            echo "⚠️ Vercel CLI 未安装，正在安装..."
            npm install -g vercel
        fi
        
        cd frontend
        vercel --prod
        cd ..
        
        echo "✅ Vercel 部署完成！"
        ;;
        
    "traditional")
        echo "
🖥️ 传统服务器部署准备完成"
        echo "ℹ️ 请将 frontend/dist 文件夹内容上传到您的服务器"
        echo "ℹ️ 确保服务器配置了 SPA 路由重定向"
        ;;
        
    "build-only")
        echo "
✅ 构建完成！"
        echo "ℹ️ 构建产物位于 frontend/dist 文件夹"
        ;;
esac

echo "
🎉 部署完成！"
echo "================================"
echo "📚 更多信息请查看 README.md"
echo "🐛 遇到问题？查看 docs/文件夹或提交 Issue"