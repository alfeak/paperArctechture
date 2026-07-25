# Paper Reader & AI Assistant 📚🧠

这是一个智能化的学术论文管理、高精度解析与阅读辅助系统。本工具集成 **MinerU / MagicPDF** 专业云端排版公式提取接口，将学术 PDF 论文完美解析为 Markdown 格式呈现，并支持 **DeepSeek 大模型** 的划线翻译、智能对话与反思笔记，助你高效啃透每一篇顶会论文！

---

## ✨ 核心特性

- **多渠道导入**: 
  - 支持本地学术 PDF 文件的快速上传；
  - **NEW**: 支持 arXiv 页面链接（如 `https://arxiv.org/abs/2403.05530`）或公网直链的导入，系统会**通过 ArXiv 官方 API 自动爬取并填充论文真实标题**。
- **高精度公式排版解析 (MinerU)**: 调用业界一流的 MinerU 云端多模态排版服务，超强还原文本列表、LaTeX 数学公式、多行表格等细节。本地 PDF 会自动通过安全临时托管（`tmpfiles.org`）获取公网 URL 以供解析，并在内存流中解压获取 Markdown 内容。
- **异步解析与轮询**: 解析任务在后台独立线程运行，不阻塞任何前端操作。前端会自动发起状态轮询（`未解析`、`解析中`、`解析失败`、`已解析`）。
- **极速 Markdown 阅读**: 告别笨重的 PDF 渲染器，直接阅读极速加载、排版精细的 Markdown 文章，支持舒适自然的文本选中与高亮。
- **划词交互 (DeepSeek)**: 选中文本自动同步至侧边栏，支持学术级翻译。
- **对话反思流**: 支持针对特定划词输入您的个人思考备注，一键发送给 DeepSeek 进行学术探讨，历史对话见解将被持久化归档，方便日后温故知新。

---

## 🛠️ 技术栈

- **前端**: React / Next.js / Tailwind CSS / Lucide Icons
- **后端**: Python / FastAPI / SQLAlchemy / Requests / OpenAI SDK
- **解析核心**: MinerU / MagicPDF API
- **数据库**: SQLite (轻量级，数据自动持久化在 `/data` 目录)
- **容器化**: Docker & Docker Compose

---

## 🚀 部署与启动 (推荐使用 Docker)

系统完全通过 **环境变量 (CLI 启动命令)** 直接控制用户的基本登录凭证、DeepSeek API Key 以及 MinerU API Token，无需修改代码或配置文件。

### 1. 启动服务

请在项目根目录下打开终端 (CMD 或 PowerShell)，替换以下占位符并执行命令：

**Windows PowerShell**:
```powershell
$env:AUTH_USER="admin"
$env:AUTH_PASS="admin123"
$env:DEEPSEEK_API_KEY="<YOUR_DEEPSEEK_API_KEY>"
$env:DEEPSEEK_MODEL="deepseek-v4-pro"
$env:MINERU_API_TOKEN="<YOUR_MINERU_TOKEN>" # 从 mineru.net 注册获取

docker-compose up --build -d
```

**Linux / macOS / Git Bash**:
```bash
AUTH_USER="admin" \
AUTH_PASS="admin123" \
DEEPSEEK_API_KEY="<YOUR_DEEPSEEK_API_KEY>" \
DEEPSEEK_MODEL="deepseek-v4-pro" \
MINERU_API_TOKEN="<YOUR_MINERU_TOKEN>" \
docker-compose up --build -d
```

### 2. 访问应用

服务启动完成后，在浏览器中打开：
👉 **http://localhost:3007**

当系统提示需要进行身份验证时，请输入你在启动命令中设置的账号和密码 (例如 `admin` 和 `admin123`)。

---

## 📂 目录结构

```text
paperArctechture/
├── backend/            # FastAPI 后端服务
│   ├── app/            # 核心业务代码 (路由, 数据库模型, 迁移, MinerU服务, LLM)
│   ├── requirements.txt# Python 依赖
│   └── Dockerfile      # 后端 Docker 构建脚本
├── frontend/           # Next.js 前端应用
│   ├── src/            # React 组件和页面 (内建极简 Markdown 渲染器)
│   ├── package.json    # Node 依赖
│   └── Dockerfile      # 前端 Docker 构建脚本
├── data/               # (运行后生成) 存放 SQLite 数据库与上传的 PDF 缓存
├── docker-compose.yml  # Docker 集群编排配置
└── README.md           # 本说明文件
```

---

## ⚙️ 本地开发环境说明

如果你想在本地不使用 Docker 进行调试：

1. **后端**:
   ```bash
   cd backend
   pip install -r requirements.txt
   
   # 设置必需的环境变量
   export AUTH_USER="admin"
   export AUTH_PASS="admin123"
   export DEEPSEEK_API_KEY="<YOUR_DEEPSEEK_API_KEY>"
   export DEEPSEEK_MODEL="deepseek-v4-pro"
   export MINERU_API_TOKEN="<YOUR_MINERU_TOKEN>"
   
   python run.py --auth-user admin --auth-pass admin123 --api-key YOUR_DEEPSEEK_KEY --mineru-token YOUR_MINERU_TOKEN
   ```

2. **前端**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   前端服务将运行在 `http://localhost:3000` (开发模式)。
