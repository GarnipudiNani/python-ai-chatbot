# AI Document Chatbot (Hybrid RAG)

A full-stack conversational AI web application built with **FastAPI**, **Google Gemini API**, and **Vanilla JavaScript**. Users can chat normally or upload `.pdf` and `.docx` documents to ask context-grounded questions powered by a lightweight **Hybrid Retrieval-Augmented Generation (RAG)** pipeline.

- **Live Demo:** [https://onrender.com](https://python-ai-chatbot-ps27.onrender.com)
- **GitHub Repository:** [https://github.com](https://github.com/GarnipudiNani/python-ai-chatbot.git)

---

## Key Features

- **Multi-Format Document Upload:** Supports both `.pdf` (`pypdf`) and `.docx` (`python-docx`) files via a ChatGPT-style `+` attachment button inside the message bar.
- **Hybrid RAG Pipeline:**
  - **Targeted Q&A:** Embeds document chunks and user queries with `gemini-embedding-001` and performs pure-Python cosine similarity search to retrieve the **top 5 most relevant chunks**.
  - **Document-Wide Summaries:** Detects broad requests (such as *"explain"*, *"summarize"*, or *"overview"*) and routes the full extracted document text so high-level questions are answered completely.
- **Strict Grounding & Mode Switching:** Instructs Gemini to answer strictly from the uploaded document context and provides a one-click **← Back to General Chat** banner to exit document mode anytime.
- **XSS-Safe Formatted Replies:** Includes a built-in, HTML-escaping Markdown renderer that displays section headings, bold labels, and structured bullet points cleanly.
- **Secure API Architecture:** Keeps `GEMINI_API_KEY` isolated on the backend via `.env` and cloud environment variables rather than exposing credentials in browser JavaScript.

---

## How the Hybrid RAG Pipeline Works

1. **Text Extraction & Chunking:** Uploaded `.pdf` or `.docx` files are parsed in memory and split into overlapping 600-character chunks (with a 100-character overlap) to preserve context across boundaries.
2. **Vector Embeddings:** Chunks are embedded in batches using Google's `gemini-embedding-001` model and stored in server memory for fast single-session retrieval.
3. **Query Routing & Similarity Search:**
   - Broad summarization queries pass the full document text directly into the prompt context.
   - Specific questions are embedded and ranked against stored vectors using **cosine similarity** to select the top 5 matching chunks.
4. **Grounded Response Generation:** `gemini-3.5-flash-lite` generates structured, formatted responses grounded strictly in the retrieved context.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.12, FastAPI, Uvicorn, Pydantic |
| **AI & RAG** | Google GenAI SDK (`gemini-3.5-flash-lite`, `gemini-embedding-001`), `pypdf`, `python-docx` |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, Jinja2 Templates |
| **Deployment** | Git, GitHub, Render (Automated CI/CD) |

---

## Project Structure

```text
PYTHON-AI-CHATBOT/
├── static/
│   ├── css/
│   │   └── style.css        # Responsive chat layout, attachment pills, and list styling
│   └── js/
│       └── script.js        # Async Fetch API calls, file upload state, and XSS-safe Markdown renderer
├── templates/
│   └── index.html           # Main chat interface template
├── .env                     # Local environment variables (excluded via .gitignore)
├── .gitignore               # Excludes venv/, .env, and __pycache__/
├── main.py                  # FastAPI server, Hybrid RAG logic, and Gemini API integration
├── requirements.txt         # Project dependencies
└── README.md                # Project documentation
```

---

## Local Setup & Installation

### 1. Clone the Repository
```bash
git clone https://github.com
cd python-ai-chatbot
```

### 2. Create and Activate a Virtual Environment
```bash
# Create virtual environment
python -m venv venv

# Activate on Windows
venv\Scripts\activate

# Activate on macOS / Linux
source venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables
Create a `.env` file in the root directory and add your Google Gemini API key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### 5. Run the Application
```bash
uvicorn main:app --reload
```
Open your browser and visit `http://127.0.0.1:8000`.

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Renders the main chat web interface (`index.html`). |
| `POST` | `/upload` | Accepts a `.pdf` or `.docx` file, extracts text, generates embeddings, and indexes chunks. |
| `POST` | `/chat` | Processes user prompts using either Hybrid RAG document context or general chat mode. |
| `POST` | `/clear-doc` | Clears the active document and embeddings from memory to return to general chat. |

---

## Deployment

This project is configured for continuous deployment on **Render**:
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn main:app --host 0.0.0.0 --port \$PORT`
- **Environment Variable:** `GEMINI_API_KEY` set in the Render dashboard.
