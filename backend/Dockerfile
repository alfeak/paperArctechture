FROM python:3.10-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy app code
COPY app/ ./app/

# Run script that parses CLI args
COPY run.py .

# Expose port
EXPOSE 8000

# Use ENTRYPOINT so we can pass args from docker run
ENTRYPOINT ["python", "run.py"]
