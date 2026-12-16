
import json
import os
import chromadb

from pathlib import Path
from dotenv import load_dotenv
from google import genai
from google.genai import types


# ==========================================
# 1. PROJECT CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise ValueError("GEMINI_API_KEY is missing from .env")

client = genai.Client(api_key=API_KEY)

INPUT_FILE = BASE_DIR / "knowledge_base" / "website_content.json"
DB_PATH = BASE_DIR / "knowledge_base" / "chroma_db"


# ==========================================
# 2. INITIALIZE CHROMADB
# ==========================================

chroma_client = chromadb.PersistentClient(
    path=str(DB_PATH)
)

collection = chroma_client.get_or_create_collection(
    name="neurogen_website"
)


# ==========================================
# 3. TEXT CHUNKING
# ==========================================

def create_chunks(text, chunk_size=500, overlap=80):

    words = text.split()

    chunks = []

    start = 0

    while start < len(words):

        end = start + chunk_size

        chunk = " ".join(words[start:end])

        if chunk.strip():
            chunks.append(chunk)

        start += chunk_size - overlap

    return chunks


# ==========================================
# 4. GENERATE EMBEDDINGS
# ==========================================

def generate_embedding(text, task_type):

    response = client.models.embed_content(
        model="gemini-embedding-001",
        contents=text,
        config=types.EmbedContentConfig(
            task_type=task_type,
            output_dimensionality=768
        )
    )

    return response.embeddings[0].values


# ==========================================
# 5. LOAD WEBSITE CONTENT
# ==========================================

def load_website_content():

    if not INPUT_FILE.exists():

        raise FileNotFoundError(
            "website_content.json not found. Run website_scraper.py first."
        )

    with open(INPUT_FILE, "r", encoding="utf-8") as file:

        data = json.load(file)

    if not isinstance(data, list):
        raise ValueError("Website content must be a JSON list.")

    return data


# ==========================================
# 6. BUILD WEBSITE KNOWLEDGE BASE
# ==========================================

def build_knowledge_base():

    website_pages = load_website_content()

    documents = []
    ids = []
    metadatas = []

    for page_number, page in enumerate(website_pages):

        page_title = page.get("title", "Untitled")
        page_url = page.get("url", "")
        content = page.get("content", "")

        if not content.strip():
            continue

        chunks = create_chunks(content)

        for chunk_number, chunk in enumerate(chunks):

            document_id = (
                f"page_{page_number}_chunk_{chunk_number}"
            )

            documents.append(chunk)

            ids.append(document_id)

            metadatas.append({
                "title": page_title,
                "url": page_url
            })

    if not documents:

        raise ValueError(
            "No website content found to create the knowledge base."
        )

    # Remove old records before rebuilding
    existing_ids = collection.get()["ids"]

    if existing_ids:
        collection.delete(ids=existing_ids)

    # Process chunks in batches
    batch_size = 50

    for start in range(0, len(documents), batch_size):

        batch_documents = documents[start:start + batch_size]

        batch_ids = ids[start:start + batch_size]

        batch_metadata = metadatas[start:start + batch_size]

        embeddings = []

        for document in batch_documents:

            embedding = generate_embedding(
                document,
                "RETRIEVAL_DOCUMENT"
            )

            embeddings.append(embedding)

        collection.add(
            ids=batch_ids,
            documents=batch_documents,
            embeddings=embeddings,
            metadatas=batch_metadata
        )

        print(
            f"Stored {min(start + batch_size, len(documents))}"
            f"/{len(documents)} chunks"
        )

    print("\n================================")
    print("NEUROGEN KNOWLEDGE BASE CREATED")
    print("================================")

    print("Total pages:", len(website_pages))
    print("Total chunks:", collection.count())


# ==========================================
# 7. SEARCH WEBSITE CONTENT
# ==========================================

def search_website(question, top_k=5):

    total_chunks = collection.count()

    if total_chunks == 0:

        return {
            "documents": [[]],
            "metadatas": [[]],
            "distances": [[]]
        }

    question_embedding = generate_embedding(
        question,
        "RETRIEVAL_QUERY"
    )

    results = collection.query(
        query_embeddings=[question_embedding],
        n_results=min(top_k, total_chunks),
        include=["documents", "metadatas", "distances"]
    )

    return results


# ==========================================
# 8. TEST RAG PIPELINE
# ==========================================

if __name__ == "__main__":

    build_knowledge_base()

    print("\nTesting website retrieval...")

    question = "What courses does NeuroGen offer?"

    results = search_website(question)

    for document in results["documents"][0]:

        print("\nRetrieved website content:")
        print(document)
