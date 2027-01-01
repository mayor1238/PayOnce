# PayOnce

**An AI agent that checks what it already did before it acts again.**

### [▶ Open the live app](https://payonce-kb4c.onrender.com) · [Start a demo order in one tap](https://payonce-kb4c.onrender.com/#demo) · [Run the proof](https://payonce-kb4c.onrender.com/proof.html)

*The server sleeps when nobody uses it. The first visit can take up to a minute.*

![Ordering a 3D print, PayOnce calling, the customer asking for red, and the red part printing](docs/screens.png)

## The problem

An agent places an order, and the connection drops. Did it go through? Try again and you may pay twice. Wait and you may get nothing. Then the customer changes their mind.

PayOnce finds out what its first action did before it does anything else. It calls the customer, says what is known and what is not, and listens. It works in English, Nigerian Pidgin and Yorùbá.

Built for HackOrbit 2027, Problem 01: *Did the press start?*

## Watch it

[![Watch the two-minute demo](docs/video.png)](docs/payonce-demo.mp4)

## Results

One print is ordered and no reply comes. While it is still unresolved, the customer changes the instruction.

| The printer says | "Change to red if white hasn't started" | "Stop" |
| --- | --- | --- |
| **Started** | Keeps white. Orders nothing else | Too late. Orders nothing else |
| **Waiting** | Cancels white, waits for proof, then orders red | Cancels it. Money back |
| **Not started** | Orders red. No need to ask again | Money back |
| **Nothing at all** | No second order. Says so, and asks them to call the shop | No second order |

Then 3,000 simulated orders with random replies, delays, old news arriving late and changes of mind: **none printed twice**. You can run both tests in your browser on the [proof page](https://payonce-kb4c.onrender.com/proof.html).

The poster case from the brief, in 297 versions:

| Agent | Acted twice | Ended with nothing | Interrupted early |
| --- | --- | --- | --- |
| **PayOnce** | **0** | 24 | 72 |
| Trusts the last message | 65 | 28 | 24 |
| Trusts "no record" | 196 | 0 | 0 |
| Never risks it | 0 | 35 | 0 |

The other agents are short scripts that each make one common mistake, not AI models. PayOnce accepts some missed orders, and warns people more often, so that it never orders twice.

## How it decides

```mermaid
flowchart LR
  P["Customer speaks"] --> AI["AI understands<br/>what they want"]
  W["Printer or bank<br/>replies"] --> E["Evidence, placed by<br/>when it happened"]
  AI --> G{"Gate<br/>plain code"}
  E --> G
  G -- "First order proven dead,<br/>and permission given" --> O["Place one new order"]
  G -- "Anything else" --> H["Hold, and say<br/>what is not known"]
  O --> S["Every AI sentence is checked<br/>before it is spoken"]
  H --> S
```

1. **AI understands the person.** It turns speech into limits: switch, keep, stop, or ask me first.
2. **Evidence is placed by when it happened, not when it arrived.** An old "queued" message cannot undo a newer "started". An empty list is not proof.
3. **A gate in plain code guards every new order.** It needs proof that the first order is dead, and permission that covers the new one. The AI cannot open it.
4. **Every AI sentence is checked before it is spoken.** If it claims something the evidence does not support, a safe sentence replaces it.

## Try it

**3D print shop**

1. Open the app and sign in with any 6 numbers.
2. Tap **3D print**. Pick a part or upload your own STL file, check its size and pay.
3. The printer goes quiet and PayOnce calls. Say: *"Change it to red if you still can. If white has started, keep it."*
4. Watch the part print layer by layer, then get packed and shipped.

**Bank transfer**

1. Tap **Transfer money** and send to anyone.
2. The money gets stuck and PayOnce calls. Ask *"Should I send it again?"*, or say *"Reverse it"*.
3. Try to pay the same person again. PayOnce stops you.

Tap **Demo** to choose what really happened at the printer or the bank. PayOnce is not told.

## Built with

| Part | What does it |
| --- | --- |
| Understanding and replies | Google Gemini, with room for a second AI as backup |
| Voice | YarnGPT, made for Nigerian languages |
| Listening | Gemini, or the browser |
| Payments | Paystack, in test mode only |
| Server and app | Node.js and plain JavaScript, with no packages to install |
| 3D view and STL reader | Written for this project, in WebGL |

## Run it

You need Node 20 or newer.

```bash
git clone https://github.com/mayor1238/PayOnce.git
cd PayOnce
npm start        # http://localhost:3000
npm test         # 67 tests
npm run bench    # the 297 poster scenarios
```

It works without keys, using built-in rules and your device's own voice. To turn on the AI and the Nigerian voice, set these on your host. Never put them in the code.

| Setting | For |
| --- | --- |
| `GEMINI_API_KEY` | Understanding and listening |
| `YARNGPT_API_KEY` | The Nigerian voice |
| `PAYSTACK_SECRET_KEY` | Paystack **test** payments. Live keys are refused |

`.env.example` lists the rest, and `render.yaml` deploys it on Render. Open `/api/check` on your server to see whether each key works.

## Where things are

| File | What is in it |
| --- | --- |
| `public/engine/ledger.js` | The evidence rules and the gate |
| `public/engine/agents.js` | The agent's decisions, and the scripts it is compared with |
| `public/engine/printjob.js` | The live 3D print order |
| `public/engine/payments.js`, `errand.js` | The bank transfer |
| `brain.js` | The AI conversation, and the check on every sentence |
| `server.js`, `live.js` | The server, and an API that other apps can use |
| `test/` | The tests |

## Limits

- The printer, the banks and the money are simulated. Only the Paystack path reaches a real payment service, in test mode.
- If nobody ever answers, the customer may end up with no print. PayOnce says so instead of guessing.
- The Pidgin and Yorùbá lines still need checking by fluent speakers.

## Credits

Built by [Mayowa Titilola, Emeka Odiwe Oriaku David](https://github.com/mayor1238), with AI coding assistance. Typeface: Archivo, SIL Open Font License.
