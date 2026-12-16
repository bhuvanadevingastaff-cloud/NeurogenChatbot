from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.chatbot_service import ask_neurogen

# ==========================================
# 1. CREATE FASTAPI APPLICATION
# ==========================================

app = FastAPI(
    title="NeuroGen Website Chatbot API",
    description="Website-only information assistant for NeuroGen AI Academy",
    version="1.0.0"
)

# ==========================================
# 2. CORS CONFIGURATION
# ==========================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"]
)

# ==========================================
# 3. REQUEST MODEL
# ==========================================

class ChatRequest(BaseModel):

    question: str = Field(
        ...,
        min_length=1,
        max_length=1000
    )


# ==========================================
# 4. ROOT ENDPOINT
# ==========================================

@app.get("/")
def home():

    return {
        "message": "NeuroGen Chatbot API is running",
        "status": "success"
    }


# ==========================================
# 5. HEALTH CHECK
# ==========================================

@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "service": "NeuroGen Website Chatbot"
    }


# ==========================================
# 6. CHATBOT API
# ==========================================

@app.post("/chat")
def chat(request: ChatRequest):

    question = request.question.strip()

    if not question:

        return {
            "status": "show_form",
            "answer": None,
            "sources": []
        }

    # Send question to chatbot service
    result = ask_neurogen(question)

    # Return structured response
    if result.get("status") == "answer":

        return {
            "status": "answer",
            "answer": result.get("answer"),
            "sources": result.get("sources", [])
        }

    # Unsupported or unrelated question
    # Frontend must display ONLY the enquiry form
    return {
        "status": "show_form",
        "answer": None,
        "sources": []
    }