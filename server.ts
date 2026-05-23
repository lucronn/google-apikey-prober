import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const probesData = JSON.parse(fs.readFileSync(path.resolve('./src/probes.json'), 'utf8'));
const PROBES: Record<string, any> = {};
for (const p of probesData) {
  PROBES[p.id] = p;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

const smartGuideCache: Record<string, any> = {};

app.post('/api/probe-oauth', async (req, res) => {
  const { clientId } = req.body;
  if (!clientId) return res.status(400).json({ state: 'error', msg: 'Missing client_id' });

  try {
    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=http://localhost&response_type=code&scope=email`;
    const r = await fetch(url);
    const text = await r.text();

    if (r.status === 400 && text.includes('invalid_client')) {
      return res.json({ state: 'error', msg: 'Invalid/disabled OAuth Client ID' });
    }
    
    // Most valid client attempts without proper redirect URIs will fail with redirect_uri_mismatch
    // For mobile client IDs or correctly configured ones, they will either render the login page or give redirect_uri_mismatch, both meaning the ID exists and is valid.
    return res.json({ state: 'enabled', msg: 'Valid OAuth Client ID' });
  } catch (e: any) {
    return res.status(500).json({ state: 'error', msg: e.message });
  }
});

app.post('/api/probe-firebase', async (req, res) => {
  const { firebaseUrl } = req.body;
  if (!firebaseUrl) return res.status(400).json({ state: 'error', msg: 'Missing firebaseUrl' });
  
  try {
    const url = `${firebaseUrl}/.json?shallow=true`;
    const r = await fetch(url);
    if (r.status === 200) {
      return res.json({ state: 'enabled', msg: 'Database is OPEN (Data accessible!)' });
    } else if (r.status === 401 || r.status === 403) {
      return res.json({ state: 'restricted', msg: 'Secure (Requires Auth)' });
    } else if (r.status === 423) {
      return res.json({ state: 'disabled', msg: 'Database is Locked / Deactivated' });
    } else if (r.status === 404) {
      return res.json({ state: 'error', msg: 'Database not found' });
    }
    return res.json({ state: 'error', msg: `HTTP ${r.status}` });
  } catch (e: any) {
    return res.status(500).json({ state: 'error', msg: e.message });
  }
});

app.post('/api/proxy', async (req, res) => {
  const { proxyUrl, method, headers, body } = req.body;
  if (!proxyUrl) return res.status(400).json({ error: 'Missing proxyUrl' });
  
  try {
    const r = await fetch(proxyUrl, {
      method: method || 'GET',
      headers: headers || {},
      body: body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined
    });
    const text = await r.text();
    
    const responseHeaders: Record<string, string> = {};
    r.headers.forEach((val, key) => { responseHeaders[key] = val; });
    
    return res.json({
      status: r.status,
      statusText: r.statusText,
      headers: responseHeaders,
      body: text
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

app.post('/api/probe', async (req, res) => {
  const { apiKey, accessToken, serviceId } = req.body;
  const probe = PROBES[serviceId];
  if (!probe) return res.status(400).json({ state: 'error', msg: 'Unknown service ID' });

  try {
    const url = new URL(probe.url);
    if (apiKey) {
      url.searchParams.append('key', apiKey);
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const r = await fetch(url.toString(), {
      method: probe.method,
      headers: headers,
      body: probe.method === 'POST' ? JSON.stringify(probe.body || {}) : undefined,
    });

    const rawText = await r.text();
    let data: any = {};
    try { data = JSON.parse(rawText); } catch (e) { /* ignore non-JSON */ }

    let state = 'error';
    let msg = '';

    if (r.status >= 200 && r.status < 300) {
      if (data?.status === 'REQUEST_DENIED' && data?.error_message) {
        state = 'error';
        msg = data.error_message;
        if (msg.includes('API key is invalid') || msg.includes('Invalid API key')) { state = 'invalid_key'; msg = msg; }
        else if (msg.includes('billing')) { state = 'disabled'; msg = 'Billing is not enabled'; }
        else if (msg.includes('not been used') || msg.includes('is disabled') || msg.includes('not enabled')) { state = 'disabled'; msg = msg; }
        else if (msg.includes('referer') || msg.includes('IP address') || msg.includes('blocked') || msg.includes('restriction')) { state = 'restricted'; msg = msg; }
      } else {
        state = 'enabled';
        msg = 'Verified ✓';
        if (data?.models && Array.isArray(data.models)) msg = `Test: Found ${data.models.length} models`;
        else if (data?.translations && Array.isArray(data.translations)) msg = `Test: Translation "${data.translations[0]?.translatedText}"`;
        else if (data?.responses && data.responses[0]?.labelAnnotations) msg = `Test: Extracted ${data.responses[0].labelAnnotations.length} ML labels`;
        else if (data?.entities && Array.isArray(data.entities)) msg = `Test: Extracted ${data.entities.length} NLP entities`;
        else if (data?.results && Array.isArray(data.results)) msg = `Test: Found ${data.results.length} mapped items`;
        else if (data?.routes && Array.isArray(data.routes)) msg = `Test: Calculated ${data.routes.length} directions routes`;
        else if (data?.items && Array.isArray(data.items)) msg = `Test: Returned ${data.items.length} items`;
        else if (data?.matches && Array.isArray(data.matches)) msg = `Test: Found ${data.matches.length} threats`;
        else if (data?.status === 'OK' || data?.status === 'ZERO_RESULTS') msg = `Test: Returned ${data.status}`;
        else if (Object.keys(data).length === 0) msg = `Test: Success (Empty Response)`;
      }
    } else if (r.status === 401) {
      state = 'enabled'; msg = 'Enabled (Requires OAuth to act)';
    } else {
      if (data?.status === 'REQUEST_DENIED' && data?.error_message) {
        const err = data.error_message;
        if (err.includes('API key is invalid') || err.includes('Invalid API key') || err.includes('expired')) { state = 'invalid_key'; msg = err; }
        else if (err.includes('not authorized') || err.includes('not been used') || err.includes('disabled')) { state = 'disabled'; msg = err; }
        else if (err.includes('restrictions')) { state = 'restricted'; msg = err; }
        else { state = 'error'; msg = err; }
      } else if (data?.error) {
        const err = typeof data.error === 'string' ? data.error : (data.error.message || JSON.stringify(data.error));
        if (err.includes('API key not valid') || err.includes('API key is invalid')) { state = 'invalid_key'; msg = err; }
        else if (err.includes('not been used') || err.includes('is disabled') || err.includes('not enabled')) { state = 'disabled'; msg = err; }
        else if (err.includes('referer') || err.includes('IP address') || err.includes('blocked') || err.includes('restriction')) { state = 'restricted'; msg = err; }
        // Sometimes 403 or 400 with a different message means it's enabled but rejected the payload or lacks scopes
        else if (r.status === 400 || r.status === 403 || r.status === 404) { state = 'enabled'; msg = `Enabled (${err})`; }
        else { state = 'error'; msg = err; }
      } else {
        if (r.status === 403 || r.status === 400 || r.status === 404) {
          state = 'enabled'; msg = `Enabled (HTTP ${r.status}${data?.error?.message ? ': ' + data.error.message : ''})`;
        } else {
          state = 'error'; msg = `HTTP ${r.status}`;
        }
      }
    }

    return res.json({ state, msg, raw: data });
  } catch (e: any) {
    return res.status(500).json({ state: 'error', msg: e.message });
  }
});

app.post('/api/ai-guide', async (req, res) => {
  const { discoveryDoc, serviceName } = req.body;
  if (!discoveryDoc) return res.status(400).json({ error: 'Missing discoveryDoc' });

  const cacheKey = serviceName;
  if (smartGuideCache[cacheKey]) return res.json(smartGuideCache[cacheKey]);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });

  const resourcesJson = JSON.stringify(discoveryDoc.resources || {}, (key, value) => {
    if (key === 'methods' || key === 'resources' || key === 'parameters' || typeof value === 'string' || typeof value === 'object') return value;
    return undefined;
  }, 2) || "";

  const prompt = `
    You are an expert API Dashboard Designer. 
    Analyze this Google API Discovery Document for "${serviceName}".
    
    Create a "Smart Guide" in JSON format with the following keys:
    - title: A user-friendly title for the API dashboard.
    - description: A concise, human-friendly explanation of what this API does.
    - quickActions: An array of 3-5 objects. Each object should have:
      - label: A friendly name (e.g. "List My Files", "Translate Text").
      - resource: The resource name (e.g. "files").
      - method: The method name (e.g. "list").
      - description: Why the user would use this.
      - params: An object of default or suggested parameters to pre-fill.
    - tips: 3-5 short tips for using this API effectively.

    Discovery Document snippet (Resources & methods overview):
    ${resourcesJson.slice(0, 10000)}

    Return ONLY the JSON.
  `;

  async function generateWithRetry(retries = 2): Promise<any> {
    try {
      const result = await ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json'
        }
      });
      const text = result.text;
      const cleanJson = text.replace(/```json|```/g, '').trim();
      return JSON.parse(cleanJson);
    } catch (e: any) {
      if (retries > 0 && e.message.includes('429')) {
        await new Promise(resolve => setTimeout(resolve, 8000));
        return generateWithRetry(retries - 1);
      }
      throw e;
    }
  }

  try {
    const data = await generateWithRetry();
    smartGuideCache[cacheKey] = data;
    return res.json(data);
  } catch (e: any) {
    console.error('Gemini Error:', e);
    return res.status(500).json({ error: 'Failed to generate AI guide: ' + (e.message || e) });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

startServer();
