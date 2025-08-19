import express from "express";
import { mainStore } from "../config/shopify.js";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { productHandle, mediaUrls } = req.body;

    if (!productHandle || !Array.isArray(mediaUrls)) {
      return res.status(400).json({
        success: false,
        error: "Product handle and media URLs are required",
      });
    }

    console.log(`Exporting media to main store product: ${productHandle}`);

    // Get product by handle from main store
    const productResponse = await mainStore.makeRequest(
      "GET",
      `/products.json?handle=${productHandle}&limit=1`
    );

    if (!productResponse.products || productResponse.products.length === 0) {
      return res.status(404).json({
        success: false,
        error: "Product not found in main store",
      });
    }

    const product = productResponse.products[0];
    const productId = product.id;

    // Get existing metafields
    const metafieldsResponse = await mainStore.makeRequest(
      "GET",
      `/products/${productId}/metafields.json`
    );

    const existingMediaMetafield = metafieldsResponse.metafields.find(
      (mf) => mf.namespace === "custom" && mf.key === "media_url"
    );

    // Prepare metafield data
    const metafieldData = {
      metafield: {
        namespace: "custom",
        key: "media_url",
        value: JSON.stringify(mediaUrls),
        type: "multi_line_text_field",
      },
    };

    let result;
    if (existingMediaMetafield) {
      // Update existing metafield
      result = await mainStore.makeRequest(
        "PUT",
        `/products/${productId}/metafields/${existingMediaMetafield.id}.json`,
        metafieldData
      );
    } else {
      // Create new metafield
      result = await mainStore.makeRequest(
        "POST",
        `/products/${productId}/metafields.json`,
        metafieldData
      );
    }

    // Get updated product with metafields and images
    const updatedMetafields = await mainStore.makeRequest(
      "GET",
      `/products/${productId}/metafields.json`
    );

    // Get product images
    const productImages = await mainStore.makeRequest(
      "GET",
      `/products/${productId}/images.json`
    );

    // Get variants with metafields
    const variantsWithMetafields = await Promise.all(
      product.variants.map(async (variant) => {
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
      message: "Media URLs exported successfully",
      product: {
        ...product,
        variants: variantsWithMetafields,
        metafields: updatedMetafields.metafields,
        images: productImages.images || [],
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
