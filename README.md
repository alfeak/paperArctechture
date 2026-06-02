# Paper Reader & AI Assistant 📚🧠

这是一个智能化的 PDF 论文库与阅读辅助工具。它可以帮助你集中管理 PDF 论文，并在阅读时提供 **DeepSeek 大模型** 的划线翻译和深度问答支持。

## ✨ 核心特性

- **文档管理**: 列表化存储你的学术 PDF，支持本地持久化。
- **划线交互**: 使用侧边栏展示划线区块的内容。
- **区块翻译**: 内置 DeepSeek 大模型支持，提供严谨的学术级中文翻译。
- **智能对话与反思流**: 在侧边栏记录关于论文片段的思考备注，一键发送给大模型探讨，并将历史聊天和见解保存下来，供日后反思。

## 🛠️ 技术栈

- **前端**: React / Next.js / Tailwind CSS / shadcn ui / react-pdf
- **后端**: Python / FastAPI / PyMuPDF / SQLAlchemy / OpenAI SDK
- **数据库**: SQLite (轻量级，数据与 PDF 一起存储在 `/data` 目录)
- **容器化**: Docker & Docker Compose

---

## 🚀 部署与启动 (推荐使用 Docker)

为了获得最简单的体验，我们强烈推荐使用 Docker Compose 进行一键启动。

系统通过 **环境变量 (CLI 命令)** 直接控制用户的账号密码以及 DeepSeek API 密钥，无需在代码中写死或修改配置文件。

### 1. 启动服务

请在项目根目录下打开终端 (CMD 或 PowerShell)，将 `<YOUR_DEEPSEEK_API_KEY>` 替换为你自己的 DeepSeek API 密钥，然后执行以下命令：

**Windows PowerShell**:
```powershell
$env:AUTH_USER="admin"
$env:AUTH_PASS="admin123"
$env:DEEPSEEK_API_KEY="<YOUR_DEEPSEEK_API_KEY>"
$env:DEEPSEEK_MODEL="deepseek-v4-pro"
docker-compose up --build -d
```

**Linux / macOS / Git Bash**:
```bash
AUTH_USER="admin" \
AUTH_PASS="admin123" \
DEEPSEEK_API_KEY="<YOUR_DEEPSEEK_API_KEY>" \
DEEPSEEK_MODEL="deepseek-v4-pro" \
docker-compose up --build -d
```

### 2. 访问应用

服务启动完成后，在浏览器中打开：
👉 **http://localhost:3000**

当系统提示需要进行身份验证时，请输入你在启动命令中设置的账号和密码 (例如 `admin` 和 `admin123`)。

---

## 📂 目录结构

```text
paperArctechture/
├── backend/            # FastAPI 后端服务
│   ├── app/            # 核心业务代码 (路由, 数据库模型, LLM 服务)
│   ├── requirements.txt# Python 依赖
│   └── Dockerfile      # 后端 Docker 构建脚本
├── frontend/           # Next.js 前端应用
│   ├── src/            # React 组件和页面
│   ├── package.json    # Node 依赖
│   └── Dockerfile      # 前端 Docker 构建脚本
├── data/               # (运行后生成) 存放 SQLite 数据库与上传的 PDF
├── docker-compose.yml  # Docker 集群编排配置
└── README.md           # 项目说明
```

## ⚙️ 本地开发环境说明

如果你想在本地不使用 Docker 进行开发：

1. **后端**:
   ```bash
   cd backend
   pip install -r requirements.txt
   
   # 设置必需的环境变量
   export DEEPSEEK_API_KEY="<YOUR_DEEPSEEK_API_KEY>"
   export AUTH_USER="admin"
   export AUTH_PASS="admin123"
   
   uvicorn app.main:app --reload --port 8000
   ```

2. **前端**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   前端服务将运行在 `http://localhost:3000`。
