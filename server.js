const http = require("node:http"),
  fs = require("node:fs"),
  plan = require("./planner");
const files = {
  "/": "index.html",
  "/signal.js": "signal.js",
  "/audio-ui.js": "audio-ui.js",
  "/capture.js": "web/capture.js",
  "/app.js": "app.js",
  "/style.css": "style.css",
  "/sample.json": "sample.json",
};
const mime = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
};
const server = http.createServer(async (req, res) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; object-src 'none'; frame-ancestors 'none'",
  );
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET" && Object.hasOwn(files, req.url)) {
    const file = files[req.url];
    res.setHeader("Content-Type", mime[file.split(".")[1]] + "; charset=utf-8");
    return fs.createReadStream(__dirname + "/" + file).pipe(res);
  }
  if (
    req.method === "POST" &&
    req.url === "/plan" &&
    req.headers["content-type"] === "application/json"
  ) {
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        body += part;
        if (body.length > 16000) throw Error();
      }
      const out = plan(JSON.parse(body));
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify(out));
    } catch {
      res.writeHead(400);
      return res.end("Check scenario or policy");
    }
  }
  res.writeHead(404);
  res.end();
});
module.exports = server;
if (require.main === module)
  server.listen(4173, "127.0.0.1", () =>
    console.log("Open http://127.0.0.1:4173"),
  );
