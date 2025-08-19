import express from "express";
import { externalStore } from "../config/shopify.js";

const router = express.Router();

// Handle GET request for searching products
router.get("/", async (req, res) => {
  try {
    const { query } = req.query;

    if (!query) {
      return res.status(400).json({
        success: false,
        error: "Search query is required",
      });
    }

    console.log(`Searching external store for: ${query}`);

    // Search products in external store
    const searchResponse = await externalStore.makeRequest(
      "GET",
      `/products.json?title=${encodeURIComponent(query)}&limit=50`
    );

    // Get media for each product
    const productsWithMedia = await Promise.all(
      searchResponse.products.map(async (product) => {
        try {
          // Get product media via GraphQL
          const mediaQuery = `
            query getProductMedia($id: ID!) {
              product(id: $id) {
                id
                media(first: 50) {
                  edges {
                    node {
                      id
                      mediaContentType
                      alt
                      ... on Video {
                        sources { url mimeType format }
                        originalSource { url }
                        preview { image { url } }
                      }
                      ... on MediaImage {
                        image { url altText }
                      }
                      ... on ExternalVideo {
                        embedUrl
                        originUrl
                      }
                    }
                  }
                }
              }
            }
          `;

          const mediaResponse = await externalStore.makeGraphQLRequest(
            mediaQuery,
            {
              id: `gid://shopify/Product/${product.id}`,
            }
          );

          const mediaItems =
            mediaResponse?.data?.product?.media?.edges?.map((edge) => {
              const node = edge.node;
              let mediaUrl = null;

              if (node.mediaContentType === "VIDEO") {
                mediaUrl = node.originalSource?.url || node.sources?.[0]?.url;
              } else if (node.mediaContentType === "IMAGE") {
                mediaUrl = node.image?.url;
              } else if (node.mediaContentType === "EXTERNAL_VIDEO") {
                mediaUrl = node.embedUrl || node.originUrl;
              }

              return {
                id: node.id,
                type: node.mediaContentType,
                url: mediaUrl,
                alt: node.alt,
                preview: node.preview?.image?.url,
              };
            }) || [];

          return {
            ...product,
            media: mediaItems,
          };
        } catch (error) {
          console.error(
            `Error fetching media for product ${product.id}:`,
            error
          );
          return {
            ...product,
            media: [],
          };
        }
      })
    );

    res.json({
      success: true,
      products: productsWithMedia,
    });
  } catch (error) {
    console.error("Search error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
