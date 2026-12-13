(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);

  let on = false,
    q = 0;
  const queueCount = $("#q"),
    net = $("#net"),
    door = $("#door-state"),
    log = $("#jlog"),
    res = $("#jres"),
    jdb = $("#jdb");
  const add = (t) => {
    const li = document.createElement("li");
    li.textContent = t;
    log.prepend(li);
    while (log.children.length > 4) log.lastChild.remove();
  };
  let dbPromise = null;
  const loadScript = (src) =>
    new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = ok;
      s.onerror = no;
      document.head.append(s);
    });
  function warmSqlite() {
    if (dbPromise) return dbPromise;
    jdb.textContent = "Loading SQLite…";
    dbPromise = (async () => {
      await loadScript("/js/vendor/sql-wasm.js");
      const SQL = await window.initSqlJs({ locateFile: (f) => "/js/vendor/" + f });
      const db = new SQL.Database();
      db.run(
        "CREATE TABLE members(id TEXT PRIMARY KEY, reg_no TEXT NOT NULL, enrollment_id INTEGER NOT NULL, tier TEXT NOT NULL, valid_until INTEGER NOT NULL);" +
          "CREATE TABLE sync_outbox(id INTEGER PRIMARY KEY AUTOINCREMENT, entity_type TEXT NOT NULL, payload TEXT NOT NULL, created_at INTEGER NOT NULL);",
      );
      db.run("BEGIN");
      const ins = db.prepare("INSERT INTO members VALUES (?,?,?,?,?)");
      const now = Date.now();
      for (let i = 1; i <= 1405; i++) {
        const reg = "JF-" + String(i).padStart(4, "0");
        const isExpired = i === 77;
        const tier = i % 10 === 0 ? "staff" : i % 3 === 0 ? "annual" : "monthly";
        ins.run(["m_" + i, reg, i, tier, isExpired ? now - 864e5 : now + 864e5 * 30]);
      }
      ins.free();
      db.run("COMMIT");
      const ver = db.exec("SELECT sqlite_version()")[0].values[0][0];
      jdb.textContent = `SQLite ${ver} in your browser · 1,405 sample records`;
      return db;
    })().catch((err) => {
      dbPromise = null;
      jdb.textContent = "Couldn’t load SQLite. Reconnect and try another scan.";
      throw err;
    });
    return dbPromise;
  }
  const SCANS = [
    [42, "JF-0042 (annual)"],
    [10, "JF-0010 (staff)"],
    [77, "JF-0077 (expired)"],
    [9999, "unknown biometric slot"],
  ];
  let scanN = 0;
  net.onclick = async () => {
    on = !on;
    net.setAttribute("aria-pressed", on);
    net.textContent = on ? "online" : "offline";
    if (on && q) {
      try {
        const db = await warmSqlite();
        if (!on || !q) return;
        const n = q;
        db.run("DELETE FROM sync_outbox");
        q = 0;
        queueCount.textContent = q;
        res.textContent = `${n} queued check-in${n === 1 ? "" : "s"} synced (simulated).`;
        add(res.textContent);
      } catch {
        res.textContent = "Couldn’t clear the queue. Try reconnecting again.";
      }
    }
  };
  $("#fp").onclick = async () => {
    let db;
    try {
      db = await warmSqlite();
    } catch {
      res.textContent = "Scan unavailable until SQLite loads.";
      return;
    }
    const [enrollmentId, label] = SCANS[scanN++ % SCANS.length];
    const t0 = performance.now();
    const st = db.prepare("SELECT reg_no, tier, valid_until > ? AS ok FROM members WHERE enrollment_id = ?");
    st.bind([Date.now(), enrollmentId]);
    const row = st.step() ? st.getAsObject() : null;
    st.free();
    const ms = (performance.now() - t0).toFixed(2);
    const allowed = Boolean(row && row.ok);
    door.textContent = allowed ? "opened" : "locked";
    door.dataset.open = allowed;
    let verdict = "Door opened";
    if (!row) verdict = "Denied: unknown fingerprint";
    else if (!row.ok) verdict = "Denied: expired membership";

    if (!on) {
      db.run("INSERT INTO sync_outbox(entity_type, payload, created_at) VALUES (?,?,?)", [
        "AttendanceRecord",
        JSON.stringify({ enrollmentId, status: allowed ? "granted" : "denied" }),
        Date.now(),
      ]);
      q = db.exec("SELECT COUNT(*) FROM sync_outbox")[0].values[0][0];
      queueCount.textContent = q;
    }

    const delivery = on ? "synced (simulated)" : "saved in the local queue";
    res.textContent = `${verdict} · ${delivery}`;
    add(`${label} · SQLite lookup ${ms} ms`);
  };
})();
