# 童话故事生成器 - 完整项目包

一个基于AI的儿童童话故事生成器，使用GPT-4o生成文本内容，DALL-E 3生成精美插图。

## 项目特性

### 核心功能
- 智能故事生成：基于用户输入生成个性化童话故事
- 精美插图生成：为每个故事页面生成匹配的插图
- 响应式设计：完美适配手机和平板设备
- 故事管理：保存和管理用户的故事作品
- 图片重新生成：支持重新生成不满意的插图

### 技术栈
- **前端**: React 18 + TypeScript + TailwindCSS + Vite
- **后端**: Supabase (数据库 + Edge Functions)
- **AI服务**: OpenAI GPT-4o + DALL-E 3
- **部署**: 支持Docker、Vercel、Netlify等多种部署方式

## 快速开始

### 环境要求
- Node.js 18+
- pnpm 或 npm
- Docker (可选)

### 本地开发

1. **克隆项目**
```bash
git clone <项目地址>
cd fairy-tale-generator-complete
```

2. **安装依赖**
```bash
cd frontend
pnpm install
```

3. **配置环境变量**
```bash
cp .env.example .env.local
# 编辑 .env.local 填入必要的配置
```

4. **启动开发服务器**
```bash
pnpm dev
```

### 生产部署

#### 方式1: Docker部署
```bash
docker build -t fairy-tale-generator .
docker run -p 3000:3000 fairy-tale-generator
```

#### 方式2: Vercel部署
```bash
vercel --prod
```

#### 方式3: 传统服务器部署
```bash
pnpm build
pnpm preview
```

## 项目结构

```
fairy-tale-generator-complete/
├── frontend/                 # 前端应用
│   ├── src/
│   │   ├── components/       # React组件
│   │   ├── pages/           # 页面组件
│   │   ├── services/        # API服务
│   │   ├── utils/           # 工具函数
│   │   └── types/           # TypeScript类型
│   ├── public/              # 静态资源
│   └── package.json
├── supabase/                # 后端服务
│   ├── functions/           # Edge Functions
│   ├── migrations/          # 数据库迁移
│   └── schema.sql           # 数据库结构
├── docker/                  # Docker配置
├── docs/                    # 文档
└── deploy/                  # 部署脚本
```

## 配置说明

### 必要的环境变量

**前端环境变量** (.env.local):
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Supabase环境变量**:
```env
OPENAI_API_KEY=your_openai_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

### API密钥获取

1. **OpenAI API Key**
   - 访问 https://platform.openai.com/api-keys
   - 创建新的API密钥
   - 确保账户有足够的余额使用GPT-4o和DALL-E 3

2. **Supabase项目**
   - 访问 https://supabase.com/dashboard
   - 创建新项目
   - 从项目设置中获取URL和密钥

## 数据库设置

1. **运行数据库迁移**
```bash
supabase db reset --linked
supabase functions deploy
```

2. **设置存储桶**
```bash
# 创建图片存储桶
supabase storage create story-images --public
```

## 功能说明

### 故事生成流程
1. 用户输入主角信息（姓名、年龄、性别）
2. 选择故事伙伴（动物朋友、人物角色等）
3. 选择故事主题（冒险、成长、友谊等）
4. AI生成6页完整故事内容
5. 为每页生成匹配的插图
6. 保存到用户的故事历史记录

### 图片生成特性
- 基于页面内容智能生成提示词
- 保持角色外观一致性
- 支持重新生成不满意的图片
- 自动优化提示词以获得最佳效果

## 移动端适配

- 完全响应式设计
- 触摸友好的交互
- 优化的移动端阅读体验
- 支持手势操作

## 性能优化

- 代码分割和懒加载
- 图片压缩和优化
- CDN加速
- 缓存策略
- 错误边界处理

## 故障排除

### 常见问题

1. **图片生成失败**
   - 检查OpenAI API密钥是否正确
   - 确认账户余额充足
   - 查看Edge Function日志

2. **故事保存失败**
   - 检查Supabase连接
   - 确认数据库表已正确创建
   - 检查权限设置

3. **页面加载错误**
   - 清除浏览器缓存
   - 检查网络连接
   - 查看浏览器控制台错误

### 日志查看
```bash
# 查看Supabase Edge Function日志
supabase functions logs --name generate-story-and-images-quick

# 查看应用日志
pnpm logs
```

## 开发指南

### 添加新的故事主题
1. 编辑 `src/data/plotTypes.ts`
2. 添加新的主题配置
3. 更新类型定义

### 自定义角色类型
1. 修改 `src/data/characterTypes.ts`
2. 添加新的角色选项
3. 更新生成逻辑

### 调整图片风格
1. 编辑Edge Function中的样式提示词
2. 测试不同的提示词组合
3. 优化生成效果

## 贡献指南

1. Fork项目
2. 创建功能分支
3. 提交改动
4. 发起Pull Request

## 许可证

MIT License - 详见 LICENSE 文件

## 支持

如果遇到问题，请：
1. 查看文档和FAQ
2. 搜索已有的Issues
3. 提交新的Issue

## 更新日志

### v1.0.0
- 初始版本发布
- 支持故事生成和插图生成
- 移动端适配
- 基础的用户管理功能

---

**技术支持**: 如需帮助，请查阅docs目录下的详细文档