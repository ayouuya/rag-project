# RAG Project

Ce projet est une application RAG locale construite avec `Node.js`, `Express`, `LangChain`, `Ollama` et `Chroma`.
Elle permet d'envoyer des documents `.pdf` et `.txt`, puis de poser des questions avec des sources.

## Vue d'ensemble du fonctionnement

1. Upload d'un document depuis l'interface web
2. Extraction du texte (PDF/TXT) et découpage en `chunks`
3. Embeddings générés avec `OllamaEmbeddings`
4. Stockage dans Chroma
5. Recherche vectorielle à la question (`/ask`)
6. Génération d'une réponse basée sur le contexte
7. Affichage des sources et export JSON pour RAGAS (`/export`)

## Fichiers et dossiers

### Racine du projet

- `server.js`
	- Serveur Express + endpoints API.
	- Upload PDF/TXT (`/upload`), Q/R (`/ask`), documents (`/documents`), santé (`/health`), export RAGAS (`/export`).
	- Extraction PDF via `pdf-parse`, chunking, embeddings, stockage Chroma.
	- Suit en mémoire les documents uploadés et les interactions RAG.

- `index.js`
	- Test minimal du modèle `ChatOllama`.

- `embeddings.js`
	- Test minimal d'embeddings `OllamaEmbeddings`.

- `vectorstore.js`
	- Petit script d'ingestion vers Chroma avec documents d'exemple.

- `package.json`
	- Scripts et dépendances du projet (`npm start`, `npm run ingest`).

- `package-lock.json`
	- Verrouillage des versions des dépendances.

- `README.md`
	- Ce document d'explication.

### Dossier `public/`

- `public/chat.html`
	- Interface principale (HTML/CSS/JS).
	- Upload PDF/TXT, liste des documents, sélection de sources, chat, affichage des sources, export JSON.

- `public/app.js`
	- Ancien script frontend (non utilisé par l'interface actuelle).

### Dossier `ra_eval/`

- `ra_eval/data.json`
	- Fichier d'export JSON utilisé pour l'évaluation RAGAS.

- `ra_eval/evaluate.py`
	- Script Python qui charge `data.json`, prépare un `Dataset`, et lance RAGAS.
	- Métriques : `faithfulness`, `answer_relevancy`, `context_precision`.

### Dossiers techniques

- `node_modules/` : dépendances installées par `npm`.
- `.git/` : historique Git.

## Variables d'environnement

- `OLLAMA_EMBED_MODEL` : modèle d'embeddings (défaut `nomic-embed-text`)
- `OLLAMA_MODEL` : modèle de génération (défaut `tinyllama`)
- `CHROMA_URL` : URL Chroma (défaut `http://localhost:8000`)
- `CHROMA_COLLECTION` : collection Chroma (défaut `rag-course`)
- `TOP_K` : nombre de passages retournés (défaut `4`)
- `CHROMA_COLLECTION` : nom de la collection, par défaut `rag-course`
- `TOP_K` : nombre de résultats récupérés
- `MAX_INTERACTIONS` : nombre maximum d'interactions gardées pour l'export
- `CHUNK_SIZE` : taille des morceaux de texte
- `CHUNK_OVERLAP` : chevauchement entre morceaux
- `PORT` : port du serveur, par défaut `3000`

## Comment lancer le projet

### 1. Installer les dépendances

```bash
npm install
```

### 2. Lancer Ollama

Il faut avoir Ollama installé et disposer des modèles utilisés, par exemple :

```bash
ollama pull tinyllama
ollama pull nomic-embed-text
```

### 3. Lancer Chroma

Le serveur Chroma doit être disponible sur :

```bash
http://localhost:8000
```

### 4. Démarrer l'application

```bash
npm start
```

Puis ouvrir :

```bash
http://localhost:3000
```

## Résumé rapide

Si on résume très simplement :

- `server.js` = le backend principal
- `chat.html` = l'interface utilisateur
- `vectorstore.js` = ajout de documents de test dans Chroma
- `embeddings.js` = test des embeddings
- `index.js` = test du modèle de chat
- `ra_eval/evaluate.py` = évaluation des réponses RAG
- `ra_eval/data.json` = données d'évaluation

