const askBtn = document.getElementById("askBtn");
const questionEl = document.getElementById("question");
const statusEl = document.getElementById("status");
const answerEl = document.getElementById("answer");
const sourcesEl = document.getElementById("sources");
const historyEl = document.getElementById("history");
const clearHistoryBtn = document.getElementById("clearHistory");
const metaEl = document.getElementById("meta");
const currentQuestionEl = document.getElementById("currentQuestion");

const HISTORY_KEY = "ragHistory";
const MAX_HISTORY = 20;
let typingToken = 0;
let history = loadHistory();

renderHistory();

function setLoading(isLoading) {
  askBtn.disabled = isLoading;
  statusEl.textContent = isLoading ? "Thinking..." : "";
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.warn("Failed to load history", error);
    return [];
  }
}

function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function addHistoryItem(item) {
  history.unshift(item);
  history = history.slice(0, MAX_HISTORY);
  saveHistory();
  renderHistory();
}

function renderHistory() {
  historyEl.innerHTML = "";

  if (!history.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No history yet.";
    historyEl.appendChild(empty);
    return;
  }

  history.forEach((item) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "history-item";
    card.textContent = item.question || "(no question)";

    const meta = document.createElement("span");
    const date = new Date(item.createdAt || Date.now());
    meta.textContent = date.toLocaleString();

    card.appendChild(meta);
    card.addEventListener("click", () => showHistoryItem(item));
    historyEl.appendChild(card);
  });
}

function showHistoryItem(item) {
  currentQuestionEl.textContent = item.question || "";
  questionEl.value = item.question || "";
  updateMeta(item.metadata || {});
  renderSources(item.sources || [], item.question || "");
  renderAnswer(item.answer || "", false);
  scrollToAnswer();
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractKeywords(question) {
  const stopwords = [
    "the",
    "and",
    "for",
    "with",
    "this",
    "that",
    "what",
    "how",
    "from",
    "about",
    "into",
    "your",
    "are",
    "you",
    "use",
    "using",
    "why",
    "when",
    "where",
    "which",
  ];

  return question
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2)
    .filter((token) => !stopwords.includes(token));
}

function highlightSnippet(snippet, question) {
  const keywords = extractKeywords(question);
  const safe = escapeHtml(snippet || "");

  if (!keywords.length) {
    return safe;
  }

  const pattern = new RegExp(`(${keywords.map(escapeRegExp).join("|")})`, "gi");
  return safe.replace(pattern, "<mark>$1</mark>");
}

function isLikelyUrl(text) {
  return /^https?:\/\//i.test(text || "");
}

function formatMetadata(metadata) {
  const entries = Object.entries(metadata || {})
    .filter(([key]) => !["source", "url"].includes(key))
    .slice(0, 5)
    .map(([key, value]) => `${key}: ${String(value)}`);

  return entries.join(" | ");
}

function renderSources(sources, question) {
  sourcesEl.innerHTML = "";

  if (!sources || sources.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No sources returned.";
    sourcesEl.appendChild(empty);
    return;
  }

  sources.forEach((source, index) => {
    const details = document.createElement("details");
    details.className = "source-card";
    details.open = index < 2;

    const summary = document.createElement("summary");
    summary.className = "source-summary";

    const label = source.metadata?.title || source.source || "unknown";
    const url = source.metadata?.url || (isLikelyUrl(source.source) ? source.source : "");

    if (url) {
      const link = document.createElement("a");
      link.className = "source-link";
      link.href = url;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = label;
      summary.appendChild(link);
    } else {
      summary.textContent = label;
    }

    const snippet = document.createElement("div");
    snippet.className = "source-snippet";
    snippet.innerHTML = highlightSnippet(source.snippet || "", question);

    const metaText = formatMetadata(source.metadata || {});
    const meta = document.createElement("div");
    meta.className = "source-meta";
    meta.textContent = metaText;

    details.appendChild(summary);
    details.appendChild(snippet);
    if (metaText) {
      details.appendChild(meta);
    }

    sourcesEl.appendChild(details);
  });
}

function renderMarkdown(text) {
  if (window.marked && window.DOMPurify) {
    const html = window.marked.parse(text, { breaks: true });
    return window.DOMPurify.sanitize(html);
  }
  return null;
}

function cancelTyping() {
  typingToken += 1;
}

function typeText(target, text) {
  cancelTyping();
  const token = typingToken;
  const speed = 14;
  let index = 0;
  target.textContent = "";

  return new Promise((resolve) => {
    const timer = setInterval(() => {
      if (token !== typingToken) {
        clearInterval(timer);
        resolve();
        return;
      }

      index = Math.min(index + 2, text.length);
      target.textContent = text.slice(0, index);

      if (index >= text.length) {
        clearInterval(timer);
        resolve();
      }
    }, speed);
  });
}

async function renderAnswer(answer, animate = true) {
  const text = String(answer || "No answer returned.");

  if (animate) {
    await typeText(answerEl, text);
  } else {
    cancelTyping();
    answerEl.textContent = text;
  }

  const html = renderMarkdown(text);
  if (html) {
    answerEl.innerHTML = html;
  }
}

function updateMeta(meta) {
  if (!meta || Object.keys(meta).length === 0) {
    metaEl.textContent = "";
    return;
  }

  metaEl.textContent = `Model: ${meta.model || "?"} | Embed: ${meta.embedModel || "?"} | TopK: ${meta.topK || "?"}`;
}

function scrollToAnswer() {
  answerEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function ask() {
  const question = questionEl.value.trim();

  if (!question) {
    statusEl.textContent = "Please enter a question.";
    return;
  }

  setLoading(true);
  answerEl.textContent = "";
  renderSources([]);

  try {
    const response = await fetch("/ask", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ question }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Request failed");
    }

    currentQuestionEl.textContent = question;
    updateMeta(data.metadata || {});
    await renderAnswer(data.answer || "No answer returned.", true);
    renderSources(data.sources || [], question);

    addHistoryItem({
      question,
      answer: data.answer || "",
      sources: data.sources || [],
      metadata: data.metadata || {},
      createdAt: new Date().toISOString(),
    });

    scrollToAnswer();
  } catch (error) {
    answerEl.textContent = "";
    statusEl.textContent = error.message || "Something went wrong.";
  } finally {
    setLoading(false);
  }
}

askBtn.addEventListener("click", ask);
questionEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    ask();
  }
});

clearHistoryBtn.addEventListener("click", () => {
  history = [];
  saveHistory();
  renderHistory();
});
