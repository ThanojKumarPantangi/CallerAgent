# CallerAgent (CallScreen AI)

**CallerAgent** is a personal, answer-only AI call-answering and screening application. When you miss or decline a phone call, conditional call forwarding routes the caller to your virtual number. Your AI agent greets the caller in their language, holds a natural conversation within your configured time and turn limits, checks your Google Calendar availability, filters spam, optionally saves the recording to private Backblaze B2 storage, and sends an instant summary to your Telegram or email.

> **Answer-only by design:** CallerAgent never places unsolicited callbacks to your personal phone. It only answers forwarded calls when you are busy or unavailable.

---

## Why This Architecture?

Instead of paying Twilio per-turn speech recognition (`<Gather input="speech">`) fees on every conversational turn, **CallerAgent** uses **Twilio WebSocket Media Streams (`/ws/media-stream`)**:

- **Twilio (or Plivo / Exotel / Vobiz)** acts strictly as the **Phone Line** (free DTMF `1–6` keypad menu, then raw audio streaming).
- **Your Voice Provider** (Sarvam AI, Google Cloud Speech, or Deepgram + ElevenLabs) acts as both **Ears (STT)** and **Mouth (TTS)**.
- **Your LLM** (Google Gemini, OpenAI, or Anthropic Claude) acts as the **Brain** (conversation, calendar awareness, summary, and spam detection).

---

## System Architecture

```mermaid
flowchart LR
    Caller["Caller"] -->|"Busy / No Answer (*61* / *67*)"| Carrier["Mobile Carrier"]
    Carrier --> Tel["Telephony Provider\n(Twilio / Plivo / Exotel / Vobiz)"]

    subgraph Server["Backend (Node.js + Express + WebSocket :8000)"]
        Hook["Webhook Router\n(/webhooks/*)"]
        Stream["Media Stream WS\n(/ws/media-stream, /ws/exotel-stream)"]
        VAD["RMS Silence VAD &\nDurationGuard"]
        AI["LLM & Prompt Engine\n(Gemini / OpenAI / Claude)"]
        Voice["Voice Engine\n(Sarvam / Google / Deepgram + ElevenLabs)"]
        Vault["AES-256-GCM\nKey Vault"]
    end

    Tel -->|"POST /webhooks/voice/incoming"| Hook
    Tel <-->|"wss:// 8kHz mu-law Audio"| Stream
    Stream --> VAD
    VAD --> Voice
    VAD --> AI

    AI -->|"Busy Check"| Cal["Google Calendar (.ics)"]
    Stream -->|"Calls, Contacts, Encrypted Settings"| Mongo[("MongoDB")]
    Stream -->|"WAV Recording"| B2["Backblaze B2 (Private S3)"]
    Stream -->|"Instant Summary & Urgency"| Notify["Telegram Bot / Resend Email"]

    Owner["Owner Dashboard"] -->|"Clerk Auth + REST (/api/v1/*)"| Web["React + Vite + Tailwind\n(:5173 / :3000)"]
    Web --> Server
```

---

## Live Call Workflow

```mermaid
sequenceDiagram
    participant C as Caller
    participant T as Twilio (Phone Line)
    participant H as /webhooks/voice/*
    participant W as /ws/media-stream
    participant V as Voice Provider (STT/TTS)
    participant L as LLM (Brain)
    participant D as MongoDB / B2 / Telegram

    C->>T: Calls owner (forwarded on busy/no-answer)
    T->>H: POST /webhooks/voice/incoming
    H->>D: Resolve owner by To number & check Contact blocklist
    alt Caller is in Blocklist
        H-->>T: <Reject reason="rejected" />
    else Caller is allowed
        H-->>T: <Gather numDigits="1"> (6-language menu)
        C->>T: Presses 1-6 (defaults to 1 after 8s)
        T->>H: POST /webhooks/voice/language
        H->>D: Save chosen language, status="active"
        H-->>T: <Connect><Stream url="wss://<publicUrl>/ws/media-stream" />
        T->>W: WS "start" (callSid, lang)
        W->>D: Load Settings, Contact notes & Calendar busy status
        W->>V: Synthesize greeting (TTS)
        V-->>W: 8kHz mu-law audio
        W-->>T: Stream greeting to caller

        loop Conversation Turns (guarded by maxTurns & maxCallDurationSec)
            C->>T: Speaks
            T->>W: WS "media" (base64 mu-law audio)
            Note over W: RMS silence detection (750ms hangover) captures utterance
            W->>V: transcribeAudio (STT)
            V-->>W: Caller text
            W->>L: generateChatReply (system prompt + last 10 turns)
            L-->>W: Assistant reply
            W->>V: synthesizeSpeechMulaw (TTS)
            V-->>W: 8kHz mu-law audio
            W-->>T: Stream reply to caller
        end

        T->>W: WS "stop" / close
        W->>L: summarizeCallTranscript -> summary, urgency, isSpam
        W->>D: Save Call, upload WAV to B2, auto-block spam, send Telegram/Email
    end
```

