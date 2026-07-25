import argparse
import os
import uvicorn

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run the Paper Reader Backend")
    parser.add_argument("--auth-user", type=str, help="Basic Auth Username")
    parser.add_argument("--auth-pass", type=str, help="Basic Auth Password")
    parser.add_argument("--api-key", type=str, help="DeepSeek API Key")
    parser.add_argument("--model", type=str, help="DeepSeek Model (e.g., deepseek-v4-pro)")
    parser.add_argument("--mineru-token", type=str, help="MinerU API Token")
    args = parser.parse_args()

    # Apply arguments to environment variables so that the app modules can read them
    if args.auth_user:
        os.environ["AUTH_USER"] = args.auth_user
    if args.auth_pass:
        os.environ["AUTH_PASS"] = args.auth_pass
    if args.api_key:
        os.environ["DEEPSEEK_API_KEY"] = args.api_key
    if args.model:
        os.environ["DEEPSEEK_MODEL"] = args.model
    if args.mineru_token:
        os.environ["MINERU_API_TOKEN"] = args.mineru_token

    # Run uvicorn server
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000)
