(() => {
  "use strict";
  const F = window.F;
  const $ = (selector) => document.querySelector(selector);

  /* =========================================================
     june terminal: real RTT, real status (or an honest "unavailable")
     ========================================================= */
  const jt = $("#jt"),
    ji = $("#ji");
  const JUNE_CMDS = ["/ping", "/status", "/remind", "/watch", "/sanitize", "/help"];
  const juneHistory = [];
  let juneHistIdx = -1;
  const out = (t, c) => {
    const d = document.createElement("div");
    d.textContent = t;
    if (c) d.className = "c";
    jt.append(d);
    jt.scrollTop = 1e9;
  };
  async function run(c) {
    out("> " + c, 1);
    if (!juneHistory.length || juneHistory[juneHistory.length - 1] !== c) juneHistory.push(c);
    juneHistIdx = juneHistory.length;
    const m = c.match(/^\/remind (\d+)s (.+)/);
    if (m) {
      const s = Math.min(+m[1], 3600);
      out(`browser reminder set for ${s}s`);
      setTimeout(() => out("⏰ " + m[2], 1), s * 1e3);
    } else if (c === "/ping") {
      const t0 = performance.now();
      try {
        await fetch(F.API + "/ping", { cache: "no-store" });
        out(`pong · edge round trip ${Math.round(performance.now() - t0)}ms`);
      } catch {
        out("no pong. can't reach the edge worker from here.");
      }
    } else if (c === "/status") {
      out("querying status feed…");
      const r = await F.api("/status", "status", 4000);
      const d = r && r.data;
      if (!d || d.state === "unknown" || (d.status === "error" && !d.discord)) {
        out("status feed unavailable right now.");
      } else {
        const parts = [];
        const sh = d.runtime && d.runtime.shardIds ? d.runtime.shardIds.join(",") : d.shard ?? "0";
        parts.push(`shard ${sh} (${d.status || d.state || "operational"})`);
        const ping = d.discord && d.discord.gatewayPingMs != null ? d.discord.gatewayPingMs : d.heartbeatMs;
        if (ping != null) parts.push(`gateway ${ping}ms`);
        const dbLat = d.database && d.database.latencyMs != null ? d.database.latencyMs : null;
        if (dbLat != null) parts.push(`sqlite ${dbLat}ms`);
        const up = d.uptimeSeconds != null ? d.uptimeSeconds : d.uptimeSec;
        if (up != null) parts.push(`uptime ${F.uptime(up)}`);
        out(parts.join(" · ") + (r.cached ? ` · cached ${F.ago(r.at)}` : ""));
      }
    } else if (c.startsWith("/watch")) {
      out("sentinel: non-blocking tls, dns a/aaaa, and sha-256 drift detection with socket ip pinning");
    } else if (c.startsWith("/sanitize")) {
      out("sanitizer: strips utm tracking params, neutralizes discord mass mentions, and clears exif tags");
    } else if (c === "/help") {
      out("/ping  /status  /remind <n>s <text>  /watch  /sanitize");
    } else {
      out("unknown command. try /help");
    }
  }
  ji.onkeydown = (e) => {
    if (e.key === "Enter" && ji.value.trim()) {
      run(ji.value.trim());
      ji.value = "";
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (juneHistory.length && juneHistIdx > 0) ji.value = juneHistory[--juneHistIdx];
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (juneHistIdx < juneHistory.length - 1) ji.value = juneHistory[++juneHistIdx];
      else {
        juneHistIdx = juneHistory.length;
        ji.value = "";
      }
    } else if (e.key === "ArrowRight" && ji.selectionStart === ji.value.length && ji.selectionEnd === ji.value.length) {
      const val = ji.value.trim();
      const match = val && JUNE_CMDS.find((cmd) => cmd.startsWith(val) && cmd !== val);
      if (match) ji.value = match + (match === "/remind" ? " 5s " : "");
    }
  };
})();
