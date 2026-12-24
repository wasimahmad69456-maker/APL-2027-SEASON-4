
(() => {
  const cfg = window.APL_CONFIG;
  const form = document.getElementById("registrationForm");
  const message = document.getElementById("message");
  const submitBtn = document.getElementById("submitBtn");
  const players = document.getElementById("players");

  const configured = cfg &&
    cfg.supabaseUrl?.startsWith("https://") &&
    cfg.supabaseAnonKey &&
    !cfg.supabaseAnonKey.includes("PASTE_");

  const db = configured
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey)
    : null;

  function status(text, type = "") {
    message.textContent = text;
    message.className = type;
  }

  async function loadPlayers() {
    if (!db) {
      players.textContent = "Supabase configuration pending.";
      return;
    }

    const { data, error } = await db
      .from("apl_public_participants")
      .select("full_name, area, playing_role")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      players.textContent = "Player list load nahi hui. Supabase SQL aur permissions check karein.";
      console.error(error);
      return;
    }

    players.replaceChildren();

    if (!data.length) {
      players.textContent = "Abhi koi approved player nahi hai.";
      return;
    }

    data.forEach(p => {
      const div = document.createElement("div");
      div.className = "player";

      const name = document.createElement("strong");
      name.textContent = p.full_name;

      const details = document.createElement("small");
      details.textContent = `${p.area} | ${p.playing_role}`;

      div.append(name, details);
      players.append(div);
    });
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (!db) {
      status("config.js mein Supabase URL aur publishable key set karein.", "error");
      return;
    }

    const f = new FormData(form);
    let phone = String(f.get("phone") || "").replace(/\D/g, "");

    if (phone.length === 10) phone = "+91" + phone;
    else if (phone.length === 12 && phone.startsWith("91")) phone = "+" + phone;

    if (!/^\+91\d{10}$/.test(phone)) {
      status("Valid 10-digit Indian mobile number daalein.", "error");
      return;
    }

    const payload = {
      full_name: String(f.get("full_name") || "").trim(),
      phone,
      area: String(f.get("area") || "").trim(),
      age: Number(f.get("age")),
      playing_role: String(f.get("playing_role") || "")
    };

    submitBtn.disabled = true;
    status("Registration submit ho raha hai…");

    try {
      const { data, error } = await db.functions.invoke("register", {
        body: payload
      });

      if (error) throw new Error("Registration server se connect nahi hua. Edge Function logs check karein.");
      if (!data?.ok) throw new Error(data?.error || "Registration failed.");

      form.reset();

      
if (data.email_sent) {
  status(
    `Registration successful! ID: ${data.registration_id}. Admin email notification sent.`,
    "success"
  );
} else {
  status(
    `Registration ID: ${data.registration_id}. Database save hua, lekin email nahi bheja gaya. Supabase aur Resend logs check karein.`,
    "error"
  );
}


      await loadPlayers();
    } catch (err) {
      console.error(err);
      status(err.message || "Error: browser Console aur Supabase logs check karein.", "error");
    } finally {
      submitBtn.disabled = false;
    }
  });

  document.getElementById("refreshBtn").addEventListener("click", loadPlayers);
  loadPlayers();
})();
