/* =====================================================
   NEUROGEN CHATBOT FRONTEND
   Matches backend/main.py:
   POST http://127.0.0.1:8000/chat
   Request:  { "question": "..." }
   Answer:   { "status": "answer", "answer": "...", "sources": [] }
   Form:     { "status": "show_form", "answer": null, "sources": [] }
===================================================== */

(() => {
  "use strict";

  // Local development API. Change this URL when deploying the backend.
  const API_BASE = window.NEUROGEN_CHAT_API || "http://127.0.0.1:8000";
  const WELCOME_MESSAGE =
    "Hello! Welcome to NeuroGen AI Academy. Ask me about information available on the NeuroGen website.";

  const get = (id) => document.getElementById(id);

  const bot = get("ngBot");
  const launcher = get("ngLauncher");
  const chatWindow = get("ngWindow");
  const popup = get("ngPopup");
  const popupClose = get("ngPopupClose");
  const closeButton = get("ngClose");
  const clearButton = get("ngClear");

  const messages = get("ngMessages");
  const chatForm = get("ngChatForm");
  const input = get("ngInput");
  const sendButton = get("ngSend");

  const enquiry = get("ngEnquiry");
  const enquiryForm = get("ngEnquiryForm");
  const enquiryNote = get("ngEnquiryNote");
  const footnote = get("ngFootnote");

  let isSending = false;
  let enquiryMode = false;
  let welcomeTimer = null;

  function openChat() {
    bot.dataset.state = "open";
    chatWindow.setAttribute("aria-hidden", "false");
    launcher.setAttribute("aria-expanded", "true");
    launcher.setAttribute("aria-label", "Open NeuroGen chat assistant");
    popup.hidden = true;

    if (!messages.children.length && !enquiryMode) {
      addMessage("bot", WELCOME_MESSAGE);
    }

    window.setTimeout(() => {
      if (!enquiryMode) input.focus();
    }, 200);
  }

  function closeChat() {
    bot.dataset.state = "closed";
    chatWindow.setAttribute("aria-hidden", "true");
    launcher.setAttribute("aria-expanded", "false");
    launcher.setAttribute("aria-label", "Open NeuroGen chat assistant");
    launcher.focus();
  }

  launcher.addEventListener("click", openChat);
  closeButton.addEventListener("click", closeChat);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && bot.dataset.state === "open") {
      closeChat();
    }
  });

  // Show a small welcome bubble after a short delay. It does not cover the chat.
  welcomeTimer = window.setTimeout(() => {
    if (bot.dataset.state === "closed") popup.hidden = false;
  }, 4500);

  popupClose.addEventListener("click", () => {
    popup.hidden = true;
    if (welcomeTimer) window.clearTimeout(welcomeTimer);
  });

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function addMessage(role, text) {
    const message = document.createElement("div");
    message.className = role === "user" ? "ng-msg user" : "ng-msg bot";
    // Use textContent to prevent HTML/script injection from model output.
    message.textContent = String(text);
    messages.appendChild(message);
    messages.scrollTop = messages.scrollHeight;
    return message;
  }

  function addTypingIndicator() {
    const indicator = document.createElement("div");
    indicator.className = "ng-msg bot";
    indicator.setAttribute("aria-label", "Assistant is typing");

    const dots = document.createElement("span");
    dots.className = "ng-typing";

    for (let i = 0; i < 3; i += 1) {
      dots.appendChild(document.createElement("span"));
    }

    indicator.appendChild(dots);
    messages.appendChild(indicator);
    messages.scrollTop = messages.scrollHeight;
    return indicator;
  }

  function showEnquiryOnly() {
    enquiryMode = true;
    messages.hidden = true;
    chatForm.hidden = true;
    enquiry.hidden = false;
    footnote.hidden = true;
    input.value = "";
  }

  function restoreChatView() {
    enquiryMode = false;
    messages.hidden = false;
    chatForm.hidden = false;
    enquiry.hidden = true;
    footnote.hidden = false;
    enquiryNote.hidden = true;
    messages.replaceChildren();
    addMessage("bot", WELCOME_MESSAGE);
  }

  async function sendQuestion(question) {
    const cleanQuestion = String(question || "").trim();

    if (!cleanQuestion || isSending || enquiryMode) return;

    addMessage("user", cleanQuestion);
    input.value = "";
    input.style.height = "auto";

    isSending = true;
    sendButton.disabled = true;
    const typing = addTypingIndicator();

    try {
      const response = await fetch(`${API_BASE}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: cleanQuestion })
      });

      if (!response.ok) {
        throw new Error(`Chat API returned HTTP ${response.status}`);
      }

      const data = await response.json();
      typing.remove();

      if (data.status === "answer" &&
          typeof data.answer === "string" &&
          data.answer.trim()) {
        addMessage("bot", data.answer.trim());
      } else if (data.status === "show_form") {
        // Strict requirement: show only the enquiry form for unrelated
        // questions or information not found in the NeuroGen website.
        showEnquiryOnly();
      } else {
        throw new Error("Unexpected response received from the chat API");
      }
    } catch (error) {
      typing.remove();
      console.error("NeuroGen chatbot connection error:", error);

      // A technical failure is not treated as an unsupported question.
      addMessage(
        "bot",
        "The assistant is temporarily unavailable. Please try again shortly."
      );
    } finally {
      isSending = false;
      sendButton.disabled = false;
      if (!enquiryMode) input.focus();
    }
  }

  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    sendQuestion(input.value);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendQuestion(input.value);
    }
  });

  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 100)}px`;
  });

  clearButton.addEventListener("click", () => {
    if (isSending) return;
    restoreChatView();
    input.focus();
  });

  enquiryForm.addEventListener("submit", (event) => {
    event.preventDefault();

    // Demo only: this form is not connected to a database, email or WhatsApp.
    // Add a dedicated backend enquiry endpoint before collecting real enquiries.
    enquiryNote.textContent =
      "The enquiry form is displayed correctly. Submission is not connected yet.";
    enquiryNote.hidden = false;
  });
})();
