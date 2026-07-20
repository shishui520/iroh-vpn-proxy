import init, { ProxyClient } from "./wasm/wasm_proxy.js";

// ---------- State ----------
let client = null;
let connectedTicket = null;

// ---------- DOM ----------
const $ticket = document.getElementById("ticket");
const $btnConnect = document.getElementById("btn-connect");
const $status = document.getElementById("status");
const $browser = document.getElementById("browser");
const $urlInput = document.getElementById("url-input");
const $btnGo = document.getElementById("btn-go");
const $btnDisconnect = document.getElementById("btn-disconnect");
const $loading = document.getElementById("loading");
const $result = document.getElementById("result");
const $log = document.getElementById("log");

// ---------- Logging ----------
function log(msg, className) {
  const time = new Date().toISOString().substring(11, 22);
  const el = document.createElement("div");
  el.className = "log-line" + (className ? " " + className : "");
  el.innerHTML = `<span class="time">${time}</span>${msg}`;
  $log.appendChild(el);
  $log.scrollTop = $log.scrollHeight;
}

// ---------- HTTP Helpers ----------
function buildHttpRequest(method, path, headers = {}, body = null) {
  // Ensure path starts with /
  if (!path.startsWith("/")) path = "/" + path;

  let req = `${method} ${path} HTTP/1.1\r\n`;
  req += `Host: localhost\r\n`;
  req += `Connection: close\r\n`; // Ensure server closes connection after response
  for (const [key, value] of Object.entries(headers)) {
    req += `${key}: ${value}\r\n`;
  }
  req += "\r\n";
  if (body) {
    req += body;
  }
  return new TextEncoder().encode(req);
}

function parseHttpResponse(raw) {
  const decoder = new TextDecoder();
  const text = decoder.decode(raw);

  const headerEnd = text.indexOf("\r\n\r\n");
  if (headerEnd === -1) {
    return { statusLine: "HTTP/1.1 200 OK", headers: {}, body: text };
  }

  const headerText = text.substring(0, headerEnd);
  const bodyBytes = raw.slice(headerEnd + 4);

  const lines = headerText.split("\r\n");
  const statusLine = lines[0];
  const headers = {};
  for (let i = 1; i < lines.length; i++) {
    const colonIdx = lines[i].indexOf(":");
    if (colonIdx > 0) {
      headers[lines[i].substring(0, colonIdx).trim().toLowerCase()] =
        lines[i].substring(colonIdx + 1).trim();
    }
  }

  return { statusLine, headers, bodyBytes, bodyText: decoder.decode(bodyBytes) };
}

function getContentType(headers) {
  const ct = headers["content-type"] || "";
  if (ct.includes("text/html")) return "html";
  if (ct.includes("text/css")) return "css";
  if (ct.includes("javascript")) return "js";
  if (ct.includes("image")) return "image";
  if (ct.includes("svg")) return "svg";
  return "other";
}

