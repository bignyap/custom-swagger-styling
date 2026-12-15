window.apiConfig = {
  swaggerHeader: "Swagger Documentation",
  title: "API Documentation | Swagger UI",
  swaggerJson: {
    Pet: {
      url: "apidoc/swagger.yaml",
      version: "v1.0.12",
      description:
        "Sample Pet Store OpenAPI 3.0 specification covering pet inventory, store orders, and user operations.",
      notes:
        "Use the Authorize button above to test protected endpoints against the Petstore sandbox.",
      docsUrl: "https://swagger.io",
      showInfo: false,
      sections: [
        {
          id: "authentication",
          title: "Authentication",
          body: "Protected endpoints support OAuth 2.0 (petstore_auth) and API key (api_key) authentication. Click Authorize in the top bar to configure your credentials before executing requests.",
        },
        {
          id: "errors",
          title: "Errors",
          body: "Standard HTTP status codes are used to indicate success (2xx), client validation errors (4xx), and server errors (5xx).",
        },
      ],
    },
  },
};
