// One JSON envelope for every /api/v1 response (SRS 7.2):
//   { "ok": true, "data": ... }   or   { "ok": false, "error": { "code": "...", "message": "..." } }

export const apiOk = <T>(data: T, status = 200) => Response.json({ ok: true, data }, { status });

export const apiError = (status: number, code: string, message: string) =>
  Response.json({ ok: false, error: { code, message } }, { status });
