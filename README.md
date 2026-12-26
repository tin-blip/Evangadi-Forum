
Evangadi Forum – AI-Powered Discussion Platform

An interactive discussion platform that enables users to connect, share knowledge, and explore information through an AI-powered PDF question-answering system.

Features

- User Authentication: Secure user registration and login.
- Discussion Platform: Create and participate in community discussions.
- AI-Powered PDF Q&A: Upload PDF documents and ask questions about their content.
- Document Management: View, access, search, and delete uploaded documents.
- Protected Routes: Authenticated access to user-specific resources.

Technology Stack

Layer| Technologies
Frontend| React, Vite, JavaScript, CSS
Backend| Node.js, Express.js
Database| MySQL
Authentication| JSON Web Tokens (JWT), bcrypt
AI Integration| Google Gemini API
Document Processing| PDF parsing, Retrieval-Augmented Generation (RAG)

Project Structure

ai-forum-project/
│
├── backend/
│   ├── db/
│   ├── src/
│   ├── index.js
│   ├── package.json
│   ├── package-lock.json
│   ├── .env.example
│   └── .gitignore
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   ├── vitest.config.js
│   ├── eslint.config.js
│   ├── .env.example
│   └── .gitignore
│
├── .gitignore
└── [README.md](https://readme.md/)

Getting Started

Prerequisites

- Node.js and npm
- MySQL
- Google Gemini API key

1. Clone the Repository

git clone https://[github.com/tin-blip/Evangadi-Forum.git](https://github.com/tin-blip/Evangadi-Forum.git)
cd [Evangadi-Forum](https://github.com/tin-blip/Evangadi-Forum.git)

2. Configure the Backend

cd backend
npm install

Create a ".env" file using ".env.example" as a template and configure the required environment variables, including your database credentials, Gemini API key, and JWT secret.

3. Configure the Database

Create the MySQL database and execute the SQL statements in:

backend/db/schema.sql

Ensure your database configuration matches your local MySQL setup.

4. Start the Backend

npm run dev

5. Configure and Start the Frontend

Open a second terminal:

cd frontend
npm install

Create a ".env" file using ".env.example" as a template, then configure the frontend API URL.

Start the development server:

npm run dev

Open the local URL displayed in your terminal.

Environment Variables

Configure the following in your local environment files. Never commit actual API keys, passwords, or secrets.

- Database connection credentials
- "GEMINI_API_KEY"
- "JWT_SECRET"
- Frontend API base URL

Refer to the respective ".env.example" files for the required variable names.

Architecture

The application follows a client-server architecture:

- Frontend: Handles the user interface and interactions.
- Backend: Manages authentication, API requests, document processing, and AI integration.
- MySQL: Stores application data and document metadata.
- Gemini API: Powers AI-assisted question answering.

Contributors

Developed collaboratively as part of the Evangadi AI Powered Full-Stack Development Program.
