// State Management & Local Storage helpers (Safe fallback)
const STORAGE_KEY = 'mantri_mandal_chats_v1';

let state = {
    chats: [],
    currentChatId: null,
    isSidebarOpen: false
};

// DOM Elements
const sidebar = document.getElementById('sidebar');
const appContainer = document.querySelector('.app-container');
const toggleSidebarBtn = document.getElementById('toggle-sidebar');
const closeSidebarBtn = document.getElementById('close-sidebar');
const newChatBtn = document.getElementById('new-chat-btn');
const chatListContainer = document.getElementById('chat-list');
const chatMessagesContainer = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');
const currentChatTitleEl = document.getElementById('current-chat-title');
const clearCurrentChatBtn = document.getElementById('clear-current-chat');
const charCountEl = document.getElementById('char-count');
const toastContainer = document.getElementById('toast-container');

// Modal Elements
const deleteModal = document.getElementById('delete-modal');
const modalCancel = document.getElementById('modal-cancel');
const modalConfirm = document.getElementById('modal-confirm');
let chatToDeleteId = null;

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    loadState();
    setupEventListeners();
    
    if (state.chats.length === 0) {
        createNewChat(false); // Create initial chat silently
    } else {
        // Load most recent or first chat
        if (!state.currentChatId || !state.chats.find(c => c.id === state.currentChatId)) {
            state.currentChatId = state.chats[0].id;
        }
        render();
    }
});

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            state.chats = parsed.chats || [];
            state.currentChatId = parsed.currentChatId || null;
        }
    } catch (e) {
        showToast("Storage load error. Dono chinta karein, naya session shuru hai.", "error");
        state.chats = [];
    }
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            chats: state.chats,
            currentChatId: state.currentChatId
        }));
    } catch (e) {
        showToast("Storage save fail ho gaya!", "error");
    }
}

// Event Listeners Setup
function setupEventListeners() {
    toggleSidebarBtn.addEventListener('click', () => {
        appContainer.classList.add('sidebar-open');
    });

    closeSidebarBtn.addEventListener('click', () => {
        appContainer.classList.remove('sidebar-open');
    });

    // Close sidebar on mobile when clicking outside
    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 768 && 
            appContainer.classList.contains('sidebar-open') &&
            !sidebar.contains(e.target) && 
            !toggleSidebarBtn.contains(e.target)) {
            appContainer.classList.remove('sidebar-open');
        }
    });

    newChatBtn.addEventListener('click', () => {
        createNewChat(true);
        if (window.innerWidth <= 768) {
            appContainer.classList.remove('sidebar-open');
        }
    });

    chatInput.addEventListener('input', () => {
        // Auto resize textarea
        chatInput.style.height = 'auto';
        chatInput.style.height = Math.min(chatInput.scrollHeight, 150) + 'px';
        
        const len = chatInput.value.length;
        charCountEl.textContent = `${len}/2000`;
        sendBtn.disabled = len === 0;
    });

    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            chatForm.dispatchEvent(new Event('submit'));
        }
    });

    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = chatInput.value.trim();
        if (!text) return;

        handleSendMessage(text);
    });

    clearCurrentChatBtn.addEventListener('click', () => {
        if (!state.currentChatId) return;
        openDeleteModal(state.currentChatId, true); // true indicates clearing messages, not removing chat entirely
    });

    // Modal Events
    modalCancel.addEventListener('click', closeDeleteModalInternal);
    deleteModal.addEventListener('click', (e) => {
        if (e.target === deleteModal) closeDeleteModalInternal();
    });
}

// Chat Operations
function createNewChat(switchDirectly = true) {
    const newChat = {
        id: 'chat_' + Date.now(),
        title: 'Nayi Baat-Cheet',
        messages: [],
        createdAt: Date.now()
    };

    state.chats.unshift(newChat);
    
    if (switchDirectly) {
        state.currentChatId = newChat.id;
    }
    
    saveState();
    render();
}

function switchChat(chatId) {
    state.currentChatId = chatId;
    saveState();
    render();
    if (window.innerWidth <= 768) {
        appContainer.classList.remove('sidebar-open');
    }
}

