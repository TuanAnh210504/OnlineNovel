from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from gradio_client import Client, handle_file
from pydantic import BaseModel
import os
import shutil
import wave
import io
import asyncio

app = FastAPI()

# Initialize Gradio Client
# Assuming the user's IndexTTS is running on this URL
GRADIO_URL = "http://127.0.0.1:7860/"
try:
    client = Client(GRADIO_URL)
    print(f"Connected to IndexTTS at {GRADIO_URL}")
except Exception as e:
    print(f"Failed to connect to IndexTTS: {e}")
    client = None

class GenerateRequest(BaseModel):
    text: str
    style: str = "Neutral"
    alpha: float = 1.0
    ref_audio_path: str | None = None
    
    # Advanced Settings
    emo_control_method: str = "Same as the voice reference"
    emo_ref_path: str | None = None
    emo_weight: float = 0.65
    emo_text: str = ""
    emo_random: bool = False
    vec1: float = 0.0
    vec2: float = 0.0
    vec3: float = 0.0
    vec4: float = 0.0
    vec5: float = 0.0
    vec6: float = 0.0
    vec7: float = 0.0
    vec8: float = 0.0
    
    # Generation Params
    temperature: float = 0.8
    top_p: float = 0.8
    top_k: int = 30
    max_mel_tokens: int = 1500
    speed: float = 1.0 # Not directly supported by all models but we can pass it if API allows, or ignore
    length_penalty: float = 0.0
    num_beams: int = 1
    repetition_penalty: float = 10.0

def split_text_into_chunks(text, max_chars=300):
    """
    Simple splitting by punctuation to avoid cutting words.
    """
    if len(text) <= max_chars:
        return [text]
        
    chunks = []
    current_chunk = ""
    
    # Split by common sentence terminators
    sentences = text.replace('。', '.').replace('！', '!').replace('？', '?').replace('\n', ' ').split('.')
    
    for sentence in sentences:
        sentence = sentence.strip()
        if not sentence:
            continue
            
        # Add period back since we split by it (approximation)
        sentence += "."
        
        if len(current_chunk) + len(sentence) < max_chars:
            current_chunk += sentence + " "
        else:
            if current_chunk:
                chunks.append(current_chunk.strip())
            current_chunk = sentence + " "
            
            # Handle case where a single sentence is huge
            while len(current_chunk) > max_chars:
                # Force split at max_chars
                sub_chunk = current_chunk[:max_chars]
                # Try to find last space
                last_space = sub_chunk.rfind(' ')
                if last_space > 50: # Ensure we don't cut too early
                    sub_chunk = sub_chunk[:last_space]
                    current_chunk = current_chunk[last_space:].strip()
                else:
                    # No space found, just hard cut
                    current_chunk = current_chunk[max_chars:].strip()
                chunks.append(sub_chunk.strip())
                
    if current_chunk:
        chunks.append(current_chunk.strip())
        
    return chunks

def combine_wav_files(file_paths):
    """
    Concatenate multiple WAV files into a single stream.
    Requires all files to have same format.
    """
    if not file_paths:
        return None
        
    data = []
    params = None
    
    for path in file_paths:
        try:
            with wave.open(path, 'rb') as w:
                if params is None:
                    params = w.getparams()
                data.append(w.readframes(w.getnframes()))
        except Exception as e:
            print(f"Error reading wav {path}: {e}")
            
    if not data or not params:
        return None
        
    output = io.BytesIO()
    with wave.open(output, 'wb') as w:
        w.setparams(params)
        for frame in data:
            w.writeframes(frame)
            
    output.seek(0)
    return output

def get_file_data(path):
    if not path or not os.path.exists(path):
        return None
    filename = os.path.basename(path)
    size = os.path.getsize(path)
    return {
        "path": path,
        "url": None,
        "orig_name": filename,
        "size": size,
        "mime_type": "audio/wav",
        "meta": {"_type": "gradio.FileData"}
    }

@app.post("/generate")
async def generate_audio(request: Request, body: GenerateRequest):
    if not client:
        raise HTTPException(status_code=503, detail="IndexTTS Service not connected")

    print(f"Generating audio for: '{body.text[:30]}...'")
    
    # 1. Quick Disconnect Check
    if await request.is_disconnected():
        print("Client disconnected before start.")
        return

    try:
        prompt_audio = get_file_data(body.ref_audio_path)
        emotion_audio = get_file_data(body.emo_ref_path)

        # Use smaller chunks for better responsiveness
        chunks = split_text_into_chunks(body.text, max_chars=250) 
        generated_files = []
        
        for i, chunk in enumerate(chunks):
            # 2. Loop Disconnect Check
            if await request.is_disconnected():
                print("Client disconnected in loop. Stopping.")
                break

            print(f"Processing chunk {i+1}/{len(chunks)}...")
            
            job = None
            try:
                # Submit job to IndexTTS (Non-blocking)
                job = client.submit(
                    body.emo_control_method,
                    prompt_audio, chunk, emotion_audio,
                    body.emo_weight,
                    body.vec1, body.vec2, body.vec3, body.vec4,
                    body.vec5, body.vec6, body.vec7, body.vec8,
                    body.emo_text, body.emo_random,
                    120, True, body.top_p, body.top_k, body.temperature,
                    body.length_penalty, 1, body.repetition_penalty, body.max_mel_tokens,
                    fn_index=6
                )
                
                # 3. SMART POLLING LOOP
                # Instead of job.result() which blocks forever, we check every 0.5s
                while not job.done():
                    # Give the async loop a heartbeat so it can detect disconnects
                    await asyncio.sleep(0.5) 
                    
                    if await request.is_disconnected():
                        print(f"Disconnect detected! Cancelling remote job for chunk {i+1}...")
                        job.cancel() # <--- THIS IS THE FIX
                        return # Exit function immediately
                
                # If we get here, job is done. Get result.
                result_path = job.result() 

                if isinstance(result_path, dict):
                    result_path = result_path.get('path') or result_path.get('name') or result_path.get('value')
                elif isinstance(result_path, list) or isinstance(result_path, tuple):
                     result_path = result_path[0]

                if result_path and os.path.exists(result_path):
                    generated_files.append(result_path)
                else:
                    print(f"Chunk {i} failed: No file returned.")
                    break

            except Exception as inner_e:
                print(f"Error in chunk {i}: {inner_e}")
                if job: 
                    try: job.cancel() 
                    except: pass
                break

        if not generated_files:
             print("No audio generated.")
             return

        combined_audio = combine_wav_files(generated_files)
        for path in generated_files:
            try:
                os.remove(path) # Delete the temp chunk from C: drive
            except:
                pass
        return StreamingResponse(combined_audio, media_type="audio/wav")

    except Exception as e:
        print(f"General Error: {e}")
        # Only raise if client is still connected
        if not await request.is_disconnected():
            raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
