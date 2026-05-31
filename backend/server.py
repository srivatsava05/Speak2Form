from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from nlp_engine import extract_form_entities, transcribe_audio

app = FastAPI(title="Speak2Form AI Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Define the exact JSON structure we expect from React
class TextPayload(BaseModel):
    text: str

@app.post("/api/v1/process-text")
async def process_text(payload: TextPayload):
    if not payload.text or len(payload.text.strip()) == 0:
        raise HTTPException(status_code=400, detail="No text provided")

    # Pass the text to your spaCy engine
    extracted_data = extract_form_entities(payload.text)
    
    return {
        "status": "success",
        "data": extracted_data
    }

@app.post("/api/v1/process-audio")
async def process_audio(file: UploadFile = File(...)):
    if not file.filename.endswith('.wav'):
        raise HTTPException(status_code=400, detail="Only WAV files are supported")
    
    content = await file.read()
    transcript = transcribe_audio(content)
    
    if not transcript:
        raise HTTPException(status_code=400, detail="Could not transcribe audio or no speech detected")
        
    extracted_data = extract_form_entities(transcript)
    
    return {
        "status": "success",
        "transcript": transcript,
        "data": extracted_data
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)