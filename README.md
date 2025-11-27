# 🚀 Social Habit Tracker


> **A full-stack mobile application designed to help users build consistency through habit tracking and social accountability.**

[![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/redis-%23DD0031.svg?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Docker](https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Gemini API](https://img.shields.io/badge/Gemini_API-8E75B2?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)

## 📖 About The Project

This project addresses the challenge of maintaining personal habits by introducing a **social competitive element**. Users can create habits, track their daily progress, and join groups to compete with friends.

The application demonstrates a robust **Client-Server architecture**, utilizing modern backend technologies for performance and scalability, and a reactive mobile frontend.

### Key Features
* **🔐 Secure Authentication:** Full sign-up/login flow using **JWT (JSON Web Tokens)** for stateless and secure session management.
* **📋 Habit Management:** Create, read, update, and delete (CRUD) personal habits with specific goals.
* **🤖 AI Weekly Summary:** Smart personalized analysis of user activity powered by **Gemini API**, providing weekly insights and motivation.
* **👥 Social Groups:** Create or join groups to share progress and compete on leaderboards.
* **⚡ High Performance:** Async backend architecture handling concurrent requests efficiently.
---
## 🛠️ Tech Stack

### Backend & Infrastructure
* **Programming Language:** Python 
* **Framework:** FastAPI - High-performance async web framework.
* **Database:** PostgreSQL (Relational Data).
* **Caching:** Redis (Used for caching and session efficiency).
* **Containerization:** Docker & Docker Compose for consistent dev/prod environments.
* **ORM:** SQLAlchemy.
* **Validation:** Pydantic models.
* **AI Integration:** Google Gemini API (Generative AI for summaries).

### Frontend (Mobile)
* **Programming Language:** TypeScript
* **Framework:** React Native.
* **Platform:** Expo (Managed workflow).
* **Routing:** Expo Router (File-based routing).
* **HTTP Client:** Axios.
* **State Management:** React Hooks.
---
## ⚙️ Installation & Setup

### Prerequisites
* Docker & Docker Compose (Recommended)
* Node.js (for Client)


### Step 1: Clone the Repository 📥
```bash
git clone [https://github.com/your-username/habit-tracker.git](https://github.com/your-username/habit-tracker.git)
cd habit-tracker
```

### Step 2: Configure Environment Variables 🔑
Create a .env file in the root directory (where docker-compose.yml is located). Copy the following configuration:
```bash
# Database Configuration (Docker service name is 'db')
DATABASE_URL=postgresql://postgres:password@db:5432/habittracker

# Security
SECRET_KEY=your_secret_key_here

# AI Integration
GEMINI_API_KEY=your_google_gemini_api_key

# Redis Settings
REDIS_URL=redis://redis:6379/0

# API URL
API_URL=http://localhost:8000
```


### Step 3: Email Configuration (Choose Option A or B) 📧

#### (Option A): Disable Verification Emails & Login Block
Go to habit-tracker/backend/routes/auth.py.
Locate the login endpoint.
Comment out or remove these lines:
```bash
* 	if not db_user.is_verified:
		raise HTTPException(status_code=403, detail="Email not verified. Please check your email")
```

#### (Option B): Add Gmail Environment Variables
Add the next variables to the .env file you created at step 1:
```bash
# Mail Settings
MAIL_USERNAME=your_Gmail
# Generate App Password: Google Account -> Security -> 2-Step verification -> App Passwords
MAIL_PASSWORD=your_app_password
MAIL_FROM=your_Gmail
MAIL_PORT=587
MAIL_SERVER=smtp.gmail.com
MAIL_STARTTLS=True
MAIL_SSL_TLS=False
```



### Step 4: Quick Start with Docker (Backend) 🐳
The easiest way to spin up the Database, Redis, and API is using Docker Compose.

```bash
# Run services
docker-compose up --build
```

### Step 5: Frontend Setup (Mobile) 📱
```bash
# 1. Navigate to frontend directory
cd frontend

# 2. Install dependencies
npm install

# 3. Start the app
npx expo start
```








