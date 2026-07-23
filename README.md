# 🏥 Aegis Diagnostics — AI Clinical Assistant

An AI-powered patient diagnostic portal built with **Flask** and **Google Gemini 2.5 Flash**. It lets medical staff manage a patient registry and generate AI-assisted clinical diagnoses in real time.

---

## ✨ Features

- 📋 **Patient Registry** — Browse, search, add, and delete patient profiles
- 🤖 **AI Diagnosis** — Powered by Google Gemini; analyses demographics, history, medications, symptoms & vitals
- 💾 **Persistent Storage** — Patient data saved locally in `patients.json`
- 🗑️ **Delete Records** — Remove patients from the database with a single click
- 🎨 **Premium UI** — Dark-mode-ready, glassmorphism-inspired design with micro-animations

---

## 🚀 Getting Started

### 1. Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/aegis-diagnostics.git
cd aegis-diagnostics
```

### 2. Create a virtual environment & install dependencies
```bash
python -m venv venv
# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

pip install flask google-generativeai python-dotenv pydantic
```

### 3. Set up environment variables
Create a `.env` file in the project root:
```
GEMINI_API_KEY=your_google_gemini_api_key_here
```

> ⚠️ **Never commit your `.env` file.** It is excluded by `.gitignore`.

### 4. Run the server
```bash
python app.py
```

Open your browser at **http://127.0.0.1:5000**

---

## 🗂️ Project Structure

```
aegis-diagnostics/
├── app.py                  # Flask backend & API routes
├── predict_health.py       # Gemini AI prediction logic
├── patients.json           # Local patient database
├── .env                    # API keys (not committed)
├── .gitignore
├── templates/
│   └── index.html          # Main dashboard UI
└── static/
    ├── style.css           # Design system & styles
    └── script.js           # Frontend logic
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/patients` | Fetch all patients |
| `POST` | `/api/patients` | Add a new patient |
| `DELETE` | `/api/patients/<id>` | Delete a patient by ID |
| `POST` | `/api/predict` | Run AI diagnosis |

---

## ⚠️ Disclaimer

This tool is for **demonstration purposes only**. AI-generated diagnoses are **not a substitute** for professional medical advice, diagnosis, or treatment. Always consult a licensed physician.

---

## 📄 License

MIT
