import os
import json
from flask import Flask, render_template, jsonify, request
from predict_health import predict_health_condition

app = Flask(__name__)

# Route to serve the main dashboard page
@app.route('/')
def index():
    return render_template('index.html')

# API Route to get all patients
@app.route('/api/patients', methods=['GET'])
def get_patients():
    json_path = 'patients.json'
    if not os.path.exists(json_path):
        return jsonify({"error": "Patient database not found"}), 404
        
    with open(json_path, 'r') as f:
        try:
            patients = json.load(f)
            return jsonify(patients)
        except Exception as e:
            return jsonify({"error": f"Failed to read patient data: {str(e)}"}), 500

# API Route to delete a patient by ID
@app.route('/api/patients/<patient_id>', methods=['DELETE'])
def delete_patient(patient_id):
    json_path = 'patients.json'
    if not os.path.exists(json_path):
        return jsonify({"error": "Patient database not found"}), 404

    with open(json_path, 'r') as f:
        try:
            patients = json.load(f)
        except Exception as e:
            return jsonify({"error": f"Failed to read patient data: {str(e)}"}), 500

    if patient_id not in patients:
        return jsonify({"error": f"Patient ID '{patient_id}' not found"}), 404

    del patients[patient_id]

    with open(json_path, 'w') as f:
        json.dump(patients, f, indent=2)

    return jsonify({"message": f"Patient '{patient_id}' deleted successfully"}), 200


# API Route to save a new patient
@app.route('/api/patients', methods=['POST'])
def save_patient():
    json_path = 'patients.json'
    data = request.json
    if not data:
        return jsonify({"error": "No patient data provided"}), 400

    # Load existing patients
    patients = {}
    if os.path.exists(json_path):
        with open(json_path, 'r') as f:
            try:
                patients = json.load(f)
            except Exception:
                patients = {}

    # Auto-generate the next patient ID (e.g. P006)
    existing_nums = []
    for key in patients.keys():
        if key.startswith('P') and key[1:].isdigit():
            existing_nums.append(int(key[1:]))
    next_num = max(existing_nums, default=0) + 1
    new_id = f"P{next_num:03d}"

    # Build the patient record from posted data
    patients[new_id] = {
        "name": data.get("name", "Unknown Patient"),
        "demographics": data.get("demographics", {}),
        "history": data.get("history", []),
        "previous_medications": data.get("previous_medications", []),
        "symptoms": data.get("symptoms", []),
        "vitals": data.get("vitals", {})
    }

    # Write back to disk
    with open(json_path, 'w') as f:
        json.dump(patients, f, indent=2)

    return jsonify({"id": new_id, "patient": patients[new_id]}), 201


# API Route to run prediction
@app.route('/api/predict', methods=['POST'])
def predict():
    data = request.json
    if not data:
        return jsonify({"error": "No data provided"}), 400
        
    patient_name = data.get("name", "Unknown Patient")
    demographics = data.get("demographics", {})
    history = data.get("history", [])
    previous_medications = data.get("previous_medications", [])
    symptoms = data.get("symptoms", [])
    vitals = data.get("vitals", {})

    try:
        prediction = predict_health_condition(
            patient_name=patient_name,
            demographics=demographics,
            history=history,
            previous_medications=previous_medications,
            symptoms=symptoms,
            vitals=vitals
        )
        
        # Convert Pydantic object to dictionary for JSON serialization
        if hasattr(prediction, "model_dump"):
            return jsonify(prediction.model_dump())
        else:
            return jsonify(prediction.dict())
            
    except ValueError as ve:
        return jsonify({"error": str(ve)}), 400
    except Exception as e:
        return jsonify({"error": f"Failed to run diagnosis: {str(e)}"}), 500

if __name__ == '__main__':
    # Ensure port is not blocked and run the Flask server locally
    app.run(debug=True, host='127.0.0.1', port=5000)
