(() => {
  "use strict";
  const loginUrl = "../demo/index.html";
  const login = async () => {
    try {
      const valid = typeof window.NEXO_comprobarOperador === "function"
        && await window.NEXO_comprobarOperador();
      if (!valid) {
        window.location.replace(loginUrl);
        return;
      }
      document.documentElement.classList.remove("session-checking");
    } catch {
      window.location.replace(loginUrl);
    }
  };

  const logout = document.getElementById("logout");
  logout?.addEventListener("click", async () => {
    logout.disabled = true;
    try {
      await window.NEXO_cerrarSesion();
      window.location.replace(loginUrl);
    } catch {
      logout.disabled = false;
      const toast = document.getElementById("toast");
      if (toast) {
        toast.textContent = "No se pudo cerrar la sesión. Inténtalo otra vez.";
        toast.classList.add("show");
      }
    }
  });

  login();
})();
