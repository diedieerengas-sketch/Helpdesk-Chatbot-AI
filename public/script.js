document.addEventListener('DOMContentLoaded', () => {
  const chatForm = document.getElementById('chat-form');
  const userInput = document.getElementById('user-input');
  const chatBox = document.getElementById('chat-box');

  // Maintain the conversation history matching the backend API spec
  const conversation = [];

  // Helper function to append a message to the chat box DOM
  function appendMessage(role, text) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    
    // Use textContent to prevent XSS vulnerabilities
    messageDiv.textContent = text;
    
    chatBox.appendChild(messageDiv);
    
    // Auto-scroll to the bottom of the chat box
    chatBox.scrollTop = chatBox.scrollHeight;
    
    return messageDiv;
  }

  chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const messageText = userInput.value.trim();
    if (!messageText) return;

    // 1. Clear input and disable form during request
    userInput.value = '';
    userInput.disabled = true;
    const submitButton = chatForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    // 2. Add user message to DOM and conversation history
    appendMessage('user', messageText);
    conversation.push({ role: 'user', text: messageText });

    // 3. Show temporary "Thinking..." bot message
    const thinkingMessageDiv = appendMessage('model', 'Thinking...');

    try {
      // 4. Send POST request to /api/chat
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ conversation })
      });

      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }

      const data = await response.json();

      if (data && typeof data.result === 'string') {
        const aiResponse = data.result;

        // 5. Replace "Thinking..." with AI's reply
        thinkingMessageDiv.textContent = aiResponse;

        // Add model message to conversation history
        conversation.push({ role: 'model', text: aiResponse });
      } else {
        // Fallback if result property is missing or invalid
        thinkingMessageDiv.textContent = 'Sorry, no response received.';
      }
    } catch (error) {
      console.error('Chat error:', error);
      // Show error message in place of "Thinking..."
      thinkingMessageDiv.textContent = 'Failed to get response from server.';
      
      // Optionally remove the last user message from conversation history 
      // if the request completely failed so retry state remains clean
      conversation.pop();
    } finally {
      // Re-enable input and button
      userInput.disabled = false;
      if (submitButton) submitButton.disabled = false;
      userInput.focus();
    }
  });
});