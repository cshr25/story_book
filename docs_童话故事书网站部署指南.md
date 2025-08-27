# 童话故事书网站服务器部署指南

## 📋 部署概览

这是一个基于 **Next.js + Supabase** 的全栈应用，支持多种部署方式。

## 🗂️ 必需文件清单

### 前端文件（Next.js应用）
```
story-book-app/
├── package.json              # 项目依赖配置
├── package-lock.json         # 锁定依赖版本
├── next.config.js           # Next.js配置文件
├── tailwind.config.js       # Tailwind CSS配置
├── postcss.config.js        # PostCSS配置
├── .env.local              # 环境变量（需要创建）
├── public/                 # 静态资源
│   ├── favicon.ico
│   └── images/
├── src/
│   ├── app/               # App Router页面
│   │   ├── layout.tsx     # 根布局
│   │   ├── page.tsx       # 首页
│   │   ├── story/
│   │   │   └── page.tsx   # 故事页面
│   │   └── globals.css    # 全局样式
│   ├── components/        # React组件
│   │   ├── StoryGenerator.tsx
│   │   ├── StoryDisplay.tsx
│   │   └── ...
│   ├── lib/              # 工具库
│   │   ├── supabase.ts   # Supabase客户端
│   │   └── utils.ts
│   └── types/            # TypeScript类型定义
└── supabase/             # Supabase后端配置
    ├── functions/        # Edge Functions
    │   ├── generate-story/
    │   │   └── index.ts
    │   ├── generate-image/
    │   │   └── index.ts
    │   └── manage-image-generation/
    │       └── index.ts
    └── migrations/       # 数据库迁移文件
        └── 20231201000000_initial_setup.sql
```

## 🔧 环境变量配置

### 必需的环境变量
创建 `.env.local` 文件：

```env
# Supabase配置（必需）
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# OpenAI配置（在Supabase Edge Function中设置）
OPENAI_API_KEY=your_openai_api_key
```

## 🚀 部署选项

### 选项1：Vercel（推荐 - 最简单）

1. **准备工作**
   ```bash
   # 安装Vercel CLI
   npm i -g vercel
   ```

2. **部署步骤**
   ```bash
   # 进入项目目录
   cd story-book-app
   
   # 登录Vercel
   vercel login
   
   # 部署
   vercel --prod
   ```

3. **环境变量设置**
   - 在Vercel Dashboard中设置环境变量
   - 或使用CLI：`vercel env add`

### 选项2：Netlify

1. **构建设置**
   ```bash
   # 构建命令
   npm run build
   
   # 发布目录
   .next
   ```

2. **netlify.toml 配置**
   ```toml
   [build]
     command = "npm run build"
     publish = ".next"
   
   [[redirects]]
     from = "/*"
     to = "/index.html"
     status = 200
   ```

### 选项3：自建服务器（Docker）

1. **创建 Dockerfile**
   ```dockerfile
   FROM node:18-alpine AS base
   
   # Install dependencies only when needed
   FROM base AS deps
   WORKDIR /app
   COPY package*.json ./
   RUN npm ci
   
   # Rebuild the source code only when needed
   FROM base AS builder
   WORKDIR /app
   COPY --from=deps /app/node_modules ./node_modules
   COPY . .
   RUN npm run build
   
   # Production image, copy all the files and run next
   FROM base AS runner
   WORKDIR /app
   
   ENV NODE_ENV production
   
   RUN addgroup --system --gid 1001 nodejs
   RUN adduser --system --uid 1001 nextjs
   
   COPY --from=builder /app/public ./public
   COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
   COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
   
   USER nextjs
   
   EXPOSE 3000
   
   ENV PORT 3000
   
   CMD ["node", "server.js"]
   ```

2. **docker-compose.yml**
   ```yaml
   version: '3.8'
   services:
     story-book-app:
       build: .
       ports:
         - "3000:3000"
       environment:
         - NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL}
         - NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY}
       restart: unless-stopped
   ```

### 选项4：传统服务器（PM2）

1. **安装依赖**
   ```bash
   # 安装Node.js 18+
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   
   # 安装PM2
   npm install pm2 -g
   ```

2. **部署脚本**
   ```bash
   # 1. 上传代码到服务器
   scp -r story-book-app/ user@your-server:/var/www/
   
   # 2. 服务器上执行
   cd /var/www/story-book-app
   npm install
   npm run build
   
   # 3. 启动应用
   pm2 start npm --name "story-book" -- start
   pm2 startup
   pm2 save
   ```

3. **Nginx反向代理配置**
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

## 🗄️ Supabase后端部署

### 1. 创建Supabase项目
1. 访问 https://supabase.com
2. 创建新项目
3. 获取项目URL和API密钥

### 2. 部署Edge Functions
```bash
# 安装Supabase CLI
npm install -g supabase

# 登录
supabase login

# 链接项目
supabase link --project-ref your-project-id

# 部署Edge Functions
supabase functions deploy generate-story
supabase functions deploy generate-image
supabase functions deploy manage-image-generation
```

### 3. 设置环境变量（Supabase）
```bash
# 在Edge Functions中设置OpenAI API Key
supabase secrets set OPENAI_API_KEY=your_openai_api_key
```

### 4. 运行数据库迁移
```bash
supabase db push
```

## 🔒 安全注意事项

1. **环境变量保护**
   - 永远不要在客户端暴露服务端密钥
   - 使用 `NEXT_PUBLIC_` 前缀的变量才会暴露给客户端

2. **API访问控制**
   - 在Supabase中配置RLS（Row Level Security）
   - 限制API请求频率

3. **HTTPS配置**
   - 生产环境必须使用HTTPS
   - 配置SSL证书

## 📊 性能优化

1. **图片优化**
   - 启用Next.js Image Optimization
   - 配置CDN缓存

2. **构建优化**
   ```javascript
   // next.config.js
   module.exports = {
     images: {
       domains: ['your-supabase-url.supabase.co'],
     },
     output: 'standalone',
     experimental: {
       outputFileTracingRoot: path.join(__dirname, '../../'),
     },
   }
   ```

## 🐛 常见问题

### 1. 构建失败
- 确保Node.js版本 >= 18
- 清除缓存：`rm -rf .next node_modules && npm install`

### 2. API调用失败
- 检查环境变量配置
- 验证Supabase项目状态
- 查看Edge Function日志

### 3. 图片加载问题
- 检查CORS设置
- 验证图片URL格式
- 查看网络请求日志

## 📱 监控和维护

1. **日志监控**
   - 使用Supabase Dashboard查看Edge Function日志
   - 配置错误报告服务

2. **性能监控**
   - 集成分析工具（如Google Analytics）
   - 监控API响应时间

3. **备份策略**
   - 定期备份Supabase数据库
   - 代码版本控制

## 🎯 部署检查清单

- [ ] 所有必需文件已上传
- [ ] 环境变量正确配置
- [ ] Supabase项目已创建并配置
- [ ] Edge Functions已部署
- [ ] 数据库迁移已运行
- [ ] 应用可以正常访问
- [ ] 故事生成功能正常
- [ ] 图片生成功能正常
- [ ] 移动端适配正常
- [ ] 生产域名已配置（如需要）

## 📞 技术支持

如果在部署过程中遇到问题，请检查：
1. 日志文件中的具体错误信息
2. 环境变量是否正确配置
3. 网络连接是否正常
4. 依赖包版本是否兼容

---

**部署成功后，您的童话故事书网站就可以在服务器上稳定运行了！**