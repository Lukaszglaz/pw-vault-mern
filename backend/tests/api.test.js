const request = require("supertest");
const app = require("../server");
const mongoose = require("mongoose");

jest.setTimeout(15000);

describe("Finalny Test Systemu Bezpieczeństwa (Na 6.0)", () => {
  // Opcjonalnie: Połącz się z bazą przed testami, jeśli connectDb nie odpala się w trybie test
  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(
        process.env.MONGO_URI || "mongodb://localhost:27017/vault",
      );
    }
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  it("ZADANIE 2: Powinien odrzucić logowanie z błędnym kodem 2FA", async () => {
    // Zmiana ścieżki na /api/auth/login (zgodnie z server.js)
    const res = await request(app).post("/api/auth/login").send({
      email: "test@example.com",
      password: "password123",
      twoFactorCode: "wrong_code",
    });
    expect(res.statusCode).toBe(401);
    expect(res.body.error || res.body.message || res.text).toMatch(/2FA|code/i);
  });

  it("ZADANIE 4: Powinien zablokować użytkownika po 5 błędnych próbach", async () => {
    const email = `brute${Date.now()}@test.com`;

    for (let i = 0; i < 5; i++) {
      await request(app)
        .post("/api/auth/login")
        .send({ email, password: "wrong" });
    }

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email, password: "any" });

    // Sprawdzamy czy backend rzuca 429
    expect(res.statusCode).toBe(429);
  });

  it("ZADANIE 5: Powinien odrzucić dostęp do /api/vault bez autoryzacji", async () => {
    const res = await request(app).get("/api/vault");
    expect(res.statusCode).toBe(401);
  });
});
