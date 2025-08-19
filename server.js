import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import { validateApiKey } from "./middleware/auth.js";
import searchProducts from "./api/search-products.js";
import exportMedia from "./api/export-media.js";
import updateThumbnails from "./api/update-thumbnails.js";
import updateVariants from "./api/update-variants.js";
import deleteMedia from "./api/delete-media.js";
import deleteProductMedia from "./api/delete-product-media.js";
import getProduct from "./api/get-product.js";
// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// CORS configuration
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",")
    : "*",
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-API-Key"],
  credentials: true,
};

// Security middleware
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false,
  })
);
app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: {
    success: false,
    error: "Too many requests from this IP, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/", limiter);

// Body parsing middleware
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Health check endpoint
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Shopify Media Exporter API is running",
    version: "1.0.0",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "healthy",
    timestamp: new Date().toISOString(),
  });
});

// API routes with authentication
app.use("/api/search-products", validateApiKey, searchProducts);
app.use("/api/export-media", validateApiKey, exportMedia);
app.use("/api/update-thumbnails", validateApiKey, updateThumbnails);
app.use("/api/update-variants", validateApiKey, updateVariants);
app.use("/api/delete-media", validateApiKey, deleteMedia);
app.use("/api/delete-product-media", validateApiKey, deleteProductMedia);
app.use("/api/products", validateApiKey, getProduct);
// Error handling middleware
app.use((error, req, res, next) => {
  console.error("Error:", error);
  res.status(500).json({
    success: false,
    error:
      process.env.NODE_ENV === "development"
        ? error.message
        : "Internal server error",
  });
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    error: "Route not found",
  });
});

// Start the server (only if not in Vercel environment)
if (process.env.NODE_ENV !== "production" || !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;
