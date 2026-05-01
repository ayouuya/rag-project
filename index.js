import { ChatOllama } from "@langchain/ollama";

const llm = new ChatOllama({
  model: "tinyllama",
});

const res = await llm.invoke("Explain RAG in one sentence");

console.log(res.content);