import express from 'express';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import dotenv from 'dotenv';
import {GoogleGenAI} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client initialized strictly on the server
const apiKey = process.env.GEMINI_API_KEY?.trim();
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
    })
  : null;

// In-memory server cache to stay well inside free-tier limits during demos
const serverCache = new Map<string, {text: string; timestamp: number}>();
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

const ALLOWED_SCENARIOS = new Set([
  'running_late',
  'weave',
  'hard_brake',
  'speeding',
  'no_helmet_speed',
  'wrong_side',
]);

function getCached(key: string): string | null {
  const entry = serverCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    serverCache.delete(key);
    return null;
  }
  return entry.text;
}

function setCached(key: string, text: string): void {
  if (serverCache.size > 100) {
    const oldestKey = serverCache.keys().next().value;
    if (oldestKey) serverCache.delete(oldestKey);
  }
  serverCache.set(key, {text, timestamp: Date.now()});
}

async function createServer() {
  const app = express();
  app.use(express.json({limit: '32kb'}));

  // Empathy Coach Agent endpoint
  app.post('/api/coach', async (req, res) => {
    const body = req.body ?? {};
    const scenario = typeof body.scenario === 'string' ? body.scenario.trim() : '';
    const speed = Number.isFinite(Number(body.speed)) ? Math.max(0, Math.min(120, Math.round(Number(body.speed)))) : 0;
    const helmetOn = Boolean(body.helmetOn);
    const lateMins = Number.isFinite(Number(body.lateMins)) ? Math.max(0, Math.min(60, Math.round(Number(body.lateMins)))) : 0;

    if (!ALLOWED_SCENARIOS.has(scenario)) {
      res.status(400).json({error: 'Invalid scenario'});
      return;
    }

    const cacheKey = `coach:${scenario}:${helmetOn ? 'h1' : 'h0'}:${speed > 60 ? 'hi' : speed > 30 ? 'md' : 'lo'}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({message: cached, source: 'cache'});
      return;
    }

    if (!ai) {
      res.status(503).json({error: 'GEMINI_API_KEY not configured on server'});
      return;
    }

    try {
      const prompt = [
        `Rider scenario: ${scenario}.`,
        `Current speed: ${speed} km/h.`,
        `Helmet status: ${helmetOn ? 'wearing helmet' : 'No-Helmet Mode (short trip cap 30 km/h)'}.`,
        lateMins > 0 ? `Running approximately ${lateMins} minutes late.` : '',
        'Give one calm, supportive, plain-English safety sentence under 18 words. No emojis, no scolding, no hashtags.',
      ]
        .filter(Boolean)
        .join(' ');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are RushGuard Empathy Coach, a calm two-wheeler riding co-pilot. Always reply with exactly one short, reassuring sentence under 18 words that lowers stress and promotes safer riding.',
        input: prompt,
        generation_config: {thinking_level: 'minimal'},
        store: false,
      });

      const text = interaction.output_text?.trim().replace(/^["']|["']$/g, '') || '';
      if (!text) {
        res.status(502).json({error: 'Empty response from Gemini'});
        return;
      }

      setCached(cacheKey, text);
      res.json({message: text, source: 'gemini'});
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upstream Gemini request failed';
      console.error('[/api/coach] error:', message);
      res.status(502).json({error: message});
    }
  });

  // Comms & Guardian Agent optional message polish endpoint
  app.post('/api/guardian', async (req, res) => {
    const body = req.body ?? {};
    const contactName =
      typeof body.contactName === 'string' && body.contactName.trim()
        ? body.contactName.trim().slice(0, 40)
        : 'there';
    const mode = body.mode === 'arrival' ? 'arrival' : 'late';
    const lateMins = Number.isFinite(Number(body.lateMins)) ? Math.max(1, Math.min(60, Math.round(Number(body.lateMins)))) : 5;
    const helmetOn = Boolean(body.helmetOn);

    const cacheKey = `guardian:${mode}:${contactName.toLowerCase()}:${lateMins}:${helmetOn ? 'h1' : 'h0'}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({message: cached, source: 'cache'});
      return;
    }

    if (!ai) {
      res.status(503).json({error: 'GEMINI_API_KEY not configured on server'});
      return;
    }

    try {
      const prompt =
        mode === 'arrival'
          ? `Draft a brief, warm 1-sentence SMS to ${contactName} confirming I have arrived safely on my two-wheeler. Under 22 words, no emojis.`
          : `Draft a polite, concise 1-sentence SMS to ${contactName} saying I am running about ${lateMins} minutes late and am choosing to ride safely instead of rushing. ${helmetOn ? '' : 'Keep speed cautious.'} Under 24 words, no emojis.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You write brief, polite, ready-to-send SMS drafts for a commuter. Reply with only the SMS text itself, no quotes or commentary.',
        input: prompt,
        generation_config: {thinking_level: 'minimal'},
        store: false,
      });

      const text = interaction.output_text?.trim().replace(/^["']|["']$/g, '') || '';
      if (!text) {
        res.status(502).json({error: 'Empty response from Gemini'});
        return;
      }

      setCached(cacheKey, text);
      res.json({message: text, source: 'gemini'});
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upstream Gemini request failed';
      console.error('[/api/guardian] error:', message);
      res.status(502).json({error: message});
    }
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RushGuard AI listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
