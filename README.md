# RAG Local AI — Intelligent Document Chat with Ollama & Chroma


https://github.com/user-attachments/assets/25f1ca6a-864b-4789-8f6a-b494f2ada9b9


A complete local **Retrieval-Augmented Generation (RAG)** application built with:

- Node.js
- Express.js
- LangChain
- Ollama
- ChromaDB

Upload your `.pdf` or `.txt` files, ask questions in natural language, and get AI-generated answers grounded in your own documents — with source references and RAGAS evaluation support.

---

# Features

- 📄 Upload PDF and TXT documents
- ✂️ Automatic text chunking
- 🧠 Local embeddings using Ollama
- 🔎 Semantic search with Chroma vector database
- 💬 AI chat with contextual answers
- 📚 Source citations for every response
- 📤 JSON export for RAGAS evaluation
- 🖥️ Simple web interface
- 🔒 Fully local workflow (no OpenAI API required)

---

# Demo

## Upload & Chat Interface

The application allows you to:

- upload documents
- manage indexed files
- ask contextual questions
- inspect retrieved sources
- export evaluation datasets

---

# Architecture

```text
User Question
      ↓
Frontend (chat.html)
      ↓
Express API (server.js)
      ↓
Document Retrieval (Chroma)
      ↓
Relevant Chunks
      ↓
Ollama LLM Generation
      ↓
Answer + Sources
```

---

# Project Structure

```text
RAG-Project/
│
├── public/
│   ├── chat.html
│   └── app.js
│
├── ra_eval/
│   ├── data.json
│   └── evaluate.py
│
├── server.js
├── vectorstore.js
├── embeddings.js
├── index.js
├── package.json
└── README.md
```

---

# Main Components

## `server.js`

Main backend server.

Handles:

- file uploads
- PDF extraction
- chunking
- embeddings
- vector storage
- question answering
- source tracking
- RAGAS export

### API Endpoints

| Endpoint | Description |
|---|---|
| `/upload` | Upload documents |
| `/ask` | Ask questions |
| `/documents` | List uploaded docs |
| `/health` | Health check |
| `/export` | Export RAG evaluation dataset |

---

## `public/chat.html`

Frontend interface built with HTML/CSS/JavaScript.

Features:

- drag & drop upload
- chat UI
- document selection
- source display
- JSON export

---

## `vectorstore.js`

Simple ingestion script used to push sample documents into ChromaDB.

---

## `embeddings.js`

Minimal test file for `OllamaEmbeddings`.

---

## `index.js`

Basic test for `ChatOllama`.

---

## `ra_eval/evaluate.py`

Evaluation pipeline using:

- faithfulness
- answer relevancy
- context precision

with RAGAS.

---

# Environment Variables

Create a `.env` file:

```env
OLLAMA_MODEL=tinyllama
OLLAMA_EMBED_MODEL=nomic-embed-text

CHROMA_URL=http://localhost:8000
CHROMA_COLLECTION=rag-course

TOP_K=4

MAX_INTERACTIONS=50

CHUNK_SIZE=1000
CHUNK_OVERLAP=200

PORT=3000
```

---

# Installation

## 1. Clone the repository

```bash
git clone https://github.com/yourusername/rag-project.git

cd rag-project
```

---

## 2. Install dependencies

```bash
npm install
```

---

## 3. Install Ollama models

```bash
ollama pull tinyllama
ollama pull nomic-embed-text
```

---

## 4. Start ChromaDB

Make sure Chroma is running on:

```bash
http://localhost:8000
```

---

## 5. Run the application

```bash
npm start
```

Open:

```bash
http://localhost:3000
```

---

# RAG Workflow

## 1. Upload Document

Documents are uploaded from the web interface.

---

## 2. Text Extraction

- PDF → `pdf-parse`
- TXT → raw text

---

## 3. Chunking

Documents are split into smaller overlapping chunks.

---

## 4. Embedding Generation

Embeddings are generated locally with Ollama.

---

## 5. Vector Storage

Chunks are stored in ChromaDB.

---

## 6. Retrieval

Relevant chunks are retrieved using semantic similarity.

---

## 7. Response Generation

The LLM generates an answer using retrieved context.

---

# Technologies Used

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express | API server |
| LangChain | RAG orchestration |
| Ollama | Local LLM & embeddings |
| ChromaDB | Vector database |
| pdf-parse | PDF extraction |
| RAGAS | Evaluation metrics |

---

# Future Improvements

- Multi-user support
- Authentication
- Streaming responses
- Better UI/UX
- Persistent document metadata
- Docker deployment
- Hybrid search
- Citation highlighting
- Multi-model support

---

# Why This Project?

This project is designed as a practical and educational implementation of a modern RAG pipeline running fully locally.

It demonstrates:

- vector search
- embeddings
- document ingestion
- contextual generation
- evaluation workflows

without relying on external paid APIs.

# Author

Built with ❤️ using local AI tools and open-source technologies.