function openDeleteModal(chatId, isClearOnly = false) {
    chatToDeleteId = { id: chatId, isClearOnly };
    deleteModal.classList.add('show');
    
    // Update modal text based on action
    const modalTitle = deleteModal.querySelector('h3');
    const modalDesc = deleteModal.querySelector('p');
    if (isClearOnly) {
        modalTitle.textContent = "Chat Saaf Karein?";
        modalDesc.textContent = "Kya aap is chat ke saare sandesh mitana chahte hain?";
    } else {
        modalTitle.textContent = "Chat Mitayein?";
        modalDesc.textContent = "Kya aap waqai is chat ko mitana chahte hain?";
    }

    // Remove old listener and add new one
    const newConfirmBtn = modalConfirm.cloneNode(true);
    modalConfirm.parentNode.replaceChild(newConfirmBtn, modalConfirm);
    
    newConfirmBtn.addEventListener('click', () => {
        executeDelete(chatToDeleteId.id, chatToDeleteId.isClearOnly);
        closeDeleteModalInternal();
    });
}

function closeDeleteModalInternal() {
    deleteModal.classList.remove('show');
    chatToDeleteId = null;
}

function executeDelete(chatId, isClearOnly) {
    const chatIndex = state.chats.findIndex(c => c.id === chatId);
    if (chatIndex === -1) return;

    const deletedChatBackup = JSON.parse(JSON.stringify(state.chats[chatIndex]));

    if (isClearOnly) {
        state.chats[chatIndex].messages = [];
        state.chats[chatIndex].title = 'Nayi Baat-Cheet';
        saveState();
        render();
        showToast("Chat saaf kar di gayi hai.", "success", () => {
            state.chats[chatIndex] = deletedChatBackup;
            saveState();
            render();
        });
    } else {
        state.chats.splice(chatIndex, 1);
        
        // If current chat was deleted, switch to another or create new
        if (state.currentChatId === chatId) {
            if (state.chats.length > 0) {
                state.currentChatId = state.chats[0].id;
            } else {
                createNewChat(true);
                return;
            }
        }
        
        saveState();
        render();
        showToast("Chat mita di gayi hai.", "error", () => {
            state.chats.splice(chatIndex, 0, deletedChatBackup);
            state.currentChatId = deletedChatBackup.id;
            saveState();
            render();
        });
    }
}

