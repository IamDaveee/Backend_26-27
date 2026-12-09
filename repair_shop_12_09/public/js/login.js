/*
 * Login page.
 * Sends credentials to the backend and redirects according to the returned role.
 * This prototype stores basic user details in localStorage (no sessions or tokens).
 */
(() => {
    const form = document.getElementById("loginForm");
    const message = document.getElementById("loginMessage");
    const button = document.getElementById("loginButton");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        if (!form.reportValidity()) return;

        const adatok = new FormData(e.target);
        const formData = Object.fromEntries(adatok);

        message.textContent = "";
        button.disabled = true;
        button.querySelector("span").textContent = "Signing in...";

        try {
            const response = await fetch("/api/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (!response.ok) {
                message.textContent = data.error || "Login failed.";
                message.className = "form-message error";
                return;
            }

            // Store only public user details, never the password or password hash.
            localStorage.setItem("user", JSON.stringify(data.user));

            if (data.user.role === "customer") {
                window.location.href = "/customer.html";
            } else if (data.user.role === "mechanic") {
                window.location.href = "/mechanic.html";
            } else if (data.user.role === "admin") {
                window.location.href = "/admin.html";
            } else {
                message.textContent = "Unknown user role.";
                message.className = "form-message error";
                localStorage.removeItem("user");
            }
        } catch (error) {
            console.error("Login error:", error);
            message.textContent = "Could not connect to the server. Check whether the backend is running.";
            message.className = "form-message error";
        } finally {
            button.disabled = false;
            button.querySelector("span").textContent = "Sign in";
        }
    });
})();
