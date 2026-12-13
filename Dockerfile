# Root-context image for Fly.io deployments.
FROM python:3.11-slim

# Install build essentials (gcc) – needed for some wheels
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential gcc && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend

# Install Python dependencies (backend/requirements.txt)
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy the repository, including the backend application package.
COPY . .

# Fly.io will map $PORT, but we use the internal port 8000 as declared in fly.toml
ENV PORT=8000
EXPOSE 8000

# Run the FastAPI app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
