// Simple auth callback handler
// Extracts auth code from URL and sends it to background script

console.log('🔐 Auth callback page loaded');

const urlParams = new URLSearchParams(window.location.search);
const authCode = urlParams.get('code');

function updateUI(html) {
  document.querySelector('.container').innerHTML = html;
}

if (authCode) {
  console.log('✅ Auth code received:', authCode.substring(0, 10) + '...');
  
  // Send code to background script for exchange
  chrome.runtime.sendMessage({
    type: 'AUTH_CODE_RECEIVED',
    authCode: authCode
  }, (response) => {
    if (chrome.runtime.lastError) {
      console.error('❌ Failed to send auth code:', chrome.runtime.lastError);
      updateUI(`
        <div style="color: #e53e3e;">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: 20px;">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
          <h2>Authentication Error</h2>
          <p>Failed to communicate with extension. Please try again.</p>
          <button class="btn" onclick="window.close()">Close</button>
        </div>
      `);
      return;
    }
    
    if (response && response.success) {
      console.log('✅ Authentication successful!');
      updateUI(`
        <div style="color: #38a169;">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: 20px;">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
          <h2>Success!</h2>
          <p>You are now logged in.</p>
          <p style="font-size: 12px; margin-top: 10px;">This window will close automatically...</p>
        </div>
      `);
      setTimeout(() => {
        window.close();
      }, 1500);
    } else {
      console.error('❌ Authentication failed:', response?.error);
      updateUI(`
        <div style="color: #e53e3e;">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: 20px;">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
          <h2>Authentication Failed</h2>
          <p>${response?.error || 'Unknown error occurred'}</p>
          <button class="btn" onclick="window.close()">Close</button>
        </div>
      `);
    }
  });
} else {
  console.error('❌ No auth code found in URL');
  updateUI(`
    <div style="color: #e53e3e;">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: 20px;">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="8" x2="12" y2="12"/>
        <line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <h2>Error</h2>
      <p>No authorization code found. Please try logging in again.</p>
      <button class="btn" onclick="window.close()">Close</button>
    </div>
  `);
}
