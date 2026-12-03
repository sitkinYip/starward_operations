const codePattern = /^[A-Za-z0-9_-]{6,32}$/;

export function readInviteId(search: string) {
  const codes = new URLSearchParams(search).getAll("id");
  if (codes.length === 0) return { kind: "query" } as const;
  if (codes.length !== 1 || !codePattern.test(codes[0])) return { kind: "invalid" } as const;
  return { kind: "short", code: codes[0] } as const;
}

export async function loadShortInvite(code: string, apiOrigin: string) {
  try {
    const response = await fetch(`${apiOrigin}/api/questions/v1/invitations/${encodeURIComponent(code)}`, {
      method: "GET",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      redirect: "error",
    });
    if (response.status === 404) return { kind: "expired" } as const;
    if (response.ok) {
      const data: unknown = await response.json();
      if (data && typeof data === "object" && "code" in data && typeof data.code === "string") {
        return { kind: "success", data } as const;
      }
    }
  } catch {
    // Leave response and request details out of the page and console.
  }
  return { kind: "error" } as const;
}
