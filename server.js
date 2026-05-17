import express from "express";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { createRequire } from "module";
import multer from "multer";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { ChatOllama, OllamaEmbeddings } from "@langchain/ollama";
//
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const require = createRequire(import.meta.url);
const pdfParseModule = require("pdf-parse");
const pdfParse = pdfParseModule.default || pdfParseModule;
const PDFParse = pdfParseModule.PDFParse || pdfParseModule.default?.PDFParse;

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
const MAX_INTERACTIONS = Number(process.env.MAX_INTERACTIONS || 500);
const CHUNK_SIZE = Number(process.env.CHUNK_SIZE || 1000);
const CHUNK_OVERLAP = Number(process.env.CHUNK_OVERLAP || 200);
const SUPPORTED_FILE_TYPES = new Set(["txt", "pdf"]);

// Track uploaded documents in memory
const uploadedDocuments = {};
const ragInteractions = [];
//recuperer le fichier et voir l extension  si pdf ou txt appart renvoie null
function getFileType(fileName) {
  const parts = fileName.toLowerCase().split(".");
  const ext = parts.length > 1 ? parts.pop() : "";
  return SUPPORTED_FILE_TYPES.has(ext) ? ext : null;
}
//reduit les espaces et les sauts de ligne pour faciliter le chunking
function normalizeText(text) {
  return text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
//
function chunkText(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  //nettoyage du texte pour éviter les chunks vides ou trop courts
  const cleaned = normalizeText(text);
  if (!cleaned) return [];
//Découpe en paragraphes pour éviter de couper au milieu des phrases, 
  const paragraphs = cleaned.split("\n\n");
  const chunks = [];
  let current = "";
  //découpe en chunks avec overlap pour garder du contexte entre les chunks
  const step = Math.max(1, chunkSize - overlap);
 //on ajoute les paragraphes tant que la taille totale ne dépasse pas chunkSize, sinon on crée un nouveau chunk
  //textspliter avec langchain fait ça très bien mais je voulais éviter la dépendance supplémentaire et faire une découpe simple basée sur les paragraphes
 for (const para of paragraphs) {
  // Tente d’ajouter le paragraphe au chunk actuel
    const next = current ? `${current}\n\n${para}` : para;
     // Si le chunk reste sous la taille maximale, on continue à le remplir
    if (next.length <= chunkSize) {
      current = next;
      continue;
    }
     // Si le chunk est plein, on le sauvegarde puis on démarre un nouveau chunk
    if (current) {
      chunks.push(current);
      current = para;
      continue;
    }
    // Si un seul paragraphe dépasse la taille max, on le découpe en sous-chunks avec overlap
    for (let i = 0; i < para.length; i += step) {
      // Ajoute une portion du paragraphe dans les chunks
      chunks.push(para.slice(i, i + chunkSize));
    }
  }
  // Ajoute le dernier chunk restant après la boucle
  if (current) chunks.push(current);
  // Nettoie les espaces inutiles et supprime les chunks vides
  return chunks.map((chunk) => chunk.trim()).filter(Boolean);
}

async function extractTextFromFile(file, fileType) {
  if (fileType === "pdf") {
    if (typeof pdfParse === "function") {
      const data = await pdfParse(file.buffer);
      return data.text || "";
    }

    if (PDFParse) {
      const parser = new PDFParse({ data: file.buffer });
      const result = await parser.getText();
      if (typeof parser.destroy === "function") await parser.destroy();
      return result.text || "";
    }

    throw new Error("pdf-parse module does not expose a compatible API.");
  }
  return file.buffer.toString("utf-8");
}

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
    fileType: doc.metadata?.fileType || doc.metadata?.type || "unknown",
    snippet: doc.pageContent.slice(0, 400),
    metadata: doc.metadata || {},
  }));
}

function buildRagasEntry(question, answer, docs) {
  return {
    question,
    answer,
    contexts: docs.map((doc) => doc.pageContent),
    sources: docs.map((doc) => ({
      source: doc.metadata?.source || "unknown",
      fileType: doc.metadata?.fileType || doc.metadata?.type || "unknown",
    })),
    createdAt: new Date().toISOString(),
  };
}
// Endpoint to handle file uploads, extract text, chunk it, and add to Chroma vector store
app.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded." });
  }

  try {
    const fileName = req.file.originalname;
    const fileType = getFileType(fileName);

    if (!fileType) {
      return res.status(400).json({ error: "Unsupported file type. Use .pdf or .txt." });
    }

    const content = await extractTextFromFile(req.file, fileType);

    // Split content into chunks for better embedding
    const chunks = chunkText(content);

    if (chunks.length === 0) {
      return res.status(400).json({ error: "No extractable text found." });
    }

    const docs = chunks.map((chunk) => ({
      pageContent: chunk,
      metadata: {
        source: fileName,
        fileName,
        fileType,
        type: fileType,
        sourceType: "uploaded",
      },
    }));

    // Add to Chroma
    await vectorStore.addDocuments(docs);

    // Track document
    uploadedDocuments[fileName] = {
      source: fileName,
      count: docs.length,
      fileType,
      metadata: {
        fileType,
        type: fileType,
        sourceType: "uploaded",
        uploadedAt: new Date().toISOString(),
      },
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
// Endpoint to handle question answering with optional source filtering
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

    const ragasEntry = buildRagasEntry(question, answer, docs);
    ragInteractions.push(ragasEntry);
    if (ragInteractions.length > MAX_INTERACTIONS) ragInteractions.shift();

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
// Endpoint to get all uploaded documents and their metadata for admin/debugging purposes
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
//ragas dataset export endpoint for future fine-tuning or analysis, returns all interactions in JSON format
app.get("/export", (req, res) => {
  const payload = ragInteractions.map((entry) => ({
    question: entry.question,
    answer: entry.answer,
    contexts: entry.contexts,
    sources: entry.sources,
    createdAt: entry.createdAt,
  }));

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=ragas_dataset.json");
  res.send(JSON.stringify(payload, null, 2));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