---

## Folder Structure

```text
CallerAgent/
├── Backend/
│   ├── src/
│   │   ├── calendar/
│   │   │   └── google/
│   │   │       └── googleCalendar.ts    # Private iCal (.ics) busy-status checker
│   │   ├── config/
│   │   │   ├── env.ts                   # Zod-validated environment variables
│   │   │   ├── languages.ts             # 6 Indian languages (en-IN, hi-IN, te-IN, ta-IN, kn-IN, ml-IN)
│   │   │   └── runtimeConfig.ts         # Per-user decrypted runtime config loader
│   │   ├── db/
│   │   │   ├── connection.ts            # MongoDB / Mongoose connection
│   │   │   └── models/
│   │   │       ├── Call.ts              # Call logs, transcripts, urgency, spam & recordingKey
│   │   │       ├── Contact.ts           # VIP, Known & Blocklist contacts
│   │   │       └── Settings.ts          # Encrypted provider keys & agent limits
│   │   ├── jobs/
│   │   │   └── staleCallsJob.ts         # 5-min background sweep for crashed/stale calls & alerts
│   │   ├── llms/
│   │   │   ├── anthropic/
│   │   │   │   └── anthropicLlm.ts      # Anthropic Claude client
│   │   │   ├── gemini/
│   │   │   │   └── geminiLlm.ts         # Google Gemini client
│   │   │   ├── openai/
│   │   │   │   └── openaiLlm.ts         # OpenAI client
│   │   │   ├── index.ts                 # LLM router & call transcript summarizer
│   │   │   ├── prompts.ts               # System prompt builder (language, calendar, instructions)
│   │   │   └── types.ts                 # Shared ChatMessage types
│   │   ├── middleware/
│   │   │   ├── auth.ts                  # Clerk JWT verification
│   │   │   ├── exotelToken.ts           # Exotel optional secret token validator
│   │   │   ├── plivoSignature.ts        # X-Plivo-Signature-V3 / V2 HMAC validator
│   │   │   ├── twilioSignature.ts       # X-Twilio-Signature webhook validator
│   │   │   └── vobizSignature.ts        # Vobiz HMAC webhook validator
│   │   ├── notifications/
│   │   │   ├── email/
│   │   │   │   └── resendNotifier.ts    # Resend email alerts
│   │   │   ├── telegram/
│   │   │   │   └── telegramNotifier.ts  # Telegram Bot alerts
│   │   │   └── index.ts                 # Alert channel dispatcher (all / telegram / email / off)
│   │   ├── routes/
│   │   │   ├── calls.ts                 # /api/v1/calls (list, detail, resolve, block, test-call, recording)
│   │   │   ├── contacts.ts              # /api/v1/contacts (CRUD)
│   │   │   ├── health.ts                # /api/v1/health
│   │   │   └── settings.ts              # /api/v1/settings (read masked, update encrypted)
│   │   ├── storage/
│   │   │   ├── aws/
│   │   │   │   └── awsS3Config.ts       # AWS S3 bucket config
│   │   │   ├── b2/
│   │   │   │   └── b2Config.ts          # Backblaze B2 bucket config
│   │   │   ├── custom/
│   │   │   │   └── customS3Config.ts    # Custom S3 (MinIO / Supabase / Spaces) config
│   │   │   ├── r2/
│   │   │   │   └── r2Config.ts          # Cloudflare R2 bucket config
│   │   │   ├── index.ts                 # Cloud WAV upload, presigned playback URL & delete
│   │   │   └── s3Client.ts              # Shared @aws-sdk/client-s3 client factory
│   │   ├── streams/
│   │   │   ├── exotel/
│   │   │   │   └── exotelStream.ts      # Exotel /ws/exotel-stream WS server
│   │   │   ├── plivo/
│   │   │   │   └── plivoStream.ts       # Plivo /ws/plivo-stream WS server
│   │   │   ├── shared/
│   │   │   │   ├── audioConverter.ts    # mu-law <-> PCM <-> WAV converters
│   │   │   │   └── durationGuard.ts     # Wrap-up warning & hard call cutoff timers
│   │   │   ├── twilio/
│   │   │   │   └── twilioStream.ts      # Twilio /ws/media-stream WS server
│   │   │   └── vobiz/
│   │   │       └── vobizStream.ts       # Vobiz /ws/vobiz-stream WS server
│   │   ├── utils/
│   │   │   └── crypto.ts                # AES-256-GCM encrypt/decrypt helpers
│   │   ├── voice/
│   │   │   ├── deepgramElevenlabs/
│   │   │   │   └── deepgramElevenlabsVoice.ts
│   │   │   ├── google/
│   │   │   │   └── googleVoice.ts
│   │   │   ├── sarvam/
│   │   │   │   └── sarvamVoice.ts
│   │   │   └── index.ts                 # Unified STT & TTS router
│   │   ├── webhooks/
│   │   │   ├── exotel/
│   │   │   │   └── exotelWebhooks.ts    # Exotel HTTP webhooks
│   │   │   ├── plivo/
│   │   │   │   └── plivoWebhooks.ts     # Plivo XML webhook router & shared XML builder
│   │   │   ├── shared/
│   │   │   │   └── callSession.ts       # Shared call init, language menu & provider snapshot
│   │   │   ├── twilio/
│   │   │   │   └── twilioWebhooks.ts    # Twilio /webhooks/voice/incoming & /language
│   │   │   └── vobiz/
│   │   │       └── vobizWebhooks.ts     # Vobiz XML webhook router
│   │   ├── app.ts                       # Express app, Helmet, CORS & rate limiting
│   │   └── server.ts                    # HTTP + WebSocket upgrade server (:8000)
│   ├── .env.example
│   └── package.json
├── Frontend/
│   ├── public/
│   │   ├── Home.png
│   │   └── icon.png
│   ├── src/
│   │   ├── components/
│   │   │   ├── dashboard/
│   │   │   │   ├── recent-calls.jsx     # Latest 10 calls table
│   │   │   │   └── stat-card.jsx        # Metric card with semantic accents
│   │   │   ├── layout/
│   │   │   │   └── sidebar.jsx          # Desktop left rail & mobile slide-over drawer
│   │   │   └── ui/
│   │   │       ├── badge.jsx
│   │   │       ├── button.jsx
│   │   │       ├── card.jsx
│   │   │       ├── confirm-dialog.jsx
│   │   │       ├── input.jsx
│   │   │       └── table.jsx
│   │   ├── lib/
│   │   │   ├── api.js                   # Axios client (15s timeout + Clerk token interceptor)
│   │   │   ├── theme.jsx                # Dark-first ThemeProvider
│   │   │   └── utils.js                 # Phone, duration, date & badge helpers
│   │   ├── pages/
│   │   │   ├── CallsPage.jsx            # Call history, test call, filters & transcript inspector
│   │   │   ├── ContactsPage.jsx         # VIP / Known / Blocklist manager
│   │   │   ├── DashboardPage.jsx        # Overview stats & recent calls
│   │   │   ├── GuidePage.jsx            # Interactive Setup Guide with provider tabs & copy snippets
│   │   │   ├── HomePage.jsx             # Public landing page
│   │   │   └── SettingsPage.jsx         # Section-navigable encrypted settings form
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── docker/
│   ├── .env.example
│   ├── Dockerfile.backend
│   ├── Dockerfile.frontend
│   └── docker-compose.yml
└── README.md
```

