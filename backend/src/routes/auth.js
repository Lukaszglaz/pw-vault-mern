const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

// --- ZADANIE 4: Mechanizm blokady ---
const loginAttempts = {}; // Obiekt przechowujący próby w pamięci RAM serwera

router.post("/register", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password)
    return res.status(400).json({ error: "Email i hasło są wymagane" });

  const exists = await User.findOne({ email });
  if (exists) return res.status(409).json({ error: "Użytkownik już istnieje" });

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ email, passwordHash });
  return res.json({ id: user._id, email: user.email });
});

router.post("/login", async (req, res) => {
  const { email, password, twoFactorCode } = req.body || {};

  // 1. Sprawdź czy użytkownik jest aktualnie zablokowany
  const now = Date.now();
  if (loginAttempts[email] && loginAttempts[email].lockUntil > now) {
    return res
      .status(429)
      .json({ error: "Zbyt wiele prób. Spróbuj za minutę." });
  }

  const user = await User.findOne({ email });

  // Funkcja pomocnicza do zliczania błędów
  const registerFailure = (email) => {
    if (!loginAttempts[email]) {
      loginAttempts[email] = { count: 0, lockUntil: 0 };
    }
    loginAttempts[email].count += 1;

    if (loginAttempts[email].count >= 5) {
      loginAttempts[email].lockUntil = Date.now() + 60000; // Blokada na 60 sekund
      loginAttempts[email].count = 0; // Reset licznika po nałożeniu blokady
    }
  };

  // 2. Weryfikacja użytkownika i hasła
  if (!user) {
    registerFailure(email);
    return res.status(401).json({ error: "Błędne dane logowania" });
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    registerFailure(email);
    return res.status(401).json({ error: "Błędne dane logowania" });
  }

  // 3. ZADANIE 2: Weryfikacja 2FA
  if (twoFactorCode !== "123456") {
    registerFailure(email);
    return res.status(401).json({ error: "Nieprawidłowy kod 2FA" });
  }

  // Jeśli wszystko OK - czyścimy licznik prób
  delete loginAttempts[email];

  const token = jwt.sign({}, process.env.JWT_SECRET, {
    subject: String(user._id),
    expiresIn: "2h",
  });

  return res.json({ token });
});

module.exports = router;
