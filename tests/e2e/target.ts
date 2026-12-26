// Keep test traffic on loopback, even when the development preview is in use.
const port = Number(process.env.E2E_PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid local test port");
export const origin = "http://localhost:" + port;
export const headers = { Origin: origin, "X-Nulvaryx": "1" };
