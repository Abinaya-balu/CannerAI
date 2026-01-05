// Background service worker for Canner
import config from '../config/config';

console.log("Canner: Background script loaded");

const BACKEND_URL = config.BACKEND_URL;

// ==================== Authentication Functions ====================

/**
 * Check if user has a valid JWT token
 */
async function isAuthenticated(): Promise<boolean> {
  const result = await chrome.storage.local.get(['app_jwt_token']);
  return !!result.app_jwt_token;
}

/**
 * Verify token with backend
 */
async function verifyToken(): Promise<boolean> {
  const result = await chrome.storage.local.get(['app_jwt_token']);
  const token = result.app_jwt_token;
  
  if (!token) {
    return false;
  }
  
  try {
    const response = await fetch(`${BACKEND_URL}/api/responses`, {
      method: 'HEAD',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    // If 401, token is invalid/expired
    if (response.status === 401) {
      await chrome.storage.local.remove(['app_jwt_token', 'user_id', 'token_timestamp']);
      return false;
    }
    
    return response.ok;
  } catch (error) {
    console.error('Token verification failed:', error);
    return false;
  }
}

/**
 * Start authentication flow by opening webapp
 */
function startAuthFlow(): void {
  const extensionId = chrome.runtime.id;
  const authUrl = `${BACKEND_URL}/api/auth/extension/login?extension_id=${extensionId}`;
  
  console.log('🔐 Starting auth flow:', authUrl);
  chrome.tabs.create({ url: authUrl });
}

/**
 * Exchange authorization code for JWT token
 */
async function exchangeAuthCode(authCode: string): Promise<void> {
  console.log('🔄 Exchanging auth code for JWT...');
  
  const response = await fetch(`${BACKEND_URL}/api/auth/extension/exchange-code`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ auth_code: authCode }),
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(errorData.error || errorData.detail || 'Failed to exchange auth code');
  }
  
  const tokenData = await response.json();
  
  if (!tokenData.jwt_token || !tokenData.user_id) {
    throw new Error('Invalid response: missing token or user_id');
  }
  
  // Store JWT token and user info
  await chrome.storage.local.set({
    app_jwt_token: tokenData.jwt_token,
    user_id: tokenData.user_id,
    token_timestamp: Date.now(),
  });
  
  console.log('✅ Successfully authenticated! User ID:', tokenData.user_id);
}

// ==================== Extension Lifecycle ====================

// Handle extension installation
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    console.log("Canner installed!");

    // Set default settings
    chrome.storage.local.set({
      responses: [],
      settings: {
        autoShowButton: true,
        apiUrl: config.BACKEND_URL,
      },
    });

    // Open welcome page
    chrome.tabs.create({
      url: chrome.runtime.getURL("welcome.html"),
    });
  }
});

// Handle messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Background received message:", message);

  // Handle auth code from callback page
  if (message.type === 'AUTH_CODE_RECEIVED') {
    exchangeAuthCode(message.authCode)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch(error => {
        console.error('❌ Auth code exchange failed:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep channel open for async response
  }

  if (message.action === "openPopup") {
    if (message.editId) {
      // Store the edit ID to be picked up by popup
      chrome.storage.session.set({ editId: message.editId }, () => {
        chrome.action.openPopup();
        sendResponse({ success: true });
      });
    } else {
      // Clear any existing edit ID
      chrome.storage.session.remove(["editId"], () => {
        chrome.action.openPopup();
        sendResponse({ success: true });
      });
    }
  }

  return true; // Keep message channel open for async response
});

// Handle keyboard commands (if configured in manifest)
chrome.commands?.onCommand.addListener((command) => {
  console.log("🔥 Command received:", command);

  if (command === "open-quick-response") {
    // Send message to active tab to show quick response menu
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: "showQuickResponse",
        });
      }
    });
  }
  if (command === "start-selection") {
    console.log("🎯 Sending selection message");

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs[0]?.id;
      if (!tabId) {
        console.error("❌ No active tab found");
        return;
      }

      console.log("📤 Sending to tab:", tabId);
      chrome.tabs.sendMessage(
        tabId,
        {
          action: "startSelectionMode",
        },
        (response) => {
          if (chrome.runtime.lastError) {
            console.error(
              "❌ Message send error:",
              chrome.runtime.lastError.message
            );
            console.log("💡 Make sure the page has finished loading");
          } else {
            console.log("✅ Message sent successfully", response);
          }
        }
      );
    });
  }
});

// Sync with backend periodically
setInterval(async () => {
  try {
    const result = await fetch(`${config.BACKEND_URL}/api/health`);
    if (result.ok) {
      // Backend is available, sync data
      const responses = await fetch(`${config.BACKEND_URL}/api/responses`);
      if (responses.ok) {
        const data = await responses.json();
        chrome.storage.local.set({ responses: data });
        console.log("Synced with backend:", data.length, "responses");
      }
    }
  } catch (error) {
    // Backend not available, continue using local storage
  }
}, 5 * 60 * 1000); // Every 5 minutes
