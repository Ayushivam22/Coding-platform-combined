export async function callJudge(path, payload) {
  const response = await fetch(`${process.env.JUDGE_URL || 'http://127.0.0.1:3000'}${path}`, {
    method: payload ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.JUDGE_SERVICE_TOKEN}` },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(payload?.testcases ? 660000 : 30000),
  });
  if (!response.ok) throw new Error('Judge service unavailable');
  return response.json();
}
