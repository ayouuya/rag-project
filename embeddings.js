import { OllamaEmbeddings } from "@langchain/ollama";

const embeddings = new OllamaEmbeddings({
  model: "nomic-embed-text",
});

const vector = await embeddings.embedQuery("What is RAG?");

console.log(vector);