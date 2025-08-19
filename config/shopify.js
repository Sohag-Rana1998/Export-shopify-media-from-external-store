import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

class ShopifyAPI {
  constructor(storeUrl, accessToken) {
    if (!storeUrl || !accessToken) {
      throw new Error("Store URL and access token are required");
    }

    this.storeUrl = storeUrl;
    this.accessToken = accessToken;
    this.baseURL = `https://${storeUrl}/admin/api/2023-10`;
    this.graphqlURL = `https://${storeUrl}/admin/api/2023-10/graphql.json`;
  }

  async makeRequest(method, endpoint, data = null) {
    try {
      const config = {
        method,
        url: `${this.baseURL}${endpoint}`,
        headers: {
          "X-Shopify-Access-Token": this.accessToken,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      };

      if (data) config.data = data;

      const response = await axios(config);

      // Check for Shopify API rate limits
      const callLimit = response.headers["x-shopify-shop-api-call-limit"];
      if (callLimit) {
        const [current, max] = callLimit.split("/").map(Number);
        if (current >= max * 0.8) {
          // If we're at 80% of rate limit
          console.warn(`Approaching Shopify API rate limit: ${current}/${max}`);
        }
      }

      return response.data;
    } catch (error) {
      console.error(`Shopify API Error (${method} ${endpoint}):`, {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        headers: error.response?.headers,
      });

      // Handle specific Shopify errors
      if (error.response?.status === 429) {
        throw new Error(
          "Shopify API rate limit exceeded. Please try again later."
        );
      }

      if (error.response?.status === 401) {
        throw new Error("Invalid Shopify access token");
      }

      throw error;
    }
  }

  async makeGraphQLRequest(query, variables = {}) {
    try {
      const response = await axios.post(
        this.graphqlURL,
        { query, variables },
        {
          headers: {
            "X-Shopify-Access-Token": this.accessToken,
            "Content-Type": "application/json",
          },
          timeout: 30000,
        }
      );

      if (response.data.errors) {
        throw new Error(
          `GraphQL Error: ${JSON.stringify(response.data.errors)}`
        );
      }

      return response.data;
    } catch (error) {
      console.error("Shopify GraphQL Error:", error);
      throw error;
    }
  }
}

// Validate environment variables
const requiredEnvVars = [
  "MAIN_SHOPIFY_STORE",
  "MAIN_SHOPIFY_TOKEN",
  "EXTERNAL_SHOPIFY_STORE",
  "EXTERNAL_SHOPIFY_TOKEN",
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`Missing required environment variable: ${envVar}`);
  }
}

export const mainStore = new ShopifyAPI(
  process.env.MAIN_SHOPIFY_STORE,
  process.env.MAIN_SHOPIFY_TOKEN
);

export const externalStore = new ShopifyAPI(
  process.env.EXTERNAL_SHOPIFY_STORE,
  process.env.EXTERNAL_SHOPIFY_TOKEN
);
