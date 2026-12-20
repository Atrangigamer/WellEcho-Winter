// Hosted behind Sites identity. Never deploy this Worker directly on an untrusted origin.
export default {
  async fetch(request, env) {
    const url = new URL(request.url),
      path = url.pathname;
    const headers = {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'",
    };
    const json = (v, status = 200) => Response.json(v, { status, headers });
    if (request.method === "GET" && Object.hasOwn(assets, path)) {
      const [type, value] = assets[path];
      if (path === "/cedar_wasm_bg.wasm") {
        const compressed = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
        return new Response(
          new Response(compressed).body.pipeThrough(
            new DecompressionStream("gzip"),
          ),
          {
            headers: {
              ...headers,
              "Content-Type": type,
              "Cache-Control": "public,max-age=3600",
            },
          },
        );
      }
      return new Response(value, {
        headers: { ...headers, "Content-Type": type },
      });
    }
    if (request.method === "GET" && path === "/offline.html")
      return new Response(portableHTML(assets), {
        headers: {
          ...headers,
          "Content-Type": "text/html;charset=utf-8",
          "Content-Disposition": 'attachment; filename="WellEcho-offline.html"',
        },
      });
    const owner = request.headers.get("oai-authenticated-user-id");
    if (path === "/api/session" && request.method === "GET")
      return json({ signedIn: !!owner });
    if (path !== "/api/plans") return json({ error: "Page not found" }, 404);
    if (!owner) return json({ error: "Sign in to open your library." }, 401);
    try {
      if (request.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT id,title,created,payload FROM plans WHERE owner=? ORDER BY created DESC LIMIT 30",
        )
          .bind(owner)
          .all();
        return json(
          results.map(({ payload, ...row }) => ({
            ...row,
            input: JSON.parse(payload),
          })),
        );
      }
      if (
        request.method !== "POST" ||
        request.headers.get("origin") !== url.origin ||
        request.headers.get("content-type") !== "application/json" ||
        request.headers.get("x-wellecho") !== "1"
      )
        return json({ error: "Invalid request." }, 403);
      if (Number(request.headers.get("content-length")) > 12000)
        return json({ error: "Scenario too large." }, 413);
      let data;
      try {
        const reader = request.body.getReader(),
          decoder = new TextDecoder();
        let size = 0,
          body = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 12000) {
            await reader.cancel();
            return json({ error: "Scenario too large." }, 413);
          }
          body += decoder.decode(value, { stream: true });
        }
        data = JSON.parse(body + decoder.decode());
        if (!data || typeof data !== "object") throw Error();
      } catch {
        return json({ error: "Invalid request." }, 400);
      }
      if (data.action === "remove" && typeof data.id === "string") {
        await env.DB.prepare("DELETE FROM plans WHERE owner=? AND id=?")
          .bind(owner, data.id)
          .run();
        return json({ ok: true });
      }
      if (
        data.action !== "save" ||
        typeof data.title !== "string" ||
        !data.title.trim() ||
        data.title.length > 60
      )
        return json({ error: "Name your scenario." }, 400);
      let input;
      try {
        input = clean(data.input);
      } catch {
        return json({ error: "Invalid scenario." }, 400);
      }
      const id = crypto.randomUUID();
      const result = await env.DB.prepare(
        "INSERT INTO plans(owner,id,title,payload,created) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM plans WHERE owner=?)<30",
      )
        .bind(
          owner,
          id,
          data.title.trim(),
          JSON.stringify(input),
          Date.now(),
          owner,
        )
        .run();
      if (!result.meta.changes)
        return json(
          { error: "Your library is full. Remove one of the 30 plans first." },
          409,
        );
      return json({ id }, 201);
    } catch {
      return json(
        { error: "Library unavailable. You can still export a review." },
        503,
      );
    }
  },
};
