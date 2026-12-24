
(() => {
  "use strict";

  const cfg = window.APL_CONFIG;

  const loginForm = document.getElementById("loginForm");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const loginMessage = document.getElementById("loginMessage");
  const adminRows = document.getElementById("adminRows");
  const loadBtn = document.getElementById("loadBtn");
  const logoutBtn = document.getElementById("logoutBtn");

  if (!loginForm || !emailInput || !passwordInput ||
      !loginMessage || !adminRows || !loadBtn || !logoutBtn) {
    console.error("Admin HTML IDs check karein.");
    return;
  }

  const ready =
    cfg &&
    typeof cfg.supabaseUrl === "string" &&
    cfg.supabaseUrl.startsWith("https://") &&
    typeof cfg.supabaseAnonKey === "string" &&
    cfg.supabaseAnonKey.length > 0 &&
    !cfg.supabaseAnonKey.includes("PASTE_");

  if (!ready || !window.supabase) {
    loginMessage.textContent =
      "Supabase configuration check karein.";
    return;
  }

  const db = window.supabase.createClient(
    cfg.supabaseUrl,
    cfg.supabaseAnonKey
  );

  function showMessage(message) {
    loginMessage.textContent = message;
  }

  async function authorized() {
    const { data: sessionData, error: sessionError } =
      await db.auth.getSession();

    if (sessionError || !sessionData.session) {
      return false;
    }

    const { data, error } = await db.rpc("is_apl_admin");

    if (error) {
      console.error("Admin authorization error:", error);
      return false;
    }

    return data === true;
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showMessage("Email aur password dono bharein.");
      return;
    }

    showMessage("Login ho raha hai...");

    try {
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        console.error("Supabase login error:", error);
        showMessage("Login failed: " + error.message);
        return;
      }

      if (!data.session) {
        showMessage("Login session nahi mila. Dobara try karein.");
        return;
      }

      const isAdmin = await authorized();

      if (!isAdmin) {
        await db.auth.signOut();
        showMessage(
          "Access denied: ye account authorized admin nahi hai."
        );
        return;
      }

      showMessage("Login successful. Load Registrations dabayein.");
    } catch (err) {
      console.error("Login exception:", err);
      showMessage("Login error: " + (err.message || "Unknown error"));
    }
  });

  logoutBtn.addEventListener("click", async () => {
    try {
      const { error } = await db.auth.signOut();

      if (error) {
        console.error("Logout error:", error);
        showMessage("Logout nahi hua. Dobara try karein.");
        return;
      }

      adminRows.replaceChildren();
      showMessage("Logged out.");
    } catch (err) {
      console.error("Logout exception:", err);
      showMessage("Logout error aaya.");
    }
  });

  loadBtn.addEventListener("click", async () => {
    adminRows.replaceChildren();

    try {
      if (!(await authorized())) {
        adminRows.textContent =
          "Pehle authorized admin login karein.";
        return;
      }

      adminRows.textContent = "Registrations load ho rahe hain...";

      const { data, error } = await db
        .from("apl_registrations")
        .select(
          "id,full_name,phone,area,age,playing_role,status,created_at"
        )
        .order("created_at", { ascending: false })
        .limit(300);

      if (error) {
        console.error("Registration load error:", error);
        adminRows.textContent =
          "Registrations load nahi hue. Database permissions check karein.";
        return;
      }

      adminRows.replaceChildren();

      if (!data || data.length === 0) {
        adminRows.textContent = "Abhi koi registration nahi hai.";
        return;
      }

      data.forEach((p) => {
        const card = document.createElement("div");
        card.className = "player";

        const title = document.createElement("strong");
        title.textContent = `${p.full_name} — ${p.status}`;

        const details = document.createElement("small");
        details.textContent =
          `${p.phone} | ${p.area} | Age ${p.age} | ${p.playing_role}`;

        card.append(title, document.createElement("br"), details);

        ["approved", "rejected", "pending"].forEach((status) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "secondary";
          button.style.margin = "8px 5px 0 0";
          button.textContent = status;

          button.addEventListener("click", async () => {
            button.disabled = true;

            try {
              if (!(await authorized())) {
                alert("Admin session invalid. Login again.");
                return;
              }

              const { error: updateError } = await db
                .from("apl_registrations")
                .update({ status })
                .eq("id", p.id);

              if (updateError) {
                console.error("Status update error:", updateError);
                alert("Status update failed. Database policies check karein.");
                return;
              }

              showMessage(`Player status updated: ${status}`);
              loadBtn.click();
            } catch (err) {
              console.error("Status update exception:", err);
              alert("Status update karte waqt error aaya.");
            } finally {
              button.disabled = false;
            }
          });

          card.appendChild(button);
        });

        adminRows.appendChild(card);
      });
    } catch (err) {
      console.error("Load registrations exception:", err);
      adminRows.textContent = "Registrations load karte waqt error aaya.";
    }
  });
})();
