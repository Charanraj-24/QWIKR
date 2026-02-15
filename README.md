# LearnFlow AI 🧠

AI-powered app that turns PDFs into interactive flashcards!

## Features
- 📄 Upload PDFs
- 🤖 AI generates flashcards
- 🎨 Beautiful animated UI
- 📚 Canvas LMS integration
- 💾 Save progress

## How to Run

1. Clone this repo
2. Install dependencies:
```bash
   cd backend && npm install
   cd ../frontend && npm install
```
3. Create `backend/.env` with your own API keys:
MONGODB_URI=your_mongodb_uri
JWT_SECRET=any_random_string
GROQ_API_KEY=your_groq_key
AWS_ACCESS_KEY_ID=your_aws_key
AWS_SECRET_ACCESS_KEY=your_aws_secret
AWS_REGION=us-east-1
S3_BUCKET_NAME=your_bucket_name
CANVAS_DOMAIN=gmu.instructure.com
4. Start backend: `cd backend && npm start`
5. Start frontend: `cd frontend && npm start`
6. Open http://localhost:3000

## Get API Keys (All Free!)
- Groq: https://console.groq.com
- MongoDB: https://cloud.mongodb.com
- AWS: https://aws.amazon.com

Made with ❤️ by CharanRaj Jayaraja