import { corsHandler, validateApiKey } from "../middleware/auth.js";
import { mainStore } from "../config/shopify.js";

export default async function handler(req, res) {
  corsHandler(req, res, () => {});

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "DELETE")
    return res.status(405).json({ error: "Method not allowed" });

  try {
    validateApiKey(req, res, () => {});

    const { productId, mediaUrl, deleteAll } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        error: "Product ID is required",
      });
    }

    // Get existing metafields
    const metafieldsResponse = await mainStore.makeRequest(
      "GET",
      `/products/${productId}/metafields.json`
    );

    const existingMediaMetafield = metafieldsResponse.metafields.find(
      (mf) => mf.namespace === "custom" && mf.key === "media_url"
    );

    if (!existingMediaMetafield) {
      return res.status(404).json({
        success: false,
        error: "No media metafield found",
      });
    }

    let currentUrls = [];
    try {
      currentUrls = JSON.parse(existingMediaMetafield.value);
      if (!Array.isArray(currentUrls)) {
        currentUrls = [currentUrls];
      }
    } catch (error) {
      currentUrls = [existingMediaMetafield.value];
    }

    let updatedUrls;
    if (deleteAll) {
      updatedUrls = [];
    } else if (mediaUrl) {
      updatedUrls = currentUrls.filter((url) => url !== mediaUrl);
    } else {
      return res.status(400).json({
        success: false,
        error: "Either mediaUrl or deleteAll flag is required",
      });
    }

    const metafieldData = {
      metafield: {
        namespace: "custom",
        key: "media_url",
        value: JSON.stringify(updatedUrls),
        type: "multi_line_text_field",
      },
    };

    await mainStore.makeRequest(
      "PUT",
      `/products/${productId}/metafields/${existingMediaMetafield.id}.json`,
      metafieldData
    );

    res.json({
      success: true,
      message: deleteAll
        ? "All media deleted successfully"
        : "Media deleted successfully",
      remainingUrls: updatedUrls,
    });
  } catch (error) {
    console.error("Delete media error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
