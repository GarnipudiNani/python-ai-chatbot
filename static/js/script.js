const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendBtn = document.getElementById("send-btn");
const appLayout = document.getElementById("app-layout");
const newChatBtn = document.getElementById("new-chat-btn");
const historyList = document.getElementById("history-list");
const sidebarToggleBtn = document.getElementById("sidebar-toggle-btn");
const sidebarOverlay = document.getElementById("sidebar-overlay");

const docUpload = document.getElementById("doc-upload");
const uploadBtn = document.getElementById("upload-btn");
const pendingDocumentPill = document.getElementById("pending-document-pill");
const pendingDocumentName = document.getElementById("pending-document-name");
const removePendingDocBtn = document.getElementById("remove-pending-doc-btn");
const activeDocBar = document.getElementById("active-doc-bar");
const activeDocumentBadge = document.getElementById("active-document-badge");
const backToChatBtn = document.getElementById("back-to-chat-btn");
const attachmentStatus = document.getElementById("attachment-status");

const sessionsStorageKey = "ai_chatbot_sessions";
const welcomeMessage = "Hello! Ask me anything, or upload a PDF/DOCX document to chat with your file.";
let activeFilename = null;
let pendingFilename = null;
let isUploading = false;
let isClearing = false;
let isChatting = false;
let sessions = loadSessions();
let activeSession = createSession();

function createSession() {
    return {
        id: window.crypto && typeof window.crypto.randomUUID === "function"
            ? window.crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title: "",
        updatedAt: new Date().toISOString(),
        messages: [],
    };
}

function loadSessions() {
    try {
        const storedSessions = window.localStorage.getItem(sessionsStorageKey);
        if (!storedSessions) return [];

        const parsedSessions = JSON.parse(storedSessions);
        if (!Array.isArray(parsedSessions)) {
            throw new Error("Chat history must be a list of sessions.");
        }

        return parsedSessions
            .filter((session) =>
                session &&
                typeof session.id === "string" &&
                Array.isArray(session.messages)
            )
            .map((session) => ({
                id: session.id,
                title: typeof session.title === "string" ? session.title : "",
                updatedAt: typeof session.updatedAt === "string" ? session.updatedAt : "",
                messages: session.messages
                    .filter((message) =>
                        message &&
                        (message.role === "user" || message.role === "bot") &&
                        typeof message.text === "string"
                    )
                    .map((message) => ({
                        role: message.role,
                        text: message.text,
                        ...(typeof message.attachmentName === "string"
                            ? { attachmentName: message.attachmentName }
                            : {}),
                    })),
            }));
    } catch (error) {
        console.error("Could not load saved chat sessions:", error);
        return [];
    }
}

function saveSessions() {
    try {
        window.localStorage.setItem(sessionsStorageKey, JSON.stringify(sessions));
    } catch (error) {
        console.error("Could not save chat sessions:", error);
    }
}

function saveActiveSession() {
    const firstUserMessage = activeSession.messages.find((message) => message.role === "user");
    if (firstUserMessage) {
        const title = firstUserMessage.text.trim().replace(/\s+/g, " ");
        activeSession.title = Array.from(title).slice(0, 32).join("");
    }
    activeSession.updatedAt = new Date().toISOString();

    const existingIndex = sessions.findIndex((session) => session.id === activeSession.id);
    if (existingIndex === -1) {
        sessions.push(activeSession);
    } else {
        sessions[existingIndex] = activeSession;
    }
    sessions.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    saveSessions();
    renderHistory();
}

function renderHistory() {
    historyList.innerHTML = "";
    const sortedSessions = [...sessions].sort((left, right) =>
        right.updatedAt.localeCompare(left.updatedAt)
    );

    for (const session of sortedSessions) {
        const historyItem = document.createElement("div");
        historyItem.classList.add("history-item");
        if (session.id === activeSession.id) {
            historyItem.classList.add("active");
        }

        const selectButton = document.createElement("button");
        selectButton.type = "button";
        selectButton.classList.add("history-select-btn");
        selectButton.textContent = session.title || "New chat";
        selectButton.title = session.title || "New chat";
        selectButton.addEventListener("click", () => loadSession(session.id));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.classList.add("history-delete-btn");
        deleteButton.textContent = "×";
        deleteButton.setAttribute("aria-label", `Delete ${session.title || "chat"}`);
        deleteButton.title = "Delete chat";
        deleteButton.addEventListener("click", () => deleteSession(session.id));

        historyItem.append(selectButton, deleteButton);
        historyList.appendChild(historyItem);
    }
}

function renderConversation(messages) {
    chatBox.innerHTML = "";
    if (!messages.length) {
        addMessage(welcomeMessage, "bot-message");
        return;
    }

    for (const message of messages) {
        if (message.role === "user") {
            addUserMessage(message.text, message.attachmentName || null);
        } else {
            const botMessage = addMessage("", "bot-message");
            botMessage.innerHTML = renderFormattedReply(message.text);
        }
    }
    chatBox.scrollTop = chatBox.scrollHeight;
}

