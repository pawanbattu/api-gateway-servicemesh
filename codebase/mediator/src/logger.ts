export function logRequest(requestId: string, method: string, path: string, status: number, durationMs: number) {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      requestId,
      method,
      path,
      status,
      durationMs: `${durationMs.toFixed(2)}ms`,
    })
  );
}