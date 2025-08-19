import express from "express";
import { mainStore } from "../config/shopify.js";

const router = express.Router();

router.get("/:productId", async (req, res) => {
  try {
    const { productId } = req.params;

    if (!productId) {
      return res.status(400).json({
        success: false,
        error: "Product ID is required",
      });
    }

    // Get product from main store
    const productResponse = await mainStore.makeRequest(
      "GET",
      `/products/${productId}.json`
    );

    // Get product images
    const productImages = await mainStore.makeRequest(
      "GET",
      `/products/${productId}/images.json`
    );

    // Get metafields
    const metafieldsResponse = await mainStore.makeRequest(
      "GET",
      `/products/${productId}/metafields.json`
    );

    // Get variants with metafields
    const variantsWithMetafields = await Promise.all(
      productResponse.product.variants.map(async (variant) => {
        try {
          const variantMetafields = await mainStore.makeRequest(
            "GET",
            `/variants/${variant.id}/metafields.json`
          );
          return {
            ...variant,
            metafields: variantMetafields.metafields,
          };
        } catch (error) {
          return {
            ...variant,
            metafields: [],
          };
        }
      })
    );

    res.json({
      success: true,
      product: {
        ...productResponse.product,
        images: productImages.images || [],
        metafields: metafieldsResponse.metafields,
        variants: variantsWithMetafields,
      },
    });
  } catch (error) {
    console.error("Get product error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
