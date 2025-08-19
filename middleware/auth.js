import crypto from "crypto";

export function validateApiKey(req, res, next) {
  const apiKey = req.headers["x-api-key"];
  const expectedKey = process.env.API_SECRET_KEY;

  if (!expectedKey) {
    console.error("API_SECRET_KEY environment variable is not set");
    return res.status(500).json({
      success: false,
      error: "Server configuration error",
    });
  }

  if (!apiKey || apiKey !== expectedKey) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized access - Invalid or missing API key",
    });
  }

  next();
}

// Remove corsHandler as we're using express cors middleware
export function corsHandler(req, res, next) {
  // This is now handled by express cors middleware
  // Keeping for backward compatibility but not needed
  next();
}
