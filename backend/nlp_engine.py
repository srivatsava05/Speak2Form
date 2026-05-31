import spacy
import re
import speech_recognition as sr
import io

# Load the NLP model once when the engine starts
print("Loading spaCy NLP model...")
nlp = spacy.load("en_core_web_sm")
recognizer = sr.Recognizer()

def transcribe_audio(audio_bytes: bytes) -> str:
    try:
        audio_file = sr.AudioFile(io.BytesIO(audio_bytes))
        with audio_file as source:
            audio_data = recognizer.record(source)
        text = recognizer.recognize_google(audio_data)
        return text
    except sr.UnknownValueError:
        print("Speech recognition could not understand audio")
        return ""
    except sr.RequestError as e:
        print(f"Could not request results from Google service; {e}")
        return ""
    except Exception as e:
        print(f"Error transcribing audio: {e}")
        return ""

def extract_form_entities(text: str) -> dict:
    # 1. Join spelled out letters (e.g. "s a s a n k" -> "sasank")
    # Matches 3 or more single letters separated by space
    text = re.sub(r'(?:\b[a-zA-Z]\b\s+){2,}\b[a-zA-Z]\b', lambda m: m.group(0).replace(' ', ''), text)

    doc = nlp(text)
    
    form_data = {
        "first_name": "",
        "second_name": "",
        "dob": "",
        "job": "",
        "age": "",
        "email": "",
        "address": "",
        "mobile_number": ""
    }
    
    # Email extraction
    email_match = re.search(r'[\w\.-]+@[\w\.-]+\.\w+', text)
    if email_match:
        form_data["email"] = email_match.group(0)
        
    # Age extraction
    age_match = re.search(r'(\d+)\s*(?:years? old|yrs? old)', text, re.IGNORECASE)
    if not age_match:
        age_match = re.search(r'(?:age is|age)\s*(\d+)', text, re.IGNORECASE)
    if age_match:
        form_data["age"] = age_match.group(1)
        
    # Job extraction (heuristic)
    job_match = re.search(r'(?:work as a|work as an|i am a|i am an)\s+([a-zA-Z\s]+?)(?=\.|and|,|$)', text, re.IGNORECASE)
    if job_match:
        words = job_match.group(1).split()[:3]
        form_data["job"] = " ".join(words).strip()
    
    # Mobile number extraction
    mobile_match = re.search(r'(?:mobile number is|phone number is|my number is|number is)\s*((?:\d[\s\-\(\)]?){7,14}\d)', text, re.IGNORECASE)
    if not mobile_match:
        mobile_match = re.search(r'(?:\d[\s\-\(\)]?){7,14}\d', text)
        
    if mobile_match:
        extracted_num = mobile_match.group(1) if mobile_match.groups() else mobile_match.group(0)
        clean_number = re.sub(r'[\s\-\(\)]', '', extracted_num)
        if len(clean_number) >= 7 and not age_match or (age_match and extracted_num not in text[age_match.start():age_match.end()]):
            form_data["mobile_number"] = extracted_num.strip()

    # Address extraction
    addr_match = re.search(r'(?:my address is|address is|live in|living in)\s+([A-Za-z0-9\s,]+?)(?=\.|and\b|my\b|$)', text, re.IGNORECASE)
    if addr_match:
        form_data["address"] = addr_match.group(1).strip()
    
    # Name extraction heuristic
    name_match = re.search(r'(?:my name is|my first name is|first name is|i am)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?|[A-Za-z]+(?:\s+[A-Za-z]+)?)', text, re.IGNORECASE)
    if name_match:
        name_parts = name_match.group(1).split()
        if not form_data["first_name"]:
            form_data["first_name"] = name_parts[0]
        if len(name_parts) > 1 and not form_data["second_name"]:
            form_data["second_name"] = " ".join(name_parts[1:])

    for ent in doc.ents:
        if ent.label_ == "PERSON" and not form_data["first_name"]:
            name_parts = ent.text.split()
            form_data["first_name"] = name_parts[0]
            if len(name_parts) > 1:
                form_data["second_name"] = " ".join(name_parts[1:])
        elif ent.label_ == "DATE" and not form_data["dob"]:
            # Only use DATE if it's not the age
            if not age_match or ent.text.lower() not in text[age_match.start():age_match.end()].lower():
                form_data["dob"] = ent.text
        elif ent.label_ in ["GPE", "LOC", "FAC"] and not form_data["address"]:
            form_data["address"] = ent.text
            
    return form_data