import os
import requests
import io
import zipfile
import time

class MinerUService:
    def __init__(self):
        # Read API Token from environment variable
        self.api_token = os.environ.get("MINERU_API_TOKEN", "")
        self.api_base = "https://mineru.net/api/v4"

    def upload_file_to_temp_host(self, file_path: str) -> str:
        """
        Uploads a local file to tmpfiles.org and returns a direct public download URL.
        This allows the public MinerU API to access local PDF documents.
        """
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Local file not found: {file_path}")

        print(f"Uploading local file {file_path} to tmpfiles.org for extraction...")
        url = "https://tmpfiles.org/api/v1/upload"
        
        with open(file_path, "rb") as f:
            response = requests.post(url, files={"file": f}, timeout=60)
            
        if response.status_code != 200:
            raise Exception(f"Failed to upload file to temp host: {response.text}")
            
        res_data = response.json()
        if res_data.get("status") != "success":
            raise Exception(f"Temp host upload returned unsuccessful status: {res_data}")
            
        viewer_url = res_data["data"]["url"]
        
        # Convert viewer URL to direct download URL
        # e.g., 'https://tmpfiles.org/12345/example.pdf' -> 'https://tmpfiles.org/dl/12345/example.pdf'
        direct_url = viewer_url.replace("https://tmpfiles.org/", "https://tmpfiles.org/dl/")
        print(f"File uploaded successfully. Public temporary download link: {direct_url}")
        return direct_url

    def create_extract_task(self, pdf_url: str) -> str:
        """
        Submits a PDF extraction task to the MinerU API and returns the task_id.
        """
        if not self.api_token:
            raise ValueError("MinerU API Token is not configured. Please set the MINERU_API_TOKEN environment variable.")

        print(f"Submitting MinerU extraction task for: {pdf_url}")
        endpoint = f"{self.api_base}/extract/task"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_token}"
        }
        payload = {
            "url": pdf_url,
            "model_version": "vlm"
        }

        response = requests.post(endpoint, headers=headers, json=payload, timeout=30)
        
        if response.status_code != 200:
            raise Exception(f"MinerU API Error (HTTP {response.status_code}): {response.text}")
            
        res_json = response.json()
        if res_json.get("code") != 0:
            raise Exception(f"MinerU task creation failed: {res_json.get('msg')}")
            
        task_id = res_json["data"]["task_id"]
        print(f"MinerU task created successfully. Task ID: {task_id}")
        return task_id

    def check_task_status(self, task_id: str) -> dict:
        """
        Queries the MinerU task status.
        """
        if not self.api_token:
            raise ValueError("MinerU API Token is not configured.")

        endpoint = f"{self.api_base}/extract/task/{task_id}"
        headers = {
            "Authorization": f"Bearer {self.api_token}"
        }

        response = requests.get(endpoint, headers=headers, timeout=20)
        if response.status_code != 200:
            raise Exception(f"MinerU API Status Check Error (HTTP {response.status_code}): {response.text}")
            
        res_json = response.json()
        if res_json.get("code") != 0:
            raise Exception(f"MinerU status check failed: {res_json.get('msg')}")
            
        return res_json["data"]

    def download_and_extract_markdown(self, zip_url: str) -> str:
        """
        Downloads the MinerU result ZIP archive, unzips it in memory,
        and returns the content of the layout Markdown file.
        Includes a robust retry loop for CDN propagation delays (502/404 errors)
        and SSL handshake fallback.
        """
        print(f"Downloading extraction results zip from: {zip_url}")
        
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/zip, application/octet-stream, */*"
        }
        
        import urllib3
        urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
        
        max_retries = 5
        last_error = ""
        response = None
        
        for attempt in range(1, max_retries + 1):
            try:
                # Try standard HTTPS first
                response = requests.get(zip_url, headers=headers, verify=True, timeout=60)
                if response.status_code == 200:
                    break
                else:
                    last_error = f"HTTP {response.status_code}"
                    print(f"CDN returned {response.status_code} (attempt {attempt}/{max_retries}). Retrying in 3s...")
                    time.sleep(3)
            except Exception as e:
                # Catch SSL / Handshake issues
                if "SSL" in str(e) or "UNEXPECTED_EOF" in str(e) or "SSLEOFError" in str(e) or "eof" in str(e).lower():
                    print(f"SSL issue encountered ({e}). Attempting plain HTTP fallback...")
                    try:
                        http_url = zip_url.replace("https://", "http://")
                        response = requests.get(http_url, headers=headers, timeout=60)
                        if response.status_code == 200:
                            break
                        else:
                            last_error = f"HTTP {response.status_code} (HTTP fallback)"
                            print(f"HTTP fallback returned {response.status_code} (attempt {attempt}/{max_retries}). Retrying in 3s...")
                            time.sleep(3)
                    except Exception as http_err:
                        print(f"Plain HTTP download also failed ({http_err}). Trying HTTPS verify=False...")
                        try:
                            response = requests.get(zip_url, headers=headers, verify=False, timeout=60)
                            if response.status_code == 200:
                                break
                            else:
                                last_error = f"HTTP {response.status_code} (verify=False)"
                                time.sleep(3)
                        except Exception as ssl_err:
                            last_error = str(ssl_err)
                            time.sleep(3)
                else:
                    last_error = str(e)
                    time.sleep(3)
                    
        if not response or response.status_code != 200:
            raise Exception(f"Failed to download zip from {zip_url} after {max_retries} attempts. Last error: {last_error}")

        # Unzip in-memory
        zip_file_bytes = io.BytesIO(response.content)
        with zipfile.ZipFile(zip_file_bytes) as z:
            # Find the main Markdown file in the archive
            md_files = [f for f in z.namelist() if f.endswith(".md")]
            if not md_files:
                raise Exception("No Markdown (.md) file found in the extracted ZIP archive.")
            
            # Prefer 'full.md' or the shortest path in case of multiple files
            md_file_to_read = md_files[0]
            for f in md_files:
                if "full.md" in f or f.endswith("/full.md"):
                    md_file_to_read = f
                    break
                    
            print(f"Found Markdown file: {md_file_to_read}. Extracting contents...")
            with z.open(md_file_to_read) as f:
                markdown_text = f.read().decode("utf-8")
                
            return markdown_text

mineru_service = MinerUService()
