# ReadFlow

A responsive text-to-speech reader built with HTML, CSS, JavaScript, and an optional Python (Flask) backend.

## Run the website

The frontend works without Python or a build step.

1. Open `frontend/index.html` in a modern browser, or use the VS Code Live Server extension.
2. Paste text and press **Speak**.
3. Choose an available English voice and adjust speed, pitch, and volume.

For best browser compatibility, use a current version of Chrome or Edge. Voice availability depends on the operating system and browser.

## Features

- Text input with live word and character counts
- Browser text-to-speech
- Voice selection (device voices)
- Speed from 0.5x to 2.5x
- Pitch and volume controls
- Speak, pause, resume, stop, and replay
- Approximate 10-second forward/backward navigation
- Clickable progress bar and keyboard arrow navigation
- Current-sentence read-along area
- Light/dark themes
- Sample text, copy, clear, and local note saving

## Important browser speech limitation

The Web Speech API speaks text through the browser's speech engine. It does not expose a real audio file or reliable audio timestamp. For that reason, the 10-second skip and progress bar are estimates based on average speaking speed and restart at a nearby sentence boundary. Exact seeking requires generated audio (for example, an MP3 from a text-to-speech service), which can be added in a later version.

## Optional Python backend

The first frontend prototype does not need the backend. To run the optional Flask API:

```bash
cd backend
python -m venv .venv
# Windows:
.venv\\Scripts\\activate
# macOS/Linux:
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

API endpoints:
- `GET http://127.0.0.1:5000/api/health`
- `POST http://127.0.0.1:5000/api/validate-text` with JSON: `{"text":"Hello ReadFlow"}`

## Project structure

```text
ReadFlow/
├── frontend/
│   ├── index.html
│   ├── css/style.css
│   ├── js/script.js
│   └── assets/
├── backend/
│   ├── app.py
│   └── requirements.txt
└── README.md
```