---

## Supported Providers & Languages

### 6 Indian Languages (Keypad `1–6`)
| Key | Language | Code |
| :--- | :--- | :--- |
| `1` | English | `en-IN` |
| `2` | Hindi (हिन्दी) | `hi-IN` |
| `3` | Telugu (తెలుగు) | `te-IN` |
| `4` | Tamil (தமிழ்) | `ta-IN` |
| `5` | Kannada (ಕನ್ನಡ) | `kn-IN` |
| `6` | Malayalam (മലയാളം) | `ml-IN` |

### Configurable Providers (Stored Encrypted per User)
- **Telephony:** Twilio, Plivo, Exotel (India `+91`), Vobiz
- **AI / LLM:** Google Gemini (`gemini-3.5-flash-lite`), OpenAI (`gpt-4o-mini`, `gpt-4o`), Anthropic (`claude-sonnet-4-20250514`)
- **Voice (STT & TTS):** Sarvam AI (`saaras:v3` + `bulbul:v3`), Google Cloud Speech, Deepgram (`nova-2`) + ElevenLabs (`eleven_flash_v2_5`)
- **Recording:** Backblaze B2, Cloudflare R2, AWS S3, or Custom S3-Compatible (Supabase / MinIO / Spaces) with presigned playback URLs
- **Alerts:** Telegram Bot (`sendMessage`) and Email via Resend (selectable: All, Telegram only, Email only, or Off)
- **Calendar:** Google Calendar private `.ics` URL

---

## Web Console (Frontend)

The React + Vite + Tailwind CSS v4 frontend features a dark-first console (`#090A0F` canvas, `#11131A` surfaces, Teal `#14B8A6` accents) with light-mode toggle and mobile drawer navigation:

