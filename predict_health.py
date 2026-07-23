import os
import json
from typing import List, Dict, Any
from pydantic import BaseModel, Field


# Load environment variables from a .env file if present
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


# Ensure you have installed the correct SDK:
# pip install google-genai pydantic

try:
    from google import genai
    from google.genai import types
except ImportError:
    print("Error: The 'google-genai' library is not installed.")
    print("Please install it using: pip install google-genai")
    print("Note: The new library is 'google-genai', NOT 'google-generativeai'.")
    exit(1)


# 1. Define the Pydantic schema for structured output
class HealthConditionPrediction(BaseModel):
    predicted_condition: str = Field(
        ..., 
        description="The predicted potential basic health condition (e.g., 'Common Cold', 'Mild Dehydration')."
    )
    confidence_score: float = Field(
        ..., 
        description="Confidence score for the prediction, strictly between 0.0 and 1.0.",
        ge=0.0,
        le=1.0
    )
    contributing_factors: List[str] = Field(
        ..., 
        description="List of specific patient symptoms, vitals, or demographics that supported this prediction."
    )
    recommended_action: str = Field(
        ..., 
        description="The recommended next step or action for the patient (e.g., 'Rest and hydrate', 'Consult a physician')."
    )


# 2. Create the prediction function
def predict_health_condition(
    patient_name: str,
    demographics: Dict[str, Any],
    history: List[str],
    previous_medications: List[str],
    symptoms: List[str],
    vitals: Dict[str, Any]
) -> HealthConditionPrediction:
    """
    Predicts a potential basic health condition using the Gemini 2.5 Flash model
    with strict structured output defined by a Pydantic schema, taking into account
    demographics, medical history, previous medications, current symptoms, and vitals.

    Args:
        patient_name (str): Patient's name.
        demographics (dict): Patient's demographic details (e.g., age, gender, occupation).
        history (list of str): Patient's medical history / past illnesses.
        previous_medications (list of str): Patient's list of current/past medications.
        symptoms (list of str): List of current symptoms.
        vitals (dict): Dictionary of current vital signs.

    Returns:
        HealthConditionPrediction: Structured Pydantic model parsed from the Gemini response.
    """
    # Check if API key is set
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key or api_key == "YOUR_GEMINI_API_KEY_HERE":
        raise ValueError(
            "GEMINI_API_KEY environment variable is not set with a valid key. "
            "Please edit the '.env' file in this directory and replace 'YOUR_GEMINI_API_KEY_HERE' "
            "with a valid key from Google AI Studio."
        )

    # Initialize the client. It automatically picks up GEMINI_API_KEY from environment variables.
    client = genai.Client()

    # Formulate a prompt combining all input factors
    demographics_str = ", ".join([f"{k}: {v}" for k, v in demographics.items()]) if demographics else "None reported"
    history_str = ", ".join(history) if history else "No significant medical history"
    medications_str = ", ".join(previous_medications) if previous_medications else "None reported"
    symptoms_str = ", ".join(symptoms) if symptoms else "None reported"
    vitals_str = ", ".join([f"{k}: {v}" for k, v in vitals.items()]) if vitals else "None reported"

    prompt = f"""
    Analyze the following patient profile to predict a potential basic health condition:
    
    - Patient Name: {patient_name}
    - Demographics: {demographics_str}
    - Medical History: {history_str}
    - Previous Medications: {medications_str}
    - Current Symptoms: {symptoms_str}
    - Current Vitals: {vitals_str}
    
    Evaluate the potential condition, estimate a confidence score, detail the contributing factors (including any drug interactions or medication indications if applicable), 
    and recommend a suitable next step/action.
    
    Please return a structured response adhering strictly to the schema.
    """

    # Call the gemini-2.5-flash model with structured JSON enforcement
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=HealthConditionPrediction,
        ),
    )

    # The google-genai library automatically parses the JSON response into the Pydantic schema model
    # and populates it in the `parsed` field of the response.
    return response.parsed


