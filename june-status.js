(() => {
  const API = "https://api.4ofl.dev";
  const F = window.F = {API};
  const $ = (selector, root = document) => root.querySelector(selector);
  F.api = async (path, key, timeout = 4000) => {
    try {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), timeout);
      let r;
      try {
        const pCtrl = new AbortController();
        const pt = setTimeout(() => pCtrl.abort(), 600);
        r = await fetch(API + path, { signal: pCtrl.signal });
        clearTimeout(pt);
        if (!r.ok) throw 0;
      } catch {
        r = await fetch("https://worker-round-credit-5733.abyperhaps.workers.dev" + path, { signal: c.signal });
        if (!r.ok) throw 0;
      }
      clearTimeout(t);
      const data = await r.json();
      try {
        localStorage.setItem("c:" + key, JSON.stringify({ at: Date.now(), data }));
      } catch {}
      return { data, at: Date.now(), cached: false };
    } catch {
      try {
        const o = JSON.parse(localStorage.getItem("c:" + key));
        if (o && o.data) return { ...o, cached: true };
      } catch {}
      return null;
    }
  };
  F.ago = (ms) => {
    const m = (Date.now() - ms) / 6e4;
    return m < 1 ? "just now" : m < 60 ? `${m | 0}m ago` : m < 1440 ? `${(m / 60) | 0}h ago` : `${(m / 1440) | 0}d ago`;
  };
  F.uptime = (sec) =>
    `${(sec / 86400) | 0}d ${((sec % 86400) / 3600) | 0}h ${((sec % 3600) / 60) | 0}m`;
  /* ---------- live project telemetry ---------- */
  const mEl = $("#metrics");
  const caseServers = $("#juneCaseServers");
  if (caseServers) {
    const set = (k, v) => {
      const e = mEl && $(`[data-m="${k}"]`, mEl);
      if (e) e.textContent = v;
    };
    const note = $("#metricsNote");
    const api = window.JUNE_STATS_API || "/status";
    F.api(api, "status").then((r) => {
      const d = r && r.data;
      if (!d || d.state === "unknown" || (d.status === "error" && !d.discord)) {
        ["state", "shard", "hb", "up"].forEach((k) => set(k, "n/a"));
        if (note) note.textContent = "status feed unavailable right now.";
        return;
      }
      const st = d.status || d.state || (d.discord && d.discord.connected ? "operational" : "n/a");
      const sh = d.runtime && d.runtime.shardIds ? d.runtime.shardIds.join(",") : d.shard != null ? d.shard : "0";
      const ping = d.discord && d.discord.gatewayPingMs != null ? d.discord.gatewayPingMs : d.heartbeatMs;
      const up = d.uptimeSeconds != null ? d.uptimeSeconds : d.uptimeSec;

      set("state", st);
      set("shard", "shard " + sh);
      set("hb", ping != null ? ping + " ms" : "n/a");
      set("up", up != null ? F.uptime(up) : "n/a");
      if (note) note.textContent = r.cached ? `last seen ${F.ago(r.at)} (cached, you may be offline).` : "live from the status feed.";

      const servers = d.servers != null || d.guilds != null ? String(d.servers ?? d.guilds) : null;
      const commands = d.commands != null || d.commandsRun != null ? String(d.commands ?? d.commandsRun) : null;
      const uptimePct = d.uptime != null || d.uptimePct != null ? String(d.uptime ?? d.uptimePct) : null;

      const elCS = $("#juneCaseServers");
      const elCC = $("#juneCaseCommands");
      const elCU = $("#juneCaseUptime");
      if (elCS && servers !== null) elCS.textContent = servers;
      if (elCC && commands !== null) elCC.textContent = commands;
      if (elCU && uptimePct !== null) elCU.textContent = uptimePct;
    });
  }
})();
