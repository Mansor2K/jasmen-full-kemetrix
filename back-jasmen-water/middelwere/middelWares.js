const cors = require("cors");
const mongoSanitize = require("express-mongo-sanitize");
const xss = require("xss-clean");
const express = require("express");
const bodyparser = require("body-parser");

const parseOrigins = () => {
  const raw = process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "";
  const fromEnv = raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  if (fromEnv.length) return fromEnv;

  if (process.env.NODE_ENV === "production") {
    console.warn(
      "CORS_ORIGINS / FRONTEND_URL not set — Socket.IO/CORS may block your frontend"
    );
    return [];
  }

  return ["http://localhost:5173", "http://localhost:3000"];
};

const applyMiddlewares = (app) => {
  const origins = parseOrigins();

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser clients (no Origin header) and configured frontends
        if (!origin || origins.includes("*") || origins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
      credentials: true,
    })
  );

  app.use(express.json({ limit: "100kb" }));
  app.use(bodyparser.json());
  app.use(mongoSanitize());
  app.use(xss());
};

module.exports = { applyMiddlewares, parseOrigins };
