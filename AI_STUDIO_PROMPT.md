Build a beautiful mobile banking web app called "PayOnce" (a made-up bank app: don't copy any real bank's name, logo or colours). Front end only: React, in the browser. Do not use the Gemini API and do not write your own AI or fake data for transfers. Everything live comes from my server:

API = https://payonce-kb4c.onrender.com

SCREENS
1. Login: "Welcome back, Tola", 6-digit passcode keypad. Any 6 digits work. Show "Demo: don't use your real passcode". Never send or save it.
2. Home: balance 84,250.50 naira with hide button, Transfer button, saved people (Iya Bose Stores, GTBank, 0123456789; Chidi Okafor, First Bank, 3012345678; Amina Bello, Zenith Bank, 2098765432), transactions.
3. Transfer: account number, bank, name, amount, review, 4-digit PIN (any digits, never sent).
4. Transaction details: recipient, big amount, coloured status, horizontal step tracker with ticks and times, grey note bubble, details card, "Transfer again" and "Call PayOnce" buttons.
5. Incoming call, full screen: ringing sound, "PayOnce, your money assistant", "It never asks for your PIN", Decline and Answer.
6. Live call, full screen: timer, language picker (English en, Pidgin pcm, Yoruba yo), large live captions, suggestion chips, mic, type box, End.
7. A small "Demo" button to choose scenario: ok, late, stuck, refund, down. Default refund.

SERVER CALLS (JSON, no login)
- POST {API}/api/transfers with {name, bank, account, amount, scenario, customer, lang}. customer is a random id kept for this visit. Returns a transfer. If 409, show its error as a "Wait" sheet and open openTransfer.
- GET {API}/api/transfers/{id}?lang=en every 1.5 seconds until finished is true.
- A transfer has: id, reference, to, bank, account, amount, date, status, tone (success, processing, warning), note, steps [{label, state: done|active|delayed|failed|waiting, time}], finished, safeToPayAgain, balanceChange (add it to the balance), call {ring, opening}, message, messageId, suggestions, log, checks. There can be 3 or 4 steps.
- POST {API}/api/transfers/{id}/say with {text, lang}. Returns {reply, transfer}.
- POST {API}/api/speak with {text, lang}. Returns MP3 audio. If it fails, use the browser's speechSynthesis (en-NG), except for Yoruba.
- POST {API}/api/listen?lang=en with a 16 kHz mono WAV as the raw body, Content-Type audio/wav. Returns {text}. If it fails with 503, use the browser's SpeechRecognition.

THE CALL
- When call.ring first becomes true, show the incoming call once per transfer.
- On Answer, speak call.opening. When it ends, listen by itself, stop after 1.3 seconds of silence, send the text to /say, speak reply, listen again. No holding of buttons.
- If messageId goes up during the call because of a GET, speak message after the current sentence. If it goes up because of /say, don't speak message, only reply. With no call open, show message as a notification.
- Show every spoken sentence as text. Always show the server's words exactly. Never write your own advice about money.

Ask for microphone permission. The server may be asleep, so on load call GET {API}/api/health and show "Connecting to the bank" for up to a minute. Footer on login: "This is a demo. No real money moves."