# 3. Interactive CLI block to run predictions from JSON data
if __name__ == "__main__":
    print("=" * 60)
    print("Gemini Health Predictor Demo using 'google-genai' SDK")
    print("=" * 60)
    
    # Load patient database
    json_path = "patients.json"
    if not os.path.exists(json_path):
        print(f"Error: Patient database file '{json_path}' not found.")
        exit(1)
        
    with open(json_path, "r") as f:
        try:
            patients = json.load(f)
        except json.JSONDecodeError:
            print(f"Error: Failed to parse '{json_path}' as valid JSON.")
            exit(1)

    # Instructions on how to set the API key
    print("\n[INSTRUCTIONS] How to set your GEMINI_API_KEY environment variable:")
    print("  Option A: Edit the '.env' file in this directory and set:")
    print("            GEMINI_API_KEY=your_api_key_here")
    print("  Option B: Set it in your terminal environment:")
    print("            * Windows (PowerShell): $env:GEMINI_API_KEY=\"your_api_key_here\"")
    print("            * Windows (CMD):        set GEMINI_API_KEY=your_api_key_here")
    print("            * Linux/macOS (Bash):   export GEMINI_API_KEY=\"your_api_key_here\"\n")

    # Display available patients
    print("Available Patient IDs:")
    for pid, info in patients.items():
        print(f"  * [{pid}] - {info.get('name')} (Age: {info.get('demographics', {}).get('age')}, {info.get('demographics', {}).get('gender')})")
    
    print("-" * 60)
    patient_id = input("\nEnter Patient ID to analyze (or type 'q' to quit): ").strip()
    
    if patient_id.lower() == 'q':
        print("Exiting.")
        exit(0)
        
    # Standardize to uppercase for case-insensitive lookup (e.g., 'p001' becomes 'P001')
    patient_id_upper = patient_id.upper()
    if patient_id_upper in patients:
        patient_id = patient_id_upper
        
    if patient_id not in patients:
        print(f"Error: Patient ID '{patient_id}' not found in database.")
        exit(1)
        
    patient = patients[patient_id]
    sample_name = patient.get("name", "Unknown Patient")
    sample_demographics = patient.get("demographics", {})
    sample_history = patient.get("history", [])
    sample_meds = patient.get("previous_medications", [])
    sample_symptoms = patient.get("symptoms", [])
    sample_vitals = patient.get("vitals", {})

    print(f"\nSubmitting Patient Profile for {sample_name} ({patient_id}):")
    print(f" - Demographics: {sample_demographics}")
    print(f" - Medical History: {sample_history}")
    print(f" - Previous Medications: {sample_meds}")
    print(f" - Symptoms: {sample_symptoms}")
    print(f" - Vitals: {sample_vitals}")
    print("\nCalling Gemini API...")

    try:
        # Run prediction
        result = predict_health_condition(
            patient_name=sample_name,
            demographics=sample_demographics,
            history=sample_history,
            previous_medications=sample_meds,
            symptoms=sample_symptoms,
            vitals=sample_vitals
        )

        print("\nPrediction Received Successfully!\n")
        print("Structured JSON Response:")
        
        # Check Pydantic version and print JSON string
        if hasattr(result, "model_dump_json"):
            # Pydantic v2
            print(result.model_dump_json(indent=2))
        else:
            # Pydantic v1
            print(result.json(indent=2))

    except ValueError as ve:
        print(f"\nConfiguration Error: {ve}")
    except Exception as e:
        print(f"\nAn error occurred during API execution: {e}")
        print("Please check your API key, network connection, or library installations.")

    # Medical Disclaimer
    print("\n" + "=" * 60)
    print("DISCLAIMER: This is an AI-generated health prediction and NOT")
    print("a professional medical diagnosis. Always consult a qualified")
    print("healthcare professional for official medical advice, diagnosis,")
    print("or treatment.")
    print("=" * 60 + "\n")
