
import { useState } from "react";
import { AudioLines, Eye, EyeOff, ArrowRight } from "lucide-react";
import { loginUser, registerUser } from "../services/auth";
import "./AuthPage.css";

export default function AuthPage({ onAuthenticated }) {
  const [loading, setLoading] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  
async function handleSubmit(event) {
  event.preventDefault();
  setError("");
  setSuccess("");

  if (isRegister && name.trim().length < 2) {
    setError("Please enter your name.");
    return;
  }

  if (!email.trim() || !password) {
    setError("Please enter your email and password.");
    return;
  }

  if (password.length < 8) {
    setError("Password must contain at least 8 characters.");
    return;
  }

  setLoading(true);

  try {
    if (isRegister) {
      const result = await registerUser({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      if (!result.user) {
        throw new Error("The server returned an invalid registration response.");
      }

      // Registration does not log the user in. Switch to the login form.
      setIsRegister(false);
      setName("");
      setPassword("");
      setSuccess("Account created successfully! Please sign in.");
      return;
    }

    const result = await loginUser({
      email: email.trim(),
      password,
    });

    if (!result.token || !result.user) {
      throw new Error("The server returned an invalid login response.");
    }

    localStorage.setItem("proxispeak_token", result.token);
    localStorage.setItem("proxispeak_user", JSON.stringify(result.user));
    onAuthenticated();
  } catch (err) {
    setError(err.message || "Unable to connect to the server.");
  } finally {
    setLoading(false);
  }
}


  return (
    <main className="auth-page">
      <section className="auth-brand">
        <div className="auth-logo"><AudioLines size={27} /></div>
        <h1>ProxiSpeak</h1>
        <p className="auth-tagline">
          Your team's space, wherever you are.
        </p>

        <div className="auth-art">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="auth-center"><AudioLines size={48} /></div>
          <span className="auth-avatar avatar-one">A</span>
          <span className="auth-avatar avatar-two">S</span>
          <span className="auth-avatar avatar-three">D</span>
        </div>

        <p className="auth-caption">
          Feel closer. Work better. Stay connected.
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-form-wrap">
          <p className="auth-eyebrow">
            YOUR VIRTUAL WORKSPACE
          </p>
          <h2>{isRegister ? "Create your account" : "Welcome back"}</h2>
          <p className="auth-subtitle">
            {isRegister
              ? "Join your team on ProxiSpeak."
              : "Sign in to return to your virtual office."}
          </p>

          <form onSubmit={handleSubmit}>
            {isRegister && (
              <label>
                Full name
                <input
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </label>

            <label>
              Password
              <div className="password-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {isRegister && (
                <small>Use at least 8 characters.</small>
              )}
            </label>

            {error && <p className="auth-error" role="alert">{error}</p>}
            {success && <p className="auth-success" role="status">{success}</p>}

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? "Please wait..." : isRegister ? "Create account" : "Sign in"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister
              ? "Already have an account?"
              : "New to ProxiSpeak?"}
            {" "}
            <button
              type="button"
              onClick={() => {
                setIsRegister((v) => !v);
                setError("");
                setSuccess("");
              }}
            >
              {isRegister ? "Sign in" : "Create an account"}
            </button>
          </p>

          <p className="auth-legal">
            © 2026 ProxiSpeak · Better collaboration starts here.
          </p>
        </div>
      </section>
    </main>
  );
}