- **Landing Page (`/`):** Product overview, 6-language keypad showcase, and 3-step call flow.
- **Dashboard (`/app`):** Live metrics for total calls, AI-answered calls, high-urgency calls, blocked spam, and recent call activity.
- **Call History (`/app/calls`):** Place an outbound **Test AI Call**, filter by status (`All`, `Unresolved`, `High urgency`, `Spam`) or language, mark calls resolved, block callers, play cloud audio recordings, and inspect full turn-by-turn transcripts + pipeline details.
- **Contacts (`/app/contacts`):** Manage `VIP`, `Known`, and `Blocklist` callers with country-code support.
- **Settings (`/app/settings`):** Section-navigable form for identity, call duration/turn limits, provider credentials (with active/configured selectors & masked secret indicators), recording, alerts, calendar, and custom instructions.
- **Setup Guide (`/app/guide`):** Step-by-step interactive guide with provider tabs and one-click copyable webhook URLs and GSM codes.

---

## API & WebSocket Reference

### Authenticated REST API (`/api/v1/*`, Clerk Bearer Token)
- `GET /api/v1/health` — Public health check
- `GET /api/v1/calls` — List calls (supports `limit`, `resolved`, `urgency`, `spam`, `language`)
- `GET /api/v1/calls/:callSid` — Fetch call details and transcript
- `GET /api/v1/calls/:callSid/recording` — Generate presigned Backblaze B2 recording URL
- `PATCH /api/v1/calls/:callSid/resolve` — Mark call resolved/unresolved
- `POST /api/v1/calls/:callSid/block` — Block caller and add to Contact blocklist
- `DELETE /api/v1/calls/:callSid` — Delete call record
- `POST /api/v1/calls/test-call` — Trigger a test call via your saved telephony provider
- `GET /api/v1/contacts`, `POST /api/v1/contacts`, `DELETE /api/v1/contacts/:phoneNumber` — Manage contacts
- `GET /api/v1/settings`, `PATCH /api/v1/settings` — Read masked settings & update encrypted keys

### Telephony Webhooks & WebSockets
- `POST /webhooks/voice/incoming` — Twilio inbound call & DTMF menu
- `POST /webhooks/voice/language` — Twilio language selection & `<Connect><Stream>` handoff
- `WS /ws/media-stream` — Twilio bidirectional 8kHz mu-law WebSocket stream
- `POST /webhooks/plivo/incoming` — Plivo inbound & `<Stream>` handoff
- `WS /ws/plivo-stream` — Plivo bidirectional 8kHz mu-law WebSocket stream
- `POST /webhooks/vobiz/incoming` — Vobiz inbound & `<Stream>` handoff
- `WS /ws/vobiz-stream` — Vobiz bidirectional 8kHz mu-law WebSocket stream
- `WS /ws/exotel-stream` — Exotel Voicebot bidirectional WebSocket stream

---

## Running Locally

### 1. Backend (`Node.js 20+`)
```bash
cd Backend
cp .env.example .env
npm install
npm run dev
```
Required in `Backend/.env`:
- `PORT=8000`
- `MONGODB_URI=mongodb://127.0.0.1:27017/callscreen`
- `ENCRYPTION_KEY=<64-char-hex-or-strong-passphrase>`
- `CLERK_PUBLISHABLE_KEY=<your-clerk-publishable-key>`
- `CLERK_SECRET_KEY=<your-clerk-secret-key>`

### 2. Frontend
```bash
cd Frontend
cp .env.example .env
npm install
npm run dev
```
Required in `Frontend/.env`:
- `VITE_API_URL=http://localhost:8000`
- `VITE_CLERK_PUBLISHABLE_KEY=<your-clerk-publishable-key>`

### 3. Docker Compose
```bash
cd docker
cp .env.example .env
# Set ENCRYPTION_KEY, CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, VITE_API_URL, VITE_CLERK_PUBLISHABLE_KEY
docker compose up --build
```
Services: Frontend on `:3000`, Backend on `:8000`, MongoDB on `:27017`.

---

## Connecting Your Phone

1. Expose your backend over `https://` / `wss://` (e.g., ngrok, Cloudflare Tunnel, or a cloud host) and save it as **Public Backend URL** in **Settings**.
2. Configure your telephony webhook (`<Public-URL>/webhooks/voice/incoming` for Twilio).
3. Dial conditional call forwarding on your mobile phone:
   - **Forward when unanswered:** `*61*<Your-Virtual-Number>#`
   - **Forward when busy / declined:** `*67*<Your-Virtual-Number>#`
   - **Disable forwarding:** `#61#` and `#67#`
