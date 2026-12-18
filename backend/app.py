"""Optional ReadFlow backend starter (Flask).
The first version of ReadFlow works without this backend. This API is a small
starting point for future accounts, cloud documents, and AI voice integration.
"""
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "app": "ReadFlow"})

@app.post("/api/validate-text")
def validate_text():
    data = request.get_json(silent=True) or {}
    text = data.get("text", "")
    if not isinstance(text, str):
        return jsonify({"error": "Text must be a string."}), 400
    if not text.strip():
        return jsonify({"error": "Please provide some text to validate."}), 400
    return jsonify({
        "valid": True,
        "characters": len(text),
        "words": len(text.split())
    })

if __name__ == "__main__":
    app.run(debug=True, port=5000)
