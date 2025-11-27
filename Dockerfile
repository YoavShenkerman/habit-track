FROM python:3.11-slim

# Setting working directory
WORKDIR /app

# Setting environment variables
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Dependencies installation
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copying project files
COPY backend/ ./backend/

# Exposing port
EXPOSE 8000

# Command to run the application
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]