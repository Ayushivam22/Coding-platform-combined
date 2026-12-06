import express, { type Application } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { runProcess } from './utils/process.js';
import { runTrusted, validateTrustedRequest } from './judge/trusted.js';

const app: Application = express();
const token = process.env.JUDGE_SERVICE_TOKEN;
if (!token || token.length < 32 || token.startsWith('REPLACE')) throw new Error('JUDGE_SERVICE_TOKEN must contain at least 32 characters');
app.disable('x-powered-by');
app.use((req, res, next) => {
  const supplied = Buffer.from(req.headers.authorization || '');
  const expected = Buffer.from(`Bearer ${token}`);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
});
app.use(express.json({ limit: '16mb' }));
let active = 0;
const capacity = Math.min(4, Math.max(1, Number(process.env.JUDGE_CONCURRENCY) || 2));
app.get('/health', async (_req, res) => {
  try {
    const result = await runProcess('docker', ['image', 'inspect', process.env.DOCKER_IMAGE || 'codeforge-runner:local'], { timeoutMs: 2500 });
    res.status(result.exitCode === 0 ? 200 : 503).json({ ready: result.exitCode === 0, active, capacity });
  } catch { res.status(503).json({ ready: false }); }
});
app.post(['/judge', '/execute'], async (req, res) => {
  const custom = req.path === '/execute';
  const body = custom ? { ...req.body, testcases: [{ input: req.body?.stdin ?? '', expectedOutput: '' }], timeoutMs: 5000, memoryLimitMb: 256 } : req.body;
  if (!validateTrustedRequest(body)) { res.status(400).json({ error: 'Invalid execution request' }); return; }
  if (active >= capacity) { res.status(503).json({ error: 'Judge busy' }); return; }
  active++;
  try {
    const result = await runTrusted(body, custom);
    if (result.verdict === 'INTERNAL_ERROR') { res.status(503).json({ error: 'Execution infrastructure unavailable' }); return; }
    if (custom) {
      res.json({ success: result.verdict === 'ACCEPTED', status: result.verdict === 'ACCEPTED' ? 'COMPLETED' : result.verdict,
        stdout: result.stdout, stderr: result.diagnostic || result.stderr, executionTime: result.executionTime, exitCode: null });
    } else {
      const { stdout: _stdout, stderr: _stderr, ...safe } = result;
      res.json(safe);
    }
  } catch { res.status(503).json({ error: 'Execution infrastructure unavailable' }); }
  finally { active--; }
});
app.use((_req, res) => { res.status(404).json({ error: 'Not found' }); });
app.use((error: { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(error.status === 413 ? 413 : 400).json({ error: 'Invalid request body' });
});
export default app;
