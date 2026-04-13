/* ============================================================
   AI Chatbot – script.js
   ============================================================
   HOW TO CONNECT YOUR AI API:
   ---------------------------
   1. Replace the entire body of `fetchAIResponse(messages)` below
      with your real API call.
   2. The `messages` argument is an array of OpenAI-style chat
      messages: [{ role: "user"|"assistant", content: "..." }, ...]
   3. Your function must return the AI's reply as a plain string.
   ============================================================ */

/* ------------------------------------------------------------------ */
/*  Configuration                                                       */
/* ------------------------------------------------------------------ */
const CONFIG = {
  apiKey:    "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",
  apiUrl:    "https://api.groq.com/openai/v1/chat/completions",
  model:     "llama-3.3-70b-versatile",
  maxTokens: 1024,
  systemPrompt: "You are Sami AI, a helpful, creative, and clever assistant. You can answer any questions, help with coding, writing, problem-solving, and general conversation."
};

/* ---------- State ---------- */
const state = {
  messages: [], // Array of { role, content } objects
  isLoading: false,
  isListening: false,
};

const micBtn = document.getElementById("mic-btn");

/* ------------------------------------------------------------------ */
/*  DOM References                                                      */
/* ------------------------------------------------------------------ */
const messagesContainer = document.getElementById("messages-container");
const userInput          = document.getElementById("user-input");
const sendBtn            = document.getElementById("send-btn");
const welcomeScreen      = document.getElementById("welcome-screen");
const historyList        = document.getElementById("history-list");
const chatTitle          = document.getElementById("chat-title");
const newChatBtn         = document.getElementById("new-chat-btn");
const menuToggle         = document.getElementById("menu-toggle");
const sidebar            = document.getElementById("sidebar");
const overlay            = document.getElementById("overlay");

