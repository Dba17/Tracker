
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Pool } = pg;

const app = express();

app.use(cors());
app.use(express.json());

// Connect to Neon PostgreSQL
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Test database connection
db.query("SELECT NOW()")
  .then(() => {
    console.log("Neon database connected successfully!");
  })
  .catch((error) => {
    console.error("Database connection error:", error.message);
  });

// Home route
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "PhoneTrack API is running!",
  });
});

// Save location
app.post("/location", async (req, res) => {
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

    console.log("Location saved:", result.rows[0]);

    res.status(201).json({
      success: true,
      message: "Location saved successfully!",
      location: result.rows[0],
    });

  } catch (error) {
    console.error("Registration error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to save location.",
    });
  }
});

// Get location history

app.get("/locations", async (req, res) => {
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



const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`PhoneTrack API running on http://localhost:${PORT}`);
});
