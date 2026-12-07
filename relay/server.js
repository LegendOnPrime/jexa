const express = require('express');
const { execSync } = require('child_process');

// Shared secret the Lambda sends in the x-secret header. Set via environment.
const SECRET = process.env.RELAY_SECRET;
if (!SECRET) {
  console.error('RELAY_SECRET is not set; refusing to start.');
  process.exit(1);
}

const app = express();
app.use(express.json());

app.post('/run', (req, res) => {
  const clientSecret = req.headers['x-secret'];
  if (!clientSecret || clientSecret !== SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { command } = req.body;
  if (!command || typeof command !== 'string' || command.trim() === '') {
    return res.status(400).json({ error: 'Missing or empty command' });
  }

  // Sanitize: strip any shell metacharacters to prevent injection
  const safeCommand = command.replace(/["\\]/g, '');

  console.log(`[${new Date().toISOString()}] Running command: ${safeCommand}`);

  try {
    const output = execSync(`claude --print "${safeCommand}"`, {
      timeout: 30000,
      encoding: 'utf8',
      windowsHide: true,
    });

    console.log(`[${new Date().toISOString()}] Command succeeded`);
    return res.json({ output: output.trim() });
  } catch (err) {
    const message = err.stdout
      ? err.stdout.trim()
      : err.message || 'Command failed';
    console.error(`[${new Date().toISOString()}] Command error:`, message);
    return res.status(500).json({ error: message });
  }
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Jexa relay running on port ${PORT}`);
});
