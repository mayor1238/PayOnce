# PayOnce

**An AI agent that checks what it already did before it acts again.**

It orders a print or sends money, and the connection drops. Then the person changes their mind. PayOnce works out what its first action did before it does anything else, so nobody pays or prints twice. It calls you, explains in English, Pidgin or Yorùbá, and listens.

- **Try it:** https://payonce-kb4c.onrender.com
- **See the proof:** https://payonce-kb4c.onrender.com/proof.html runs the brief's test and 3,000 random orders in your browser, and answers each question in the brief.

Built by Mayowa Titilola, Oriaku David and Odiwe Emeka for HackOrbit 2027, Problem 01: *Did the press start?*

## The print shop

Open "3D print". Choose a part or upload an STL file, check its size and pay once. The order goes out and the printer goes quiet. PayOnce calls. Say "Change it to red if white hasn't started", then watch the workshop.

| The printer says | You ask for red | You cancel |
| --- | --- | --- |
| Started | White is kept. Nothing else ordered | Too late. Nothing else ordered |
| Waiting | White is cancelled, confirmed, then red is ordered | Cancelled, money back |
| Not started | Red is ordered straight away | Money back |
| Nothing | No second order. It says what is not known | No second order |

## The bank transfer

The demo is a made-up bank app called PayOnce, with the voice agent built in.

1. Beside the phone (or under "Demo" on a phone), choose what really happens to the money. PayOnce isn't told.
2. Sign in with any 6 numbers, tap "Transfer money", choose who and how much, slide to send, and enter any 4-number PIN.
3. Watch the coin travel: you, NIBSS, the other bank. Tap a stop to ask it where the money is.
4. If the money is delayed, PayOnce rings you in the app. Answer, and it tells you where the money is and what is safe. Then just talk, or tap or type.
5. Change your mind: "Send it to their OPay instead". It sends only after the first money is back, so you pay once.
6. Try to pay the same person while the first transfer is open. PayOnce stops you.

"What PayOnce checked and decided" shows every decision and its time.

## The voice agent

- **Brain:** Google Gemini (`GEMINI_API_KEY`), with Mistral or any OpenAI-style model as a second brain if the first is busy. It understands English, Pidgin and Yorùbá, and words the reply.
- **Voice:** YarnGPT (`YARNGPT_API_KEY`), made for Nigerian languages. **Ears:** Gemini, or YarnGPT.
- **Money rules:** plain code. The AI is given the facts and the decision. Its reply is checked before it is spoken, and replaced if it suggests paying twice, claims money arrived when it hasn't, or states a wrong amount.
- **Teaching it:** add lines to `examples.js`: what someone says, and what they mean.
- **Are the keys working?** Open `/api/check` on the server.

## Using another front end

Any website can use the live API. `AI_STUDIO_PROMPT.md` has everything a front end needs.

| Call | What it does |
| --- | --- |
| `POST /api/transfers` | Start a transfer. `409` if one to the same account is still open |
| `GET /api/transfers/:id?lang=en` | Steps, status, and whether PayOnce should ring |
| `POST /api/transfers/:id/say` | What the person said in, PayOnce's reply out |
| `POST /api/listen` | A WAV recording in, text out |
| `POST /api/speak` | Text in, MP3 speech out |

## Connected to a real payment platform

With a Paystack test key, PayOnce checks real Paystack payments made with pretend money. Beside the phone, choose "Real Paystack test payment", tap "Transfer money", pay on Paystack's page with a [Paystack test card](https://paystack.com/docs/payments/test-payments/), and PayOnce asks Paystack what happened. Refund it and watch the answer change. Live keys are refused.

A bank app or shop would make one call:

```
POST /api/v1/check
{ "reference": "payonce_...", "role": "buyer", "language": "pcm" }

{ "verdict": "received", "payAgain": false, "say": "The money don enter seller account. No send am again.", "trace": [...] }
```

Paystack shows one payment platform's view. Seeing both banks and NIBSS needs a licensed bank partner, so that part is simulated.

## The problem

The brief asks: you acted once, got no reply, and cannot afford to do it twice. What now? In the brief it is a print order. In Nigeria it happens at shop counters: a debit alert arrives, the seller gets nothing, and a queue builds up. Pay again and you may pay twice. Walk away and you may have paid for nothing.

## How it works

1. **Listen.** Speech becomes text (Spitch), or the person types.
2. **Understand.** An AI model works out who is asking, the amount and the language, and chooses what to check.
3. **Check.** It has three tools: the buyer's bank, NIBSS (Nigeria's interbank switch) and the seller's bank.
4. **Decide.** Fixed code decides, never the AI. Evidence is judged by when things happened, not when the news arrived. A debit alert is not proof of payment. An empty or old list is not proof of failure.
5. **Answer.** The decision is spoken first, in the person's language.

| Answer | Needs |
| --- | --- |
| It landed | A final credit |
| Wait, don't pay again | Still processing |
| It failed, wait for your refund | A final rejection, refund not back |
| Safe to pay again | It cannot land **and** the refund is back |
| Not known, don't pay again | Nobody answers, or final answers disagree |

If the AI skips a check, the rules make it. If the AI says "send it again" when the rules have not, its words are dropped.

## When the buyer changes their mind

This is the hard part of the brief: a new instruction arrives while nobody knows what the first action did. Tell PayOnce something like:

> "Send it to their OPay instead, if it hasn't gone. If it has landed, leave it. I only have 15k."

| In the brief | In PayOnce | What it does |
| --- | --- | --- |
| Red started | The first payment landed | Leaves it. Sends nothing to OPay. |
| Red queued | Still moving | Waits, and promises nothing. |
| R17 rejected | Failed, and the refund is back | Sends to OPay at once. The buyer already asked. |
| Shop silent, queue closes | No answer, shop closes | Never sends again. Warns that she may not have been paid. |
| "Stop even if we miss the deadline" | "Stop everything" | Sends nothing new, even if the refund comes back. |

AI turns the sentence into limits: switch, leave, stop or unclear, and whether to ask first. The same gate that guards the print order then checks every payment, so a misread sentence cannot cause a second one (`public/engine/errand.js`). Sending to OPay is simulated.

## The print shop case

`/brief/` runs the three cases from the brief, plus total silence, on the same evidence rules (`public/engine/ledger.js`). `npm run bench` runs 297 simulated scenarios:

| Agent | Acted twice | Ended with nothing | Interrupted early |
| --- | --- | --- | --- |
| **PayOnce** | **0** | 24 | 72 |
| Trusts the last message | 65 | 28 | 24 |
| Trusts "no record" | 196 | 0 | 0 |
| Never risks it | 0 | 35 | 0 |

It avoids double orders by accepting some missed ones and by raising the alarm when replies are slow. The compared agents are short scripts that each make one common mistake, not AI models. The fallback message rules were written with these same wordings, so this does not measure language understanding.

## Run it

Needs Node 20 or newer. Nothing to install.

```
npm start      # http://localhost:3000
npm test
npm run bench
```

Copy the names in `.env.example` into your host's settings to turn on AI and voice. Without keys it still works with taps and built-in rules, and the phone's own voice reads English and Pidgin. `render.yaml` deploys it on Render.

## Limits

- Banks and NIBSS are simulated. Only the Paystack path talks to a real service, in test mode.
- The demo API has no customer login or API keys of its own, and only accepts payments made in the demo.
- The Pidgin and Yoruba answers need checking by fluent speakers.

## Credits

Built with AI coding assistance. Speech: Spitch. Typeface: Archivo (SIL Open Font License).
