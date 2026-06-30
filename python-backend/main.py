import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from analyzer import analyze_stock_data, AnalysisRequest

# Load environment variables
load_dotenv()

app = FastAPI(
    title="Intelligent Stock Prediction Backend",
    description="Python FastAPI backend running Gemini AI / Heuristic models to analyze inventory trends.",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all origins for integration ease; can restrict to specific C# origin in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "Stock Prediction Agent Backend",
        "engine": "Gemini AI + Local Heuristics"
    }

@app.get("/health")
def health_check():
    api_key_configured = os.getenv("GEMINI_API_KEY") is not None and len(os.getenv("GEMINI_API_KEY").strip()) > 0
    return {
        "status": "healthy",
        "api_key_set": api_key_configured,
        "mode": "Gemini Engine" if api_key_configured else "Local Heuristics Fallback"
    }

@app.post("/api/predict")
def predict_stock(payload: AnalysisRequest):
    try:
        results = analyze_stock_data(payload)
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    # Get port from environment or default to 8000
    port = int(os.getenv("PORT", 8000))
    print(f"Starting server on port {port}...")
    uvicorn.run("main:app", host="127.0.0.1", port=port, reload=True)
