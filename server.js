import express from "express";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import multer from "multer";
import fs from "fs/promises";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { ChatOllama, OllamaEmbeddings } from "@langchain/ollama";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static("public"));

// Serve chat.html as default
app.get("/", (req, res) => {
  res.sendFile(join(__dirname, "public", "chat.html"));
});

// File upload configuration
const upload = multer({ storage: multer.memoryStorage() });

const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";
const LLM_MODEL = process.env.OLLAMA_MODEL || "tinyllama";
const CHROMA_URL = process.env.CHROMA_URL || "http://localhost:8000";
const CHROMA_COLLECTION = process.env.CHROMA_COLLECTION || "rag-course";

const embeddings = new OllamaEmbeddings({
  model: EMBED_MODEL,
});

const vectorStore = new Chroma(embeddings, {
  url: CHROMA_URL,
  collectionName: CHROMA_COLLECTION,
});

const llm = new ChatOllama({
  model: LLM_MODEL,
});

const TOP_K = Number(process.env.TOP_K || 4);

// Track uploaded documents in memory
const uploadedDocuments = {};

function buildPrompt(question, docs) {
  const context = docs
    .map((doc, index) => `[${index + 1}] ${doc.pageContent}`)
    .join("\n\n");

  return [
    "You are a helpful assistant.",
    "Use ONLY the context to answer the question.",
    "If the answer is not in the context, say you do not know.",
    "",
    "Context:",
    context || "No context available.",
    "",
    `Question: ${question}`,
    "Answer:",
  ].join("\n");
}

function buildSources(docs) {
  return docs.map((doc) => ({
    source: doc.metadata?.source || "unknown",
    snippet: doc.pageContent.slice(0, 400),
    metadata: doc.metadata || {},
  }));
}

app.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded." });
  }

  try {
    const content = req.file.buffer.toString("utf-8");
    const fileName = req.file.originalname;

    // Split content into chunks for better embedding
    const chunks = content
      .split("\n\n")
      .filter((chunk) => chunk.trim().length > 0);

    const docs = chunks.map((chunk) => ({
      pageContent: chunk.trim(),
      metadata: { source: fileName, type: "uploaded" },
    }));

    // Add to Chroma
    await vectorStore.addDocuments(docs);

    // Track document
    uploadedDocuments[fileName] = {
      source: fileName,
      count: docs.length,
      metadata: { type: "uploaded", uploadedAt: new Date().toISOString() },
    };

    res.json({
      success: true,
      message: `Added ${docs.length} chunks from ${fileName}`,
      docsCount: docs.length,
    });
  } catch (error) {
    console.error("/upload error:", error);
    res.status(500).json({ error: "Failed to process file." });
  }
});

app.post("/ask", async (req, res) => {
  const question = String(req.body?.question || "").trim();
  const selectedSources = req.body?.selectedSources || []; // Filter sources if provided

  if (!question) {
    return res.status(400).json({ error: "Question is required." });
  }

  try {
    let docs = await vectorStore.similaritySearch(question, TOP_K * 2);

    // Filter by selected sources if provided
    if (selectedSources.length > 0) {
      docs = docs.filter((doc) => selectedSources.includes(doc.metadata?.source));
    }

    // Take top K after filtering
    docs = docs.slice(0, TOP_K);

    const prompt = buildPrompt(question, docs);
    const response = await llm.invoke(prompt);
    const answer = typeof response === "string" ? response : response?.content || "";

    res.json({
      answer,
      sources: buildSources(docs),
      metadata: {
        model: LLM_MODEL,
        embedModel: EMBED_MODEL,
        topK: TOP_K,
        collection: CHROMA_COLLECTION,
      },
    });
  } catch (error) {
    console.error("/ask error:", error);
    res.status(500).json({ error: "Failed to answer question." });
  }
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/documents", async (req, res) => {
  try {
    // Return tracked documents
    const documents = Object.values(uploadedDocuments);
    res.json({ documents, total: documents.reduce((sum, d) => sum + d.count, 0) });
  } catch (error) {
    console.error("/documents error:", error);
    res.status(500).json({ error: "Failed to fetch documents." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