// Simple HTML URL rewriter: makes relative URLs absolute so they can be proxied.
// Uses a <base> tag approach.
function rewriteHtmlForProxy(html, basePath) {
  // Insert <base> tag so relative URLs resolve correctly
  // The proxy will intercept them
  const baseTag = `<base href="http://local.iroh${basePath}">`;

  // Rewrite form actions, link hrefs, script srcs, img srcs
  // to go through our proxy intercept
  let rewritten = html.replace(
    /(<(?:a|link|script|img|form|source|video|audio|iframe)\s[^>]*?)(href|src|action|poster)\s*=\s*["']([^"']+)["']/gi,
    (match, prefix, attr, url) => {
      // Skip absolute URLs (http://, https://, //, data:, blob:, javascript:)
      if (/^(https?:|data:|blob:|javascript:|#|\/\/)/i.test(url)) {
        return match;
      }
      // Make relative URL absolute
      const absoluteUrl = new URL(url, "http://local.iroh" + basePath).pathname +
        (new URL(url, "http://local.iroh" + basePath).search || "");
      return `${prefix}${attr}="${absoluteUrl}"`;
    }
  );

  // Rewrite url() in inline styles
  rewritten = rewritten.replace(
    /url\s*\(\s*["']?([^"')]+)["']?\s*\)/gi,
    (match, url) => {
      if (/^(https?:|data:|blob:|\/\/)/i.test(url)) return match;
      const absoluteUrl = new URL(url, "http://local.iroh" + basePath).pathname;
      return `url("${absoluteUrl}")`;
    }
  );

  return rewritten;
}

// ---------- Proxy Fetch ----------
async function proxyFetch(method, path, headers = {}, body = null) {
  if (!client || !connectedTicket) {
    throw new Error("Not connected");
  }

  const httpReq = buildHttpRequest(method, path, headers, body);
  log(`➡️ ${method} ${path}`, "");

  const rawResp = await client.proxy_request(connectedTicket, httpReq);
  const parsed = parseHttpResponse(rawResp);

  log(`⬅️ ${parsed.statusLine} (${rawResp.length} bytes)`,
    parsed.statusLine.includes("200") ? "success" : "error");

  return parsed;
}

// ---------- Navigation ----------
async function navigate(path) {
  $loading.style.display = "block";
  $result.innerHTML = "";
  $urlInput.value = path;

  try {
    const resp = await proxyFetch("GET", path);
    const contentType = getContentType(resp.headers);
    const basePath = path.substring(0, path.lastIndexOf("/") + 1);

    if (contentType === "html") {
      const rewritten = rewriteHtmlForProxy(resp.bodyText, basePath);
      const blob = new Blob([rewritten], { type: "text/html" });
      const blobUrl = URL.createObjectURL(blob);

      $result.innerHTML = `<iframe src="${blobUrl}" id="proxy-iframe"></iframe>`;

      // Intercept iframe navigation
      const iframe = document.getElementById("proxy-iframe");
      iframe.onload = () => {
        try {
          // Try to intercept clicks in the iframe
          const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
          iframeDoc.addEventListener("click", (e) => {
            const link = e.target.closest("a");
            if (link && link.href) {
              e.preventDefault();
              const url = new URL(link.href);
              const newPath = url.pathname + url.search + url.hash;
              navigate(newPath);
            }
          });
          // Intercept form submissions
          iframeDoc.addEventListener("submit", (e) => {
            e.preventDefault();
            const form = e.target;
            const method = (form.method || "GET").toUpperCase();
            const action = form.action || path;
            const formData = new FormData(form);
            const params = new URLSearchParams(formData).toString();

            if (method === "GET") {
              navigate(action + "?" + params);
            } else {
              proxyFetch(method, action,
                { "Content-Type": "application/x-www-form-urlencoded" },
                params
              ).then(resp => {
                const ct = getContentType(resp.headers);
                if (ct === "html") {
                  const rw = rewriteHtmlForProxy(resp.bodyText, basePath);
                  const b = new Blob([rw], { type: "text/html" });
                  iframe.src = URL.createObjectURL(b);
                }
              });
            }
          });
        } catch (err) {
          // Cross-origin restrictions might prevent iframe access
          log("⚠️ 无法拦截 iframe 内导航（跨域限制）", "error");
        }
      };
    } else if (contentType === "image" || contentType === "svg") {
      const blob = new Blob([resp.bodyBytes], { type: resp.headers["content-type"] || "image/png" });
      const blobUrl = URL.createObjectURL(blob);
      $result.innerHTML = `<img src="${blobUrl}" style="max-width:100%">`;
    } else {
      // Display as text
      const highlighted = escapeHtml(resp.bodyText);
      $result.innerHTML = `<pre>${highlighted}</pre>`;
    }
  } catch (err) {
    $result.innerHTML = `<pre style="color:#d32f2f">错误: ${escapeHtml(err.toString())}</pre>`;
    log(`❌ ${err}`, "error");
  } finally {
    $loading.style.display = "none";
  }
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// ---------- Connect / Disconnect ----------
async function doConnect() {
  const ticket = $ticket.value.trim();
  if (!ticket) {
    log("⚠️ 请输入 ticket", "error");
    return;
  }

  // Save ticket for next visit
  localStorage.setItem("iroh-proxy-ticket", ticket);
  if (!window.location.hash) {
    history.replaceState(null, "", "#" + ticket);
  }

  $status.textContent = "连接中...";
  $status.className = "status connecting";
  $btnConnect.disabled = true;
  log("🔗 正在初始化 iroh 端点...");

  try {
    await init();
    client = await ProxyClient.new();
    log(`✅ iroh 端点已就绪: ${client.endpoint_id()}`, "success");

    // Test connection by fetching /
    connectedTicket = ticket;
    $status.textContent = "已连接";
    $status.className = "status connected";
    $browser.style.display = "block";
    // Enter fullscreen mode: hide header and setup
    document.querySelector("header").style.display = "none";
    document.getElementById("setup").style.display = "none";
    document.body.classList.add("fullscreen");
    log("✅ 连接成功，自动打开首页...", "success");
    // Auto-navigate to home page
    setTimeout(function() { navigate("/"); }, 300);
  } catch (err) {
    $status.textContent = "连接失败";
    $status.className = "status disconnected";
    $btnConnect.disabled = false;
    connectedTicket = null;
    log(`❌ 连接失败: ${err}`, "error");
  }
}

$btnConnect.onclick = doConnect;

$btnDisconnect.onclick = () => {
  client = null;
  connectedTicket = null;
  $status.textContent = "未连接";
  $status.className = "status disconnected";
  $browser.style.display = "none";
  $btnConnect.disabled = false;
  $result.innerHTML = "";
  // Restore UI chrome
  document.querySelector("header").style.display = "";
  document.getElementById("setup").style.display = "";
  document.body.classList.remove("fullscreen");
  log("🔌 已断开连接");
};

$btnGo.onclick = () => {
  const path = $urlInput.value.trim() || "/";
  navigate(path);
};

$urlInput.onkeydown = (e) => {
  if (e.key === "Enter") {
    $btnGo.click();
  }
};

// Pre-fill ticket: URL hash first (never sent to server),
// then localStorage (for return visits)
function getTicketFromHash() {
  var hash = window.location.hash.substring(1);
  if (!hash) return null;
  if (hash.indexOf("ticket=") === 0) {
    return hash.substring(7);
  }
  return hash;
}

var ticketFromHash = getTicketFromHash();
var savedTicket = localStorage.getItem("iroh-proxy-ticket");

if (ticketFromHash) {
  $ticket.value = ticketFromHash;
  localStorage.setItem("iroh-proxy-ticket", ticketFromHash);
  // Auto-connect immediately when ticket is in URL
  setTimeout(doConnect, 300);
} else if (savedTicket) {
  $ticket.value = savedTicket;
  log("💾 从本地存储加载 ticket，点击连接", "");
} else {
  log("📄 页面已加载，请粘贴 dumbpipe ticket 并点击连接");
}
