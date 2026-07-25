import os
from openai import OpenAI

class LLMService:
    def __init__(self):
        # Fallback to empty string or default if not provided, though it should be set via Docker
        self.api_key = os.environ.get("DEEPSEEK_API_KEY", "")
        self.model = os.environ.get("DEEPSEEK_MODEL", "deepseek-v4-pro")
        
        self.client = OpenAI(
            api_key=self.api_key or "DUMMY_KEY",
            base_url="https://api.deepseek.com"
        )

    def translate_block(self, text: str) -> str:
        if not self.api_key:
            return "API Key not configured. Translation unavailable."
            
        prompt = f"你是一个顶级的学术翻译专家，请将以下学术论文片段翻译成流畅的中文，保持学术严谨性：\n\n{text}"
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are a helpful academic translation assistant."},
                    {"role": "user", "content": prompt}
                ],
                max_tokens=1024,
                temperature=0.3
            )
            return response.choices[0].message.content
        except Exception as e:
            return f"Translation Error: {str(e)}"

    def chat_with_block(self, block_text: str, user_note: str) -> str:
        if not self.api_key:
            return "API Key not configured. Chat unavailable."
            
        prompt = f"基于以下学术论文片段和我的思考备注，请给出专业的解答或见解：\n\n【论文片段】\n{block_text}\n\n【我的备注】\n{user_note}"
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are a knowledgeable academic advisor and research partner."},
                    {"role": "user", "content": prompt}
                ],
                max_tokens=2048,
                temperature=0.7
            )
            return response.choices[0].message.content
        except Exception as e:
            return f"Chat Error: {str(e)}"

llm_service = LLMService()
