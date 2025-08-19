import express from "express";
import { mainStore } from "../config/shopify.js";

const router = express.Router();

router.put("/", async (req, res) => {
  try {
    const { productId, thumbnailUrls } = req.body;

    if (!productId || !Array.isArray(thumbnailUrls)) {
      return res.status(400).json({
        success: false,
        error: "Product ID and thumbnail URLs are required",
      });
    }

    // Filter valid URLs
    const validUrls = thumbnailUrls.filter((url) => url && url.trim() !== "");

    // Get existing metafields
    const metafieldsResponse = await mainStore.makeRequest(
      "GET",
      `/products/${productId}/metafields.json`
    );

    const existingThumbnailMetafield = metafieldsResponse.metafields.find(
      (mf) => mf.namespace === "custom" && mf.key === "thumbnail_images"
    );

    const metafieldData = {
      metafield: {
        namespace: "custom",
        key: "thumbnail_images",
        value: JSON.stringify(validUrls),
        type: "multi_line_text_field",
      },
    };

    let result;
    if (existingThumbnailMetafield) {
      result = await mainStore.makeRequest(
        "PUT",
        `/products/${productId}/metafields/${existingThumbnailMetafield.id}.json`,
        metafieldData
      );
    } else {
      result = await mainStore.makeRequest(
        "POST",
        `/products/${productId}/metafields.json`,
        metafieldData
      );
    }

    res.json({
      success: true,
      message: "Thumbnail images updated successfully",
      metafield: result.metafield,
    });
  } catch (error) {
    console.error("Update thumbnails error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
