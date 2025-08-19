// backend/api/delete-product-media.js

import express from "express";
import { mainStore } from "../config/shopify.js";

const router = express.Router();

router.delete("/", async (req, res) => {
  try {
    const { productId, imageId } = req.body;

    if (!productId || !imageId) {
      return res.status(400).json({
        success: false,
        error: "Product ID and Image ID are required",
      });
    }

    // Delete the product image
    await mainStore.makeRequest(
      "DELETE",
      `/products/${productId}/images/${imageId}.json`
    );

    res.json({
      success: true,
      message: "Product image deleted successfully",
    });
  } catch (error) {
    console.error("Delete product media error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
