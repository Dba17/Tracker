
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pg from "pg";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

dotenv.config();

const { Pool } = pg;

const app = express();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing.");
}

if (!process.env.OWNER_PASSWORD_HASH || !process.env.JWT_SECRET) {
  throw new Error("Authentication environment variables are missing.");
}

app.use(cors());
app.use(express.json());

const db = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "owner") {
      return res.status(403).json({
        success: false,
        message: "Access denied.",
      });
    }

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token. Please log in again.",
    });
  }
};

// Home route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "PhoneTrack API is running!",
  });
});

// Login route
app.post("/login", async (req, res) => {
  try {
    const { password } = req.body;

    if (typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "Password is required.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      process.env.OWNER_PASSWORD_HASH
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password.",
      });
    }

    const token = jwt.sign(
      { role: "owner" },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.json({
      success: true,
      message: "Login successful!",
      token,
    });
  } catch (error) {
    console.error("Login error:", error.message);

    res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
});

// Save location - protected
app.post("/location", authenticateToken, async (req, res) => {
  try {
    const { latitude, longitude, accuracy } = req.body;

    if (
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180 ||
      (accuracy !== undefined &&
        (typeof accuracy !== "number" || accuracy < 0))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid location coordinates.",
      });
    }

    const result = await db.query(
      `INSERT INTO location_history
       (latitude, longitude, accuracy)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [latitude, longitude, accuracy ?? null]
    );

    res.status(201).json({
      success: true,
      message: "Location saved successfully!",
      location: result.rows[0],
    });
  } catch (error) {
    console.error("Location save error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to save location.",
    });
  }
});

// Get location history - protected
app.get("/locations", authenticateToken, async (req, res) => {
  try {
    const { date } = req.query;

    let result;

    if (date) {
      result = await db.query(
        `SELECT *
         FROM location_history
         WHERE recorded_at >= $1::date
         AND recorded_at < ($1::date + INTERVAL '1 day')
         ORDER BY recorded_at DESC`,
        [date]
      );
    } else {
      result = await db.query(
        `SELECT *
         FROM location_history
         ORDER BY recorded_at DESC`
      );
    }

    res.json({
      success: true,
      locations: result.rows,
    });
  } catch (error) {
    console.error("History error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve location history.",
    });
  }
});

// Local development only
if (process.env.NODE_ENV !== "production") {
  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`PhoneTrack API running on http://localhost:${PORT}`);
  });
}

export default app;
