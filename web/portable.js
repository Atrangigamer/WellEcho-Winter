function portableHTML(assets) {
  const asset = (key) => assets[key][1];
  const js = asset("/desk.js")
    .replace(
      'import init,* as cedar from "/cedar.js";const ready=init();',
      () => `import init,* as cedar from "data:text/javascript;charset=utf-8,${encodeURIComponent(asset("/cedar.js"))}";
 const bytes=Uint8Array.from(atob("${asset("/cedar_wasm_bg.wasm")}"),c=>c.charCodeAt(0));
 const ready=new Response(new Response(bytes).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer().then(module_or_path=>init({module_or_path}));`,
    )
    .replace(
      'const response = await fetch("/sample.json");',
      () => "const response=Response.json(" + asset("/sample.json") + ");",
    )
    .replaceAll('history.replaceState(null,"","/");', "")
    .replaceAll('history.replaceState(null, "", "/");', "");
  return asset("/")
    .replace('<html lang="en">', '<html lang="en" data-portable>')
    .replace(
      '<link rel="stylesheet" href="/style.css" />',
      () => "<style>" + asset("/style.css") + "</style>",
    )
    .replace(
      '<a href="/license">Cedar license</a>',
      () =>
        "<details><summary>Cedar license</summary><pre>" +
        asset("/license").replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
        "</pre></details>",
    )
    .replace(
      '<script type="module" src="/desk.js"></script>',
      () =>
        '<script type="module">' +
        js.replace(/<\/script/gi, "<\\/script") +
        "</script>",
    );
}
