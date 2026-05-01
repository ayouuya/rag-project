import { Chroma } from "@langchain/community/vectorstores/chroma";
import { OllamaEmbeddings } from "@langchain/ollama";

// embeddings
const embeddings = new OllamaEmbeddings({
  model: "nomic-embed-text",
});

// connect Chroma
const vectorStore = new Chroma(embeddings, {
  url: "http://localhost:8000",
  collectionName: "rag-course",
});

// documents avec metadata (OBLIGATOIRE)
const docs = [
  {
    pageContent: "RAG combines retrieval and generation to improve AI responses.",
    metadata: { source: "doc1" }
  },
  {
    pageContent: "Embeddings transform text into vectors for semantic search.",
    metadata: { source: "doc2" }
  }
];

// ajout dans Chroma
await vectorStore.addDocuments(docs);

console.log("Documents ajoutés dans Chroma ✔️");