function addSessionMessage(role, text, attachmentName = null) {
    const message = { role, text };
    if (attachmentName) {
        message.attachmentName = attachmentName;
    }
    activeSession.messages.push(message);
    saveActiveSession();
}

function setSidebarOpen(isOpen) {
    appLayout.classList.toggle("sidebar-open", isOpen);
    sidebarOverlay.hidden = !isOpen;
    sidebarToggleBtn.setAttribute("aria-expanded", String(isOpen));
    sidebarToggleBtn.setAttribute("aria-label", isOpen ? "Close chat history" : "Open chat history");
}

function addMessage(text, className) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", className);
    msgDiv.textContent = text;
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    return msgDiv;
}

function addUserMessage(text, filename = null) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", "user-message");

    if (filename) {
        const attachment = document.createElement("div");
        attachment.classList.add("message-attachment");
        attachment.textContent = `📄 ${filename}`;
        msgDiv.appendChild(attachment);
    }

    const messageText = document.createElement("div");
    messageText.classList.add("user-message-text");
    messageText.textContent = text;
    msgDiv.appendChild(messageText);
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function escapeHtml(text) {
    return text.replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[character]);
}

function renderFormattedReply(rawText) {
    const escapedLines = escapeHtml(String(rawText || "").replace(/"""/g, "")).split(/\r?\n/);
    const output = [];
    const paragraphLines = [];
    let listItems = [];

    function formatInline(text) {
        return text
            .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*\*/g, "")
            .replace(/`([^`]+)`/g, "<code>$1</code>");
    }

    function closeParagraph() {
        if (paragraphLines.length) {
            output.push(`<p>${formatInline(paragraphLines.join(" "))}</p>`);
            paragraphLines.length = 0;
        }
    }

    function closeList() {
        if (listItems.length) {
            output.push(`<ul>${listItems.map((item) => `<li>${formatInline(item)}</li>`).join("")}</ul>`);
            listItems = [];
        }
    }

    for (const line of escapedLines) {
        const trimmedLine = line.trim();
        const heading = trimmedLine.match(/^#{1,6}\s*(.*)$/);
        const bullet = trimmedLine.match(/^[-*]\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();
            if (heading[1]) {
                output.push(`<h3>${formatInline(heading[1])}</h3>`);
            }
        } else if (bullet) {
            closeParagraph();
            listItems.push(bullet[1]);
        } else if (!trimmedLine) {
            closeParagraph();
            closeList();
        } else {
            closeList();
            paragraphLines.push(trimmedLine);
        }
    }

    closeParagraph();
    closeList();
    return output.join("");
}

function updateControls() {
    const busy = isUploading || isClearing || isChatting;
    userInput.disabled = busy;
    sendBtn.disabled = busy;
    uploadBtn.disabled = isUploading || isClearing || isChatting;
    removePendingDocBtn.disabled = isUploading || isClearing || isChatting;
    backToChatBtn.disabled = isUploading || isClearing || isChatting;
    newChatBtn.disabled = busy;
    historyList.querySelectorAll("button").forEach((button) => {
        button.disabled = busy;
    });
}

function showPendingDocument(filename, status = "") {
    pendingDocumentName.textContent = `📄 ${filename}${status}`;
    pendingDocumentPill.hidden = false;
}

function hidePendingDocument() {
    pendingDocumentPill.hidden = true;
    pendingDocumentName.textContent = "";
}

function showActiveDocument(filename) {
    activeDocumentBadge.textContent = filename ? `📄 ${filename}` : "";
    activeDocBar.hidden = !filename;
    userInput.placeholder = filename ? "Ask about this document..." : "Message...";
}

function setAttachmentStatus(message = "") {
    attachmentStatus.textContent = message;
    attachmentStatus.hidden = !message;
}

uploadBtn.addEventListener("click", () => {
    docUpload.click();
});

docUpload.addEventListener("change", async () => {
    const file = docUpload.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    const previousFilename = activeFilename;
    const previousPendingFilename = pendingFilename;
    isUploading = true;
    updateControls();
    pendingFilename = file.name;
    setAttachmentStatus();
    showPendingDocument(file.name, " · Indexing…");

    try {
        const response = await fetch("/upload", {
            method: "POST",
            body: formData,
        });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Could not process file.");
        }

        activeFilename = data.filename;
        pendingFilename = data.filename;
        showPendingDocument(pendingFilename);
        showActiveDocument(activeFilename);
    } catch (error) {
        activeFilename = previousFilename;
        pendingFilename = previousPendingFilename;
        if (pendingFilename) {
            showPendingDocument(pendingFilename);
        } else {
            hidePendingDocument();
        }
        showActiveDocument(previousFilename);
        setAttachmentStatus(`Upload failed: ${error.message || "Could not reach the server."}`);
    } finally {
        isUploading = false;
        updateControls();
        docUpload.value = "";
    }
});

async function clearDocument() {
    if (!activeFilename || isUploading || isClearing || isChatting) return;

    isClearing = true;
    updateControls();
    setAttachmentStatus();
    try {
        const response = await fetch("/clear-doc", { method: "POST" });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.detail || "Could not clear document.");
        }

        activeFilename = null;
        pendingFilename = null;
        docUpload.value = "";
        hidePendingDocument();
        showActiveDocument(null);
    } catch (error) {
        setAttachmentStatus(`Could not remove document: ${error.message || "Could not reach the server."}`);
    } finally {
        isClearing = false;
        updateControls();
    }
}

async function clearDocumentOnServer() {
    const response = await fetch("/clear-doc", { method: "POST" });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.detail || "Could not clear document.");
    }
}

function resetDocumentUi() {
    activeFilename = null;
    pendingFilename = null;
    docUpload.value = "";
    hidePendingDocument();
    showActiveDocument(null);
    setAttachmentStatus();
}

async function startNewChat() {
    if (isUploading || isClearing || isChatting) return;

    isClearing = true;
    updateControls();
    try {
        if (activeFilename) {
            await clearDocumentOnServer();
        }

        resetDocumentUi();
        userInput.value = "";
        activeSession = createSession();
        renderConversation([]);
        renderHistory();
        setSidebarOpen(false);
    } catch (error) {
        setAttachmentStatus(`Could not start a new chat: ${error.message || "Could not reach the server."}`);
    } finally {
        isClearing = false;
        updateControls();
        userInput.focus();
    }
}

async function loadSession(sessionId) {
    const session = sessions.find((savedSession) => savedSession.id === sessionId);
    if (!session || isUploading || isClearing || isChatting) return;

    isClearing = true;
    updateControls();
    try {
        if (activeFilename) {
            await clearDocumentOnServer();
        }

        resetDocumentUi();
        userInput.value = "";
        activeSession = session;
        renderConversation(session.messages);
        renderHistory();
        setSidebarOpen(false);
    } catch (error) {
        setAttachmentStatus(`Could not load chat: ${error.message || "Could not reach the server."}`);
    } finally {
        isClearing = false;
        updateControls();
        userInput.focus();
    }
}

async function deleteSession(sessionId) {
    if (isUploading || isClearing || isChatting) return;

    const deletingActiveSession = activeSession.id === sessionId;
    isClearing = true;
    updateControls();
    try {
        if (deletingActiveSession && activeFilename) {
            await clearDocumentOnServer();
        }

        sessions = sessions.filter((session) => session.id !== sessionId);
        saveSessions();
        if (deletingActiveSession) {
            resetDocumentUi();
            userInput.value = "";
            activeSession = createSession();
            renderConversation([]);
        }
        renderHistory();
    } catch (error) {
        setAttachmentStatus(`Could not delete chat: ${error.message || "Could not reach the server."}`);
    } finally {
        isClearing = false;
        updateControls();
    }
}

removePendingDocBtn.addEventListener("click", clearDocument);
backToChatBtn.addEventListener("click", startNewChat);
newChatBtn.addEventListener("click", startNewChat);
sidebarToggleBtn.addEventListener("click", () => {
    setSidebarOpen(!appLayout.classList.contains("sidebar-open"));
});
sidebarOverlay.addEventListener("click", () => setSidebarOpen(false));

chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const message = userInput.value.trim();
    if (!message || isUploading || isClearing || isChatting) return;

    const attachedFilename = pendingFilename;
    addUserMessage(message, attachedFilename);
    addSessionMessage("user", message, attachedFilename);
    if (attachedFilename) {
        pendingFilename = null;
        hidePendingDocument();
        showActiveDocument(activeFilename);
    }
    setAttachmentStatus();
    userInput.value = "";
    isChatting = true;
    updateControls();

    const loadingMsg = addMessage("Thinking...", "bot-message");

    try {
        const response = await fetch("/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ message: message }),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Something went wrong.");
        }
        loadingMsg.innerHTML = renderFormattedReply(data.reply);
        addSessionMessage("bot", String(data.reply || ""));
    } catch (error) {
        const errorMessage = `Error: ${error.message || "Could not reach the server."}`;
        loadingMsg.textContent = errorMessage;
        addSessionMessage("bot", errorMessage);
    } finally {
        isChatting = false;
        updateControls();
        userInput.focus();
        chatBox.scrollTop = chatBox.scrollHeight;
    }
});

renderHistory();
renderConversation([]);
updateControls();