/* ------------------------------------------------------------------ */
/*  ★  API INTEGRATION FUNCTION  ★                                     */
/* ------------------------------------------------------------------ */
async function fetchAIResponse(messages) {
  const response = await fetch(CONFIG.apiUrl, {
    method: "POST",
    headers: {
      "Content-Type":  "application/json",
      "Authorization": `Bearer ${CONFIG.apiKey}`
    },
    body: JSON.stringify({
      model:       CONFIG.model,
      max_tokens:  CONFIG.maxTokens,
      messages: [
        { role: "system", content: CONFIG.systemPrompt },
        ...messages
      ]
    })
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error?.message || `HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

/* ------------------------------------------------------------------ */
/*  Core: Send Message                                                  */
/* ------------------------------------------------------------------ */
async function sendMessage(text) {
  text = (text || userInput.value).trim();
  if (!text || state.isLoading) return;

  // Clear input & hide welcome
  userInput.value = "";
  adjustTextarea();
  hideWelcome();

  // Append user message to UI and state
  const userMsg = { role: "user", content: text };
  state.messages.push(userMsg);
  appendMessage("user", text);

  // Show typing indicator
  setLoading(true);

  try {
    const reply = await fetchAIResponse([...state.messages]);

    // Guard: don't add if request was reset mid-flight
    if (!state.isLoading) return;

    const aiMsg = { role: "assistant", content: reply };
    state.messages.push(aiMsg);
    
    // Use simulated streaming for AI
    setLoading(false);
    await streamText("ai", reply);

    // Update sidebar history after first exchange
    if (state.messages.length === 2) {
      addHistoryItem(text.slice(0, 40) + (text.length > 40 ? "…" : ""));
    }

  } catch (error) {
    setLoading(false);
    console.error("AI API error:", error);
    appendMessage("error", `⚠️ Error: ${error.message}. Please check your API configuration and try again.`);
  }
}

/* ------------------------------------------------------------------ */
/*  UI Helpers                                                          */
/* ------------------------------------------------------------------ */
function appendMessage(role, content) {
  // Remove welcome screen node if still in DOM
  welcomeScreen?.remove();

  const isUser  = role === "user";
  const isError = role === "error";
  const time    = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const wrapper = document.createElement("div");
  wrapper.className = `message ${isError ? "error" : role}`;

  const avatarLabel = isUser ? "U" : "AI";

  wrapper.innerHTML = `
    <div class="message-avatar">${avatarLabel}</div>
    <div class="message-content">
      <div class="message-bubble">${escapeHtml(content || "")}</div>
      <div class="message-footer">
        <span class="message-time">${time}</span>
        <button class="copy-btn" onclick="copyMessage(this)" title="Copy text">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
        </button>
        ${!isUser && !isError ? `<button class="speaker-btn" onclick="toggleSpeech(this)" title="Read aloud">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
          </svg>
        </button>` : ""}
      </div>
    </div>
  `;

  messagesContainer.appendChild(wrapper);
  scrollToBottom();
  return wrapper.querySelector(".message-bubble");
}

/* ------------------------------------------------------------------ */
/*  Simulated Streaming (Typewriter Effect)                             */
/* ------------------------------------------------------------------ */
async function streamText(role, fullText) {
  const bubble = appendMessage(role, "");
  const words = fullText.split(" ");
  let currentText = "";

  bubble.classList.add("streaming");

  for (let i = 0; i < words.length; i++) {
    currentText += (i === 0 ? "" : " ") + words[i];
    
    // Parse markdown on every step
    bubble.innerHTML = marked.parse(currentText);
    
    scrollToBottom();
    await new Promise(r => setTimeout(r, 15 + Math.random() * 40));
  }
  
  bubble.classList.remove("streaming");
  bubble.innerHTML = marked.parse(fullText);
}

// Global Copy Function
async function copyMessage(btn) {
  const content = btn.closest(".message-content").querySelector(".message-bubble").innerText;
  try {
    await navigator.clipboard.writeText(content);
    const originalSvg = btn.innerHTML;
    btn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;
    setTimeout(() => { btn.innerHTML = originalSvg; }, 2000);
  } catch (err) {
    console.error("Failed to copy:", err);
  }
}

// Audio Playback (TTS)
let currentUtterance = null;
function toggleSpeech(btn) {
  const content = btn.closest(".message-content").querySelector(".message-bubble").innerText;
  
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    if (btn.classList.contains("playing")) {
      btn.classList.remove("playing");
      return;
    }
  }

  const utterance = new SpeechSynthesisUtterance(content);
  utterance.onend = () => btn.classList.remove("playing");
  
  btn.classList.add("playing");
  window.speechSynthesis.speak(utterance);
}

// Voice Interaction (STT)
if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    state.isListening = true;
    micBtn.classList.add("listening");
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    userInput.value = transcript;
    userInput.focus();
  };

  recognition.onend = () => {
    state.isListening = false;
    micBtn.classList.remove("listening");
  };

  micBtn.onclick = () => {
    if (state.isListening) {
      recognition.stop();
    } else {
      recognition.start();
    }
  };
} else {
  micBtn.style.display = "none";
}

function setLoading(on) {
  state.isLoading = on;
  sendBtn.disabled = on;

  if (on) {
    const indicator = document.createElement("div");
    indicator.className = "typing-indicator";
    indicator.id = "typing-indicator";
    indicator.innerHTML = `
      <div class="message-avatar">AI</div>
      <div class="typing-dots">
        <span></span><span></span><span></span>
      </div>
    `;
    messagesContainer.appendChild(indicator);
    scrollToBottom();
  } else {
    document.getElementById("typing-indicator")?.remove();
  }
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    messagesContainer.scrollTo({
      top: messagesContainer.scrollHeight,
      behavior: "smooth"
    });
  });
}

function hideWelcome() {
  const ws = document.getElementById("welcome-screen");
  if (ws) ws.style.display = "none";
}

function addHistoryItem(label) {
  // Remove empty-state placeholder if present
  document.getElementById("history-placeholder")?.remove();

  const item = document.createElement("div");
  item.className = "history-item";
  item.textContent = label;
  item.title = label;
  item.addEventListener("click", () => {
    // Clicking a history item is a UX stub – you can implement
    // multi-session storage here (e.g. localStorage).
    chatTitle.textContent = label;
    item.style.background = "var(--bg-input)";
    item.style.color = "var(--text-primary)";
  });
  historyList.prepend(item);
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* ------------------------------------------------------------------ */
/*  Textarea Auto-Resize                                               */
/* ------------------------------------------------------------------ */
function adjustTextarea() {
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 180) + "px";
}

/* ------------------------------------------------------------------ */
/*  Suggestion Chips                                                    */
/* ------------------------------------------------------------------ */
function initChips() {
  document.querySelectorAll(".chip").forEach(chip => {
    chip.addEventListener("click", () => {
      userInput.value = chip.dataset.prompt;
      adjustTextarea();
      userInput.focus();
    });
  });
}

/* ------------------------------------------------------------------ */
/*  New Chat                                                            */
/* ------------------------------------------------------------------ */
function startNewChat() {
  state.messages  = [];
  state.isLoading = false;

  // Clear messages and re-inject welcome screen
  messagesContainer.innerHTML = `
    <div class="welcome-screen" id="welcome-screen">
      <div class="welcome-icon">✦</div>
      <h1 class="welcome-title">How can I help you?</h1>
      <p class="welcome-subtitle">Ask me anything — coding, writing, math, ideas, or just a conversation.</p>
      <div class="suggestion-chips">
        <button class="chip" data-prompt="Explain quantum computing in simple terms">Explain quantum computing</button>
        <button class="chip" data-prompt="Write a Python function to sort a list">Write Python code</button>
        <button class="chip" data-prompt="Give me 5 creative business ideas for 2025">Business ideas</button>
        <button class="chip" data-prompt="What are the best practices for REST API design?">REST API design</button>
      </div>
    </div>
  `;

  initChips();
  chatTitle.textContent = "New Chat";
  sendBtn.disabled = false;
  closeSidebar();
}

/* ------------------------------------------------------------------ */
/*  Mobile Sidebar                                                      */
/* ------------------------------------------------------------------ */
function openSidebar() {
  sidebar.classList.add("open");
  overlay.classList.add("visible");
}

function closeSidebar() {
  sidebar.classList.remove("open");
  overlay.classList.remove("visible");
}

/* ------------------------------------------------------------------ */
/*  Event Listeners                                                     */
/* ------------------------------------------------------------------ */

// Send on button click
sendBtn.addEventListener("click", () => sendMessage());

// Send on Enter (Shift+Enter = newline)
userInput.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Auto-resize textarea
userInput.addEventListener("input", adjustTextarea);

// New chat
newChatBtn.addEventListener("click", startNewChat);

// Mobile sidebar
menuToggle.addEventListener("click", openSidebar);
overlay.addEventListener("click", closeSidebar);

/* ------------------------------------------------------------------ */
/*  Init                                                                */
/* ------------------------------------------------------------------ */
document.addEventListener("DOMContentLoaded", () => {
  initChips();
  userInput.focus();
});
