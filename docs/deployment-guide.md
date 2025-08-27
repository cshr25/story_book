# 童话故事生成器部署指南

本指南将帮助您在各种环境中部署童话故事生成器应用。

## 目录
- [系统要求](#系统要求)
- [快速开始](#快速开始)
- [部署方式](#部署方式)
  - [Docker 部署](#docker-部署)
  - [Vercel 部署](#vercel-部署)
  - [Netlify 部署](#netlify-部署)
  - [传统服务器部署](#传统服务器部署)
- [Supabase 后端设置](#supabase-后端设置)
- [环境变量配置](#环境变量配置)
- [故障排除](#故障排除)

## 系统要求

### 基础要求
- **Node.js**: 18.0.0 或更高版本
- **pnpm**: 最新版本（或 npm/yarn）
- **Git**: 用于克隆项目

### 可选工具
- **Docker**: 用于容器化部署
- **Supabase CLI**: 用于后端管理
- **Vercel CLI**: 用于 Vercel 部署

### 必要的 API 服务
- **Supabase 项目**: 用于数据库和 API
- **OpenAI API Key**: 用于 GPT-4o 和 DALL-E 3

## 快速开始

### 1. 克隆项目
```bash
# 克隆或下载项目文件
cd fairy-tale-generator-complete
```

### 2. 运行初始化脚本
```bash
# 赋予执行权限
chmod +x scripts/setup.sh scripts/deploy.sh

# 运行初始化
./scripts/setup.sh
```

### 3. 配置环境变量
编辑 `frontend/.env.local` 文件：
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### 4. 运行部署脚本
```bash
./scripts/deploy.sh
```

## 部署方式

### Docker 部署（推荐）

Docker 部署提供了最一致和可靠的部署方式。

#### 快速部署
```bash
# 使用脚本部署（推荐）
./scripts/deploy.sh
# 选择 1 - Docker 部署
```

#### 手动部署
```bash
# 1. 构建镜像
docker build -t fairy-tale-generator .

# 2. 运行容器
docker run -d -p 3000:80 --name fairy-tale-app fairy-tale-generator

# 3. 访问应用
open http://localhost:3000
```

#### Docker Compose
```bash
# 使用 Docker Compose
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

### Vercel 部署

Vercel 提供了对 React 应用的优秀支持。

#### 自动部署
```bash
# 使用脚本部署
./scripts/deploy.sh
# 选择 2 - Vercel 部署
```

#### 手动部署
```bash
# 1. 安装 Vercel CLI
npm install -g vercel

# 2. 登录 Vercel
vercel login

# 3. 部署
cd frontend
vercel --prod
```

#### 配置环境变量
在 Vercel 控制台中设置：
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

### Netlify 部署

Netlify 提供了简单的静态站点部署。

#### Git 集成部署
1. 将代码推送到 GitHub/GitLab
2. 在 Netlify 控制台连接仓库
3. 配置构建设置：
   - **Base directory**: `frontend`
   - **Build command**: `pnpm install && pnpm build`
   - **Publish directory**: `frontend/dist`

#### 手动部署
```bash
# 1. 构建项目
cd frontend
pnpm install
pnpm build

# 2. 使用 Netlify CLI
npm install -g netlify-cli
netlify login
netlify deploy --prod --dir=dist
```

### 传统服务器部署

适用于自有服务器或 VPS。

#### 步骤
```bash
# 1. 构建项目
cd frontend
pnpm install
pnpm build

# 2. 上传 dist 文件夹到服务器
scp -r dist/* user@server:/var/www/html/
```

#### Nginx 配置示例
```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/html;
    index index.html;
    
    # SPA 路由支持
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # 静态资源缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

## Supabase 后端设置

### 1. 创建 Supabase 项目
1. 访问 [Supabase Dashboard](https://supabase.com/dashboard)
2. 点击 "New Project"
3. 设置项目名称和密码
4. 等待项目创建完成

### 2. 获取 API 凭据
在 Supabase 项目设置中获取：
- **Project URL**: `https://your-project-id.supabase.co`
- **API Keys**: anon key 和 service_role key

### 3. 数据库设置

#### 方法 A: 使用 Supabase CLI（推荐）
```bash
# 1. 安装并登录 Supabase CLI
supabase login

# 2. 连接项目
supabase link --project-ref your-project-id

# 3. 推送数据库结构
supabase db push

# 4. 部署 Edge Functions
supabase functions deploy --no-verify-jwt
```

#### 方法 B: 手动执行 SQL
1. 在 Supabase SQL Editor 中执行 `supabase/schema.sql`
2. 手动创建 Edge Functions

### 4. 环境变量配置
在 Supabase Edge Functions 中设置：
- `OPENAI_API_KEY`: 您的 OpenAI API 密钥
- `SUPABASE_URL`: 项目 URL
- `SUPABASE_SERVICE_ROLE_KEY`: Service Role Key

### 5. 存储桶设置
```sql
-- 在 SQL Editor 中执行
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'story-images',
    'story-images',
    true,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
);
```

## 环境变量配置

### 前端环境变量（frontend/.env.local）
```env
# 必要配置
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# 可选配置
VITE_APP_NAME="童话故事生成器"
VITE_APP_VERSION="1.0.0"
VITE_DEBUG_MODE=false
```

### Supabase Edge Functions 环境变量
```env
# 在 Supabase Dashboard 中设置
OPENAI_API_KEY=sk-...
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### OpenAI API Key 获取
1. 访问 [OpenAI Platform](https://platform.openai.com/api-keys)
2. 点击 "Create new secret key"
3. 保存并安全存储密钥

## 性能优化

### CDN 配置
- 使用 CloudFlare 或其他 CDN 服务
- 配置适当的缓存策略

### 数据库优化
- 定期清理过期数据
- 设置合适的连接池大小

### 图片优化
- 使用 WebP 格式
- 实施图片压缩
- 设置 CDN 缓存

## 故障排除

### 常见问题

#### 1. 构建失败
```bash
# 清理缓存
cd frontend
rm -rf node_modules .vite dist
pnpm install
pnpm build
```

#### 2. Supabase 连接失败
- 检查环境变量是否正确
- 确认 Supabase 项目状态
- 检查网络连接

#### 3. OpenAI API 错误
- 检查 API Key 是否有效
- 确认账户余额充足
- 检查 API 限率

#### 4. 图片生成失败
- 检查 DALL-E 3 服务状态
- 验证提示词长度和内容
- 检查网络连接稳定性

### 日志查看

#### Supabase Edge Functions 日志
```bash
supabase functions logs --name generate-story-and-images-quick
supabase functions logs --name regenerate-image
```

#### 应用日志
- 打开浏览器开发者工具
- 查看 Console 和 Network 标签

### 性能问题

#### 加载缓慢
1. 检查网络连接
2. 优化图片大小
3. 启用浏览器缓存

#### 内存占用
1. 检查内存泄漏
2. 优化图片传输
3. 限制并发请求数

## 安全考虑

### API Key 管理
- 不要将 API Key 提交到版本控制
- 定期轮换 API Key
- 设置适当的 API 限率

### 数据安全
- 启用 Supabase RLS（行级安全）
- 实施数据备份策略
- 监控异常访问

### HTTPS 配置
- 生产环境必须使用 HTTPS
- 配置适当的 CSP 头
- 启用 HSTS

## 监控和维护

### 健康检查
- 设置 API 健康检查端点
- 监控数据库连接
- 检查 OpenAI API 状态

### 性能监控
- 使用 Vercel Analytics
- 配置 Supabase 监控
- 设置告警规则

### 备份策略
- 定期备份数据库
- 备份配置文件
- 测试恢复流程

---

ℹ️ **获取帮助**
- 查看 [README.md](../README.md) 了解更多信息
- 提交 [GitHub Issues](https://github.com/your-username/fairy-tale-generator-complete/issues) 报告问题
- 参考 [Supabase 文档](https://supabase.com/docs)
- 参考 [OpenAI API 文档](https://platform.openai.com/docs)