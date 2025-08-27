# 童话故事生成器 - 本地部署成功！

## ✅ 部署状态

本地开发服务器已成功启动！

- **访问地址**: http://localhost:5173/
- **服务状态**: 运行中
- **启动时间**: 1.6秒

## 🚀 快速访问

1. 打开浏览器访问: **http://localhost:5173/**
2. 您将看到童话故事生成器的主界面

## ⚠️ 重要配置（必须完成）

### 1. 配置Supabase（必需）

您需要先设置Supabase才能使用生成功能：

1. **创建Supabase账号**
   - 访问 https://supabase.com
   - 注册免费账号

2. **创建新项目**
   - 点击 "New Project"
   - 设置项目名称和密码
   - 选择距离最近的区域
   - 等待项目创建（约2分钟）

3. **获取项目凭据**
   - 进入项目设置 > API
   - 复制以下信息：
     - Project URL (类似: https://xxxxx.supabase.co)
     - anon public key (以eyJ开头的长字符串)

4. **更新本地配置**
   编辑 `frontend/.env.local` 文件：
   ```
   VITE_SUPABASE_URL=你的Project URL
   VITE_SUPABASE_ANON_KEY=你的anon key
   ```

5. **设置数据库**
   - 在Supabase SQL编辑器中运行 `supabase/schema.sql` 的内容
   - 这会创建必要的数据表

### 2. 配置OpenAI API（必需）

1. **获取API密钥**
   - 访问 https://platform.openai.com/api-keys
   - 创建新的API密钥
   - 确保账户有余额（需要GPT-4o和DALL-E 3权限）

2. **部署Edge Function**
   在Supabase项目中：
   - 进入 Functions 页面
   - 创建新函数 `generate-story-and-images-quick`
   - 复制 `supabase/functions/generate-story-and-images-quick/index.ts` 的内容
   - 设置环境变量：
     - OPENAI_API_KEY = 你的OpenAI密钥
     - SUPABASE_URL = 项目URL
     - SUPABASE_SERVICE_ROLE_KEY = service_role密钥

### 3. 修复图片存储问题（推荐）

当前代码存在图片URL过期问题，建议修改Edge Function以永久存储图片：

1. 在Edge Function中添加图片下载和上传到Storage的逻辑
2. 确保图片保存到 `story-images` bucket
3. 返回永久的Storage URL而非临时DALL-E URL

## 📝 测试流程

1. **刷新页面** (Ctrl+F5)
2. **输入故事信息**：
   - 主角姓名
   - 年龄（3-15岁）
   - 性别
   - 选择故事伙伴
   - 选择故事类型
3. **点击"生成故事"**
4. **等待生成**（约30-60秒）
5. **查看生成的故事和插图**

## 🛠️ 常见问题

### 问题1: 无法连接到Supabase
- 检查 `.env.local` 中的配置是否正确
- 确保Supabase项目已启动
- 刷新页面重试

### 问题2: 生成故事失败
- 检查OpenAI API密钥是否有效
- 确认账户余额充足
- 查看浏览器控制台错误信息

### 问题3: 图片无法显示
- 这是已知问题：DALL-E URL会过期
- 需要修改后端代码以永久存储图片
- 临时解决：生成后立即查看

## 💰 成本估算

每个完整故事的API成本：
- GPT-4o文本生成: ~$0.01-0.02
- DALL-E 3图片生成: ~$0.24 (6张×$0.04)
- **总计**: 约$0.25-0.30/故事

## 🔄 停止和重启

**停止服务器**:
- 在终端按 `Ctrl+C`

**重新启动**:
```bash
cd frontend
npm run dev
```

## 📚 下一步

1. 完成Supabase和OpenAI配置
2. 测试故事生成功能
3. 考虑修复图片存储问题
4. 可选：使用Docker部署生产版本

---

**需要帮助？** 查看项目README.md或部署指南docs/deployment-guide.md