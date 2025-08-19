import { corsHandler, validateApiKey } from "../middleware/auth.js";
import { mainStore } from "../config/shopify.js";

export default async function handler(req, res) {
  corsHandler(req, res, () => {});

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "PUT")
    return res.status(405).json({ error: "Method not allowed" });

  try {
    validateApiKey(req, res, () => {});

    const { variantUpdates } = req.body;

    if (!Array.isArray(variantUpdates)) {
      return res.status(400).json({
        success: false,
        error: "Variant updates must be an array",
      });
    }

    const results = [];

    for (const update of variantUpdates) {
      try {
        const { variantId, imageUrl } = update;

        // Get existing variant metafields
        const metafieldsResponse = await mainStore.makeRequest(
          "GET",
          `/variants/${variantId}/metafields.json`
        );

        const existingImageMetafield = metafieldsResponse.metafields.find(
          (mf) => mf.namespace === "custom" && mf.key === "variant_image"
        );

        let result;
        let action;

        if (!imageUrl || imageUrl.trim() === "") {
          // Delete metafield if URL is empty
          if (existingImageMetafield) {
            await mainStore.makeRequest(
              "DELETE",
              `/variants/${variantId}/metafields/${existingImageMetafield.id}.json`
            );
            action = "deleted";
            result = { message: "Variant image removed" };
          } else {
            action = "no_change";
            result = { message: "No image to remove" };
          }
        } else {
          // Update or create metafield
          const metafieldData = {
            metafield: {
              namespace: "custom",
              key: "variant_image",
              value: imageUrl,
              type: "single_line_text_field",
            },
          };

          if (existingImageMetafield) {
            result = await mainStore.makeRequest(
              "PUT",
              `/variants/${variantId}/metafields/${existingImageMetafield.id}.json`,
              metafieldData
            );
            action = "updated";
          } else {
            result = await mainStore.makeRequest(
              "POST",
              `/variants/${variantId}/metafields.json`,
              metafieldData
            );
            action = "created";
          }
        }

        results.push({
          variantId,
          success: true,
          action,
          metafield: result.metafield || null,
        });
      } catch (error) {
        console.error(`Error updating variant ${update.variantId}:`, error);
        results.push({
          variantId: update.variantId,
          success: false,
          error: error.message,
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.filter((r) => !r.success).length;

    res.json({
      success: failureCount === 0,
      results,
      summary: {
        total: variantUpdates.length,
        successful: successCount,
        failed: failureCount,
      },
      message: `Bulk update completed: ${successCount} successful, ${failureCount} failed`,
    });
  } catch (error) {
    console.error("Update variants error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
