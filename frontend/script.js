
/* =====================================================
   NEUROGEN CHATBOT FRONTEND
   Backend: FastAPI
   API: POST http://127.0.0.1:8000/chat

   Request:
   { "question": "..." }

   Answer:
   { "status": "answer", "answer": "...", "sources": [] }

   Enquiry:
   { "status": "show_form", "answer": null, "sources": [] }
===================================================== */

(() => {
  "use strict";

  // -----------------------------------------------------
  // API CONFIGURATION
  // -----------------------------------------------------

  const API_BASE =
    window.NEUROGEN_CHAT_API || "http://127.0.0.1:8000";

  const WELCOME_MESSAGE =
    "Hello! Welcome to NeuroGen AI Academy. Ask me about information available on the NeuroGen website.";

  const CHAT_STORAGE_KEY = "neurogen_chat_history_v1";

  const get = (id) => document.getElementById(id);

  // -----------------------------------------------------
  // CHATBOT ELEMENTS
  // -----------------------------------------------------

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

  // -----------------------------------------------------
  // SUGGESTED QUESTIONS
  // -----------------------------------------------------

  // Create suggestion container inside chatbot if missing.

  const suggestions = (() => {
    let element = get("ngSuggestions");

    if (!element && messages) {
      element = document.createElement("div");

      element.id = "ngSuggestions";
      element.className = "ng-suggestions";

      element.setAttribute(
        "aria-label",
        "Suggested questions"
      );

      messages.insertAdjacentElement(
        "afterend",
        element
      );
    }

    return element;
  })();

  const SUGGESTED_QUESTIONS = [
    {
      label: "Start Learning AI",
      question: "I'm a beginner. How should I start learning AI?"
    },
    {
      label: "AI Career Opportunities",
      question: "What career opportunities can AI skills offer?"
    },
    {
      label: "Practical AI Projects",
      question: "What practical AI projects can I build?"
    },
    {
      label: "Plan My Learning Journey",
      question: "How can I plan my AI learning journey?"
    }
  ];

  function renderSuggestions() {
    if (!suggestions) return;

    suggestions.replaceChildren();

    SUGGESTED_QUESTIONS.forEach((item) => {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "ng-chip";
      button.textContent = item.label;

      button.dataset.question = item.question;

      button.addEventListener("click", () => {
        sendQuestion(item.question);
      });

      suggestions.appendChild(button);
    });

    suggestions.hidden = false;
  }

  function hideSuggestions() {
    if (suggestions) {
      suggestions.hidden = true;
    }
  }

  // Fallback styles for suggestion chips.

  if (!document.getElementById("ngSuggestionStyles")) {
    const style = document.createElement("style");

    style.id = "ngSuggestionStyles";

    style.textContent = `
      .ng-suggestions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        padding: 10px 14px;
        background: #f5f7fc;
        border-top: 1px solid #e5eaf3;
      }

      .ng-suggestions[hidden] {
        display: none !important;
      }

      .ng-chip {
        border: 1px solid #3b82f6;
        background: #ffffff;
        color: #172554;
        padding: 9px 13px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .ng-chip:hover {
        background: #172554;
        color: #ffffff;
        border-color: #172554;
      }

      .ng-chip:focus-visible {
        outline: 2px solid #8b5cf6;
        outline-offset: 2px;
      }

      .ng-chip:active {
        transform: scale(0.97);
      }
    `;

    document.head.appendChild(style);
  }

  // -----------------------------------------------------
  // ENQUIRY FORM ELEMENTS
  // -----------------------------------------------------

  const enquiry = get("ngEnquiry");
  const enquiryForm = get("ngEnquiryForm");
  const enquiryNote = get("ngEnquiryNote");
  const footnote = get("ngFootnote");

  const studyFields = get("ngStudyFields");
  const workFields = get("ngWorkFields");

  const statusRadios = document.querySelectorAll(
    'input[name="current_status"]'
  );

  const collegeInput = get("ngCollege");
  const companyInput = get("ngCompany");

  const enquiryBackButton = get("ngEnquiryBack");

  // -----------------------------------------------------
  // STATE VARIABLES
  // -----------------------------------------------------

  let isSending = false;
  let enquiryMode = false;
  let welcomeTimer = null;
  let isRestoringHistory = false;

  // -----------------------------------------------------
  // FORMAT CHATBOT ANSWERS
  // -----------------------------------------------------

  function formatAnswer(text) {
    let answer = String(text || "").trim();

    if (
      /10\+ courses/i.test(answer) &&
      /01\s+CFA/i.test(answer)
    ) {
      answer = answer
        .replace(/including:\s*/i, "including:\n\n")
        .replace(/,\s*(?=0[2-9]\s|10\s)/g, "\n")
        .replace(/\b(0[1-9]|10)\s+/g, "$1. ");
    }

    return answer;
  }

  // -----------------------------------------------------
  // SAVE CHAT HISTORY
  // -----------------------------------------------------

  function saveChatHistory() {
    if (isRestoringHistory || !messages) return;

    const history = Array.from(
      messages.querySelectorAll(".ng-msg")
    )
      .filter(
        (message) => !message.hasAttribute("aria-label")
      )
      .map((message) => ({
        role: message.classList.contains("user")
          ? "user"
          : "bot",

        text: message.textContent || ""
      }));

    try {
      localStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify(history)
      );
    } catch (error) {
      console.warn(
        "Could not save NeuroGen chat history:",
        error
      );
    }
  }

  // -----------------------------------------------------
  // RESTORE CHAT HISTORY
  // -----------------------------------------------------

  function loadChatHistory() {
    if (!messages) return false;

    try {
      const saved = localStorage.getItem(
        CHAT_STORAGE_KEY
      );

      if (!saved) return false;

      const history = JSON.parse(saved);

      if (!Array.isArray(history)) return false;

      isRestoringHistory = true;

      messages.replaceChildren();

      history.forEach((item) => {
        if (
          item &&
          (item.role === "user" || item.role === "bot") &&
          typeof item.text === "string"
        ) {
          addMessage(item.role, item.text, false);
        }
      });

      isRestoringHistory = false;

      messages.scrollTop = messages.scrollHeight;

      return messages.children.length > 0;

    } catch (error) {
      isRestoringHistory = false;

      console.warn(
        "Could not restore NeuroGen chat history:",
        error
      );

      return false;
    }
  }

  // -----------------------------------------------------
  // OPEN CHATBOT
  // -----------------------------------------------------

function openChat() {
    bot.dataset.state = "open";

    chatWindow.setAttribute("aria-hidden", "false");

    launcher.setAttribute("aria-expanded", "true");

    popup.hidden = true;

    if (messages.children.length === 0) {
        addMessage("bot", WELCOME_MESSAGE);
    }

    // Always show suggestions when opening the chatbot
    if (!enquiryMode) {
        renderSuggestions();
    }

    window.setTimeout(() => {
        if (!enquiryMode) {
            input.focus();
        }
    }, 200);
}

  // -----------------------------------------------------
  // CLOSE CHATBOT
  // -----------------------------------------------------

  function closeChat() {
    bot.dataset.state = "closed";

    chatWindow.setAttribute(
      "aria-hidden",
      "true"
    );

    launcher.setAttribute(
      "aria-expanded",
      "false"
    );

    launcher.setAttribute(
      "aria-label",
      "Open NeuroGen chat assistant"
    );

    launcher.focus();
  }

  launcher.addEventListener("click", openChat);

  closeButton.addEventListener(
    "click",
    closeChat
  );

  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      bot.dataset.state === "open"
    ) {
      closeChat();
    }
  });

  // -----------------------------------------------------
  // WELCOME POPUP
  // -----------------------------------------------------

  welcomeTimer = window.setTimeout(() => {
    if (bot.dataset.state === "closed") {
      popup.hidden = false;
    }
  }, 4500);

  popupClose.addEventListener("click", () => {
    popup.hidden = true;

    if (welcomeTimer) {
      window.clearTimeout(welcomeTimer);
    }
  });

  // -----------------------------------------------------
  // ADD CHAT MESSAGE
  // -----------------------------------------------------

  function addMessage(role, text, shouldSave = true) {
    const message = document.createElement("div");

    message.className =
      role === "user"
        ? "ng-msg user"
        : "ng-msg bot";

    message.textContent =
      role === "bot"
        ? formatAnswer(text)
        : String(text);

    messages.appendChild(message);

    messages.scrollTop = messages.scrollHeight;

    if (shouldSave) {
      saveChatHistory();
    }

    return message;
  }

  // Restore previous conversation on page load.

  loadChatHistory();

  // -----------------------------------------------------
  // TYPING INDICATOR
  // -----------------------------------------------------

  function addTypingIndicator() {
    const indicator = document.createElement("div");

    indicator.className = "ng-msg bot";

    indicator.setAttribute(
      "aria-label",
      "Assistant is typing"
    );

    const dots = document.createElement("span");

    dots.className = "ng-typing";

    for (let i = 0; i < 3; i += 1) {
      dots.appendChild(
        document.createElement("span")
      );
    }

    indicator.appendChild(dots);

    messages.appendChild(indicator);

    messages.scrollTop = messages.scrollHeight;

    return indicator;
  }

  // -----------------------------------------------------
  // SHOW ENQUIRY FORM ONLY
  // -----------------------------------------------------

  function showEnquiryOnly() {
    enquiryMode = true;

    hideSuggestions();

    messages.hidden = true;
    chatForm.hidden = true;

    enquiry.hidden = false;

    footnote.hidden = true;

    input.value = "";
  }

  // -----------------------------------------------------
  // RESTORE CHAT VIEW / NEW CHAT
  // -----------------------------------------------------

  function restoreChatView(clearHistory = false) {
    enquiryMode = false;

    messages.hidden = false;
    chatForm.hidden = false;

    enquiry.hidden = true;

    footnote.hidden = false;
    enquiryNote.hidden = true;

    if (clearHistory) {
      messages.replaceChildren();

      try {
        localStorage.removeItem(CHAT_STORAGE_KEY);
      } catch (error) {
        console.warn(
          "Could not clear saved NeuroGen chat history:",
          error
        );
      }

      addMessage("bot", WELCOME_MESSAGE);

      renderSuggestions();
    }
  }

  // -----------------------------------------------------
  // SEND QUESTION TO FASTAPI BACKEND
  // -----------------------------------------------------

  async function sendQuestion(question) {
    const cleanQuestion = String(
      question || ""
    ).trim();

    if (
      !cleanQuestion ||
      isSending ||
      enquiryMode
    ) {
      return;
    }

    hideSuggestions();

    addMessage("user", cleanQuestion);

    input.value = "";
    input.style.height = "auto";

    isSending = true;

    sendButton.disabled = true;

    const typing = addTypingIndicator();

    try {
      const response = await fetch(
        `${API_BASE}/chat`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify({
            question: cleanQuestion
          })
        }
      );

      if (!response.ok) {
        throw new Error(
          `Chat API returned HTTP ${response.status}`
        );
      }

      const data = await response.json();

      typing.remove();

      // Website-supported answer.

      if (
        data.status === "answer" &&
        typeof data.answer === "string" &&
        data.answer.trim()
      ) {
        addMessage(
          "bot",
          data.answer.trim()
        );
      }

      // Unsupported question: show enquiry form only.

      else if (data.status === "show_form") {
        showEnquiryOnly();
      }

      else {
        throw new Error(
          "Unexpected response received from the chat API"
        );
      }

    } catch (error) {
      typing.remove();

      console.error(
        "NeuroGen chatbot connection error:",
        error
      );

      addMessage(
        "bot",
        "The assistant is temporarily unavailable. Please try again shortly."
      );

    } finally {
      isSending = false;

      sendButton.disabled = false;

      if (!enquiryMode) {
        input.focus();
      }
    }
  }

  // -----------------------------------------------------
  // CHAT FORM SUBMISSION
  // -----------------------------------------------------

  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();

    sendQuestion(input.value);
  });

  // -----------------------------------------------------
  // ENTER / SHIFT + ENTER
  // -----------------------------------------------------

  input.addEventListener("keydown", (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();

      if (
        !isSending &&
        !enquiryMode &&
        input.value.trim()
      ) {
        chatForm.requestSubmit();
      }
    }
  });

  // -----------------------------------------------------
  // AUTO RESIZE INPUT
  // -----------------------------------------------------

  input.addEventListener("input", () => {
    input.style.height = "auto";

    input.style.height =
      `${Math.min(input.scrollHeight, 100)}px`;
  });

  // -----------------------------------------------------
  // NEW CHAT BUTTON
  // -----------------------------------------------------

  clearButton.addEventListener("click", () => {
    if (isSending) return;

    restoreChatView(true);

    input.focus();
  });

  // -----------------------------------------------------
  // ENQUIRY FORM STATUS FIELDS
  // -----------------------------------------------------

  function updateEnquiryStatusFields() {
    const selected = document.querySelector(
      'input[name="current_status"]:checked'
    );

    const status = selected
      ? selected.value
      : "";

    studyFields.hidden =
      status !== "Studying";

    workFields.hidden =
      status !== "Working";

    collegeInput.required =
      status === "Studying";

    companyInput.required =
      status === "Working";
  }

  statusRadios.forEach((radio) => {
    radio.addEventListener(
      "change",
      updateEnquiryStatusFields
    );
  });

  // -----------------------------------------------------
  // BACK TO CHAT BUTTON
  // -----------------------------------------------------

  enquiryBackButton.addEventListener("click", () => {
    restoreChatView();

    if (messages.children.length <= 1) {
      renderSuggestions();
    } else {
      hideSuggestions();
    }

    input.focus();
  });

  // -----------------------------------------------------
  // ENQUIRY FORM SUBMISSION
  // -----------------------------------------------------

  enquiryForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const formData = new FormData(enquiryForm);

    const enquiryData = Object.fromEntries(
      formData.entries()
    );

    console.log(
      "NeuroGen enquiry preview:",
      enquiryData
    );

    enquiryNote.textContent =
      "Your details have been validated. Enquiry submission will be enabled after backend integration.";

    enquiryNote.hidden = false;
  });

})();