// Messaging Logic
function handleSendMessage(text) {
    let currentChat = state.chats.find(c => c.id === state.currentChatId);
    
    if (!currentChat) {
        createNewChat(true);
        currentChat = state.chats[0];
    }

    // If first message, update chat title intelligently
    if (currentChat.messages.length === 0) {
        currentChat.title = text.length > 25 ? text.substring(0, 25) + '...' : text;
    }

    const userMessage = {
        sender: 'user',
        text: text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    currentChat.messages.push(userMessage);
    chatInput.value = '';
    chatInput.style.height = 'auto';
    charCountEl.textContent = '0/2000';
    sendBtn.disabled = true;

    saveState();
    render();
    scrollToBottom();

    // Simulate AI Response with Typing Indicator
    showTypingIndicator();

    setTimeout(() => {
        removeTypingIndicator();
        generateAIResponse(currentChat, text);
    }, 1000 + Math.random() * 1000);
}

function generateAIResponse(chat, userQuery) {
    let replyText = "Aapke is sawaal par Mantri Mandal vichar kar raha hai. Kripya thoda dhairya rakhein.";
    
    const query = userQuery.toLowerCase();
    if (query.includes('namaste') || query.includes('hello') || query.includes('hi')) {
        replyText = "Namaste! Mantri Mandal AI mein aapka swagat hai. Aaj hum desh ya kisi vishay par kaise charcha karein?";
    } else if (query.includes('kaise ho') || query.includes('how are you')) {
        replyText = "Main ek AI sahayak hoon aur poori tarah sakriya hoon. Aap bataiye, aapki kya sahayata ki ja sakti hai?";
    } else if (query.includes('mantri') || query.includes('cabinet')) {
        replyText = "Mantri Mandal sarkar ka pramukh sanchalan ang hota hai jo neetiyan taiyar karta hai aur unhe laagu karta hai.";
    }

    const aiMessage = {
        sender: 'assistant',
        text: replyText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    chat.messages.push(aiMessage);
    saveState();
    render();
    scrollToBottom();
}

function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message assistant typing-container-msg';
    typingDiv.id = 'typing-indicator-elem';
    typingDiv.innerHTML = `
        <div class="message-avatar"><i class="fa-solid fa-landmark"></i></div>
        <div class="message-content">
            <div class="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;
    chatMessagesContainer.appendChild(typingDiv);
    scrollToBottom();
}

function removeTypingIndicator() {
    const elem = document.getElementById('typing-indicator-elem');
    if (elem) elem.remove();
}

// Rendering UI
function render() {
    renderChatList();
    renderCurrentChat();
}

function renderChatList() {
    chatListContainer.innerHTML = '';
    
    if (state.chats.length === 0) {
        chatListContainer.innerHTML = '<div style="padding: 12px; color: #64748b; font-size: 0.85rem; text-align: center;">Koi chat uplabdh nahi hai</div>';
        return;
    }

    state.chats.forEach(chat => {
        const btn = document.createElement('button');
        btn.className = `chat-list-item ${chat.id === state.currentChatId ? 'active' : ''}`;
        btn.innerHTML = `
            <span class="chat-item-title" title="${escapeHtml(chat.title)}">${escapeHtml(chat.title)}</span>
            <button class="chat-item-delete" title="Chat Mitayein" aria-label="Chat Mitayein">
                <i class="fa-solid fa-trash-can"></i>
            </button>
        `;

        btn.addEventListener('click', (e) => {
            // If delete button inside list item was clicked
            const deleteIconBtn = e.target.closest('.chat-item-delete');
            if (deleteIconBtn) {
                e.stopPropagation();
                openDeleteModal(chat.id, false);
                return;
            }
            switchChat(chat.id);
        });

        chatListContainer.appendChild(btn);
    });
}

function renderCurrentChat() {
    const currentChat = state.chats.find(c => c.id === state.currentChatId);
    
    if (!currentChat) {
        currentChatTitleEl.textContent = 'Mantri Mandal Sahayak';
        chatMessagesContainer.innerHTML = `
            <div class="welcome-banner">
                <div class="welcome-icon"><i class="fa-solid fa-landmark"></i></div>
                <h3>Mantri Mandal AI Mein Aapka Swagat Hai</h3>
                <p>Nayi chat shuru karne ke liye upar diye gaye button par click karein.</p>
            </div>
        `;
        return;
    }

    currentChatTitleEl.textContent = currentChat.title;

    if (currentChat.messages.length === 0) {
        chatMessagesContainer.innerHTML = `
            <div class="welcome-banner">
                <div class="welcome-icon"><i class="fa-solid fa-landmark"></i></div>
                <h3>Mantri Mandal AI Mein Aapka Swagat Hai</h3>
                <p>Apne sawaal poochhein ya naye vishay par charcha shuru karein.</p>
            </div>
        `;
        return;
    }

    chatMessagesContainer.innerHTML = '';
    currentChat.messages.forEach(msg => {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${msg.sender}`;
        
        const avatarIcon = msg.sender === 'user' ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-landmark"></i>';
        
        msgDiv.innerHTML = `
            <div class="message-avatar">${avatarIcon}</div>
            <div class="message-body">
                <div class="message-content">${escapeHtml(msg.text)}</div>
                <div class="message-time">${msg.time}</div>
            </div>
        `;
        chatMessagesContainer.appendChild(msgDiv);
    });

    scrollToBottom();
}

function scrollToBottom() {
    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
}

// Toast System with Undo Feature
function showToast(message, type = 'success', undoCallback = null) {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let content = `<span>${escapeHtml(message)}</span>`;
    if (undoCallback) {
        content += `<button class="toast-action">Undo</button>`;
    }
    
    toast.innerHTML = content;
    
    if (undoCallback) {
        const undoBtn = toast.querySelector('.toast-action');
        undoBtn.addEventListener('click', () => {
            undoCallback();
            toast.remove();
        });
    }

    toastContainer.appendChild(toast);

    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.animation = 'slideUp 0.3s ease reverse forwards';
            setTimeout(() => toast.remove(), 300);
        }
    }, 4000);
}

// Utility to prevent XSS
function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}