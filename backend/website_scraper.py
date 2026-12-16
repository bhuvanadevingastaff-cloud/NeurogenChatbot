import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse, urlunparse
from pathlib import Path
import json
from collections import deque

# 1. Starting website
START_URL = "https://www.neurogenaa.com/"

# 2. Allow only NeuroGen website domains
ALLOWED_DOMAINS = {
    "neurogenaa.com",
    "www.neurogenaa.com"
}

# 3. Maximum pages to extract
MAX_PAGES = 50

# 4. Browser-like request headers
HEADERS = {
    "User-Agent": "NeuroGenWebsiteKnowledgeBot/1.0"
}

# Store extracted content
website_data = []
visited_urls = set()

# Queue for internal website pages
queue = deque([(START_URL, 0)])


def clean_url(url):
    """Normalize URL and remove fragments and query parameters."""

    parsed = urlparse(url)

    return urlunparse((
        parsed.scheme,
        parsed.netloc.lower(),
        parsed.path.rstrip("/") or "/",
        "",
        "",
        ""
    ))


def is_allowed_url(url):
    """Check whether URL belongs to NeuroGen website."""

    parsed = urlparse(url)

    return (
        parsed.scheme in ("http", "https")
        and parsed.hostname in ALLOWED_DOMAINS
    )


def extract_page(url):
    """Download webpage and extract readable text."""

    try:
        response = requests.get(
            url,
            headers=HEADERS,
            timeout=20
        )

        response.raise_for_status()

        # Check HTML content only
        if "text/html" not in response.headers.get(
            "Content-Type", ""
        ):
            return None, []

        soup = BeautifulSoup(response.text, "html.parser")

        # Extract page title
        title = (
            soup.title.get_text(strip=True)
            if soup.title else "Untitled Page"
        )

        # Remove unnecessary elements
        for element in soup.select(
            "script, style, noscript, iframe, svg, nav, footer"
        ):
            element.decompose()

        # Extract readable content
        main_content = (
            soup.find("main")
            or soup.find("article")
            or soup.body
            or soup
        )

        text = main_content.get_text(
            separator="\n",
            strip=True
        )

        # Find internal links only
        internal_links = []

        for link in soup.find_all("a", href=True):

            absolute_url = clean_url(
                urljoin(url, link["href"])
            )

            if is_allowed_url(absolute_url):
                internal_links.append(absolute_url)

        return {
            "url": url,
            "title": title,
            "content": text
        }, internal_links

    except requests.RequestException as error:
        print(f"Error fetching {url}: {error}")
        return None, []


# 5. Crawl internal website pages
while queue and len(visited_urls) < MAX_PAGES:

    current_url, depth = queue.popleft()
    current_url = clean_url(current_url)

    if current_url in visited_urls:
        continue

    if not is_allowed_url(current_url):
        continue

    visited_urls.add(current_url)

    print(f"Extracting: {current_url}")

    page_data, internal_links = extract_page(current_url)

    if page_data and page_data["content"]:
        website_data.append(page_data)

    # Explore internal links up to depth 2
    if depth < 2:

        for link in internal_links:

            if link not in visited_urls:
                queue.append((link, depth + 1))


# 6. Save extracted content
output_path = (
    Path(__file__).resolve().parent.parent
    / "knowledge_base"
    / "website_content.json"
)

output_path.parent.mkdir(parents=True, exist_ok=True)

with open(output_path, "w", encoding="utf-8") as file:
    json.dump(
        website_data,
        file,
        indent=4,
        ensure_ascii=False
    )

# 7. Display extraction summary
print("\n--------------------------------")
print("NEUROGEN WEBSITE EXTRACTION DONE")
print("--------------------------------")

print("Pages visited:", len(visited_urls))
print("Pages extracted:", len(website_data))
print("Saved file:", output_path)

print("\nExtracted page titles:")

for page in website_data:
    print("-", page["title"])
