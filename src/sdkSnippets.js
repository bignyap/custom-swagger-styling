function buildSampleFromSchema(schema, depth = 0) {
  if (!schema || depth > 2) return {};
  if (schema.example !== undefined) return schema.example;

  const type = schema.type;
  if (type === "string") {
    if (Array.isArray(schema.enum) && schema.enum.length > 0) {
      return schema.enum[0];
    }
    return schema.format === "date-time" ? "2026-01-01T00:00:00Z" : "string";
  }
  if (type === "integer" || type === "number") {
    return schema.default !== undefined ? schema.default : 0;
  }
  if (type === "boolean") {
    return schema.default !== undefined ? schema.default : true;
  }
  if (type === "array") {
    return [buildSampleFromSchema(schema.items, depth + 1)];
  }
  if (type === "object" || schema.properties) {
    const props = schema.properties || {};
    const result = {};
    Object.entries(props)
      .slice(0, 5)
      .forEach(([key, propSchema]) => {
        result[key] = buildSampleFromSchema(propSchema, depth + 1);
      });
    return result;
  }
  return {};
}

export function extractRequestContext({ method, path, serverUrl, operation }) {
  const upperMethod = (method || "GET").toUpperCase();
  const baseUrl = (serverUrl || "https://api.example.com").replace(/\/$/, "");
  const cleanPath = (path || "/").replace(/\{([^}]+)\}/g, ":$1");

  const opObj = operation?.toJS ? operation.toJS() : operation || {};
  const params = Array.isArray(opObj.parameters) ? opObj.parameters : [];
  const queryParams = params
    .filter((p) => p.in === "query")
    .slice(0, 3)
    .map((p) => `${encodeURIComponent(p.name)}=${encodeURIComponent(p.example ?? p.schema?.default ?? "value")}`);

  const fullUrl = `${baseUrl}${cleanPath}${
    queryParams.length > 0 ? `?${queryParams.join("&")}` : ""
  }`;

  const hasAuth = Array.isArray(opObj.security) && opObj.security.length > 0;

  let bodyObj = null;
  const jsonContent = opObj.requestBody?.content?.["application/json"];
  if (jsonContent) {
    if (jsonContent.example !== undefined) {
      bodyObj = jsonContent.example;
    } else if (jsonContent.schema) {
      bodyObj = buildSampleFromSchema(jsonContent.schema);
    }
  } else if (["POST", "PUT", "PATCH"].includes(upperMethod)) {
    const bodyParam = params.find((p) => p.in === "body");
    if (bodyParam?.schema) {
      bodyObj = buildSampleFromSchema(bodyParam.schema);
    }
  }

  return {
    method: upperMethod,
    url: fullUrl,
    hasAuth,
    bodyJson: bodyObj ? JSON.stringify(bodyObj, null, 2) : null,
  };
}

export const SDK_LANGUAGES = [
  { id: "curl", label: "cURL" },
  { id: "node", label: "Node.js" },
  { id: "python", label: "Python" },
  { id: "go", label: "Go" },
  { id: "java", label: "Java" },
];

export function generateSdkSnippet(langId, ctx) {
  const { method, url, hasAuth, bodyJson } = ctx;
  const hasBody = Boolean(bodyJson) && !["GET", "HEAD"].includes(method);

  switch (langId) {
    case "curl": {
      const lines = [`curl -X ${method} "${url}"`];
      if (hasAuth) lines.push(`  -H "Authorization: Bearer <TOKEN>"`);
      if (hasBody) {
        lines.push(`  -H "Content-Type: application/json"`);
        lines.push(`  -d '${bodyJson}'`);
      }
      return lines.join(" \\\n");
    }

    case "node": {
      const headers = [];
      if (hasAuth) headers.push(`    "Authorization": "Bearer <TOKEN>"`);
      if (hasBody) headers.push(`    "Content-Type": "application/json"`);

      const opts = [`  method: "${method}"`];
      if (headers.length > 0) {
        opts.push(`  headers: {\n${headers.join(",\n")}\n  }`);
      }
      if (hasBody) {
        opts.push(`  body: JSON.stringify(${bodyJson})`);
      }

      return `const response = await fetch("${url}", {\n${opts.join(",\n")}\n});\n\nconst data = await response.json();\nconsole.log(data);`;
    }

    case "python": {
      const lines = [`import requests`, ``];
      const headers = [];
      if (hasAuth) headers.push(`    "Authorization": "Bearer <TOKEN>"`);
      if (hasBody) headers.push(`    "Content-Type": "application/json"`);

      if (headers.length > 0) {
        lines.push(`headers = {\n${headers.join(",\n")}\n}`);
      }
      if (hasBody) {
        lines.push(`payload = ${bodyJson}`);
      }

      const args = [`"${url}"`];
      if (headers.length > 0) args.push(`headers=headers`);
      if (hasBody) args.push(`json=payload`);

      lines.push(
        `response = requests.request("${method}", ${args.join(", ")})`,
        `print(response.json())`
      );
      return lines.join("\n");
    }

    case "go": {
      const imports = [`"fmt"`, `"io"`, `"net/http"`];
      if (hasBody) imports.push(`"strings"`);

      const bodySetup = hasBody
        ? `  payload := strings.NewReader(\`${bodyJson}\`)\n  req, err := http.NewRequest("${method}", "${url}", payload)`
        : `  req, err := http.NewRequest("${method}", "${url}", nil)`;

      const headerLines = [];
      if (hasAuth) headerLines.push(`  req.Header.Add("Authorization", "Bearer <TOKEN>")`);
      if (hasBody) headerLines.push(`  req.Header.Add("Content-Type", "application/json")`);

      return [
        `package main`,
        ``,
        `import (\n  ${imports.join("\n  ")}\n)`,
        ``,
        `func main() {`,
        bodySetup,
        `  if err != nil {\n    panic(err)\n  }`,
        ...headerLines,
        `  res, err := http.DefaultClient.Do(req)`,
        `  if err != nil {\n    panic(err)\n  }`,
        `  defer res.Body.Close()`,
        `  body, _ := io.ReadAll(res.Body)`,
        `  fmt.Println(string(body))`,
        `}`,
      ].join("\n");
    }

    case "java": {
      const bodyExpr = hasBody
        ? `HttpRequest.BodyPublishers.ofString("""\n${bodyJson}\n      """)`
        : `HttpRequest.BodyPublishers.noBody()`;

      const lines = [
        `import java.net.URI;`,
        `import java.net.http.HttpClient;`,
        `import java.net.http.HttpRequest;`,
        `import java.net.http.HttpResponse;`,
        ``,
        `HttpClient client = HttpClient.newHttpClient();`,
        `HttpRequest request = HttpRequest.newBuilder()`,
        `  .uri(URI.create("${url}"))`,
      ];
      if (hasAuth) lines.push(`  .header("Authorization", "Bearer <TOKEN>")`);
      if (hasBody) lines.push(`  .header("Content-Type", "application/json")`);
      lines.push(
        `  .method("${method}", ${bodyExpr})`,
        `  .build();`,
        ``,
        `HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());`,
        `System.out.println(response.body());`
      );
      return lines.join("\n");
    }

    default:
      return "";
  }
}

/* Swagger UI requestSnippetsEnabled generators (post-Execute) */
function fromSwaggerRequest(req, langId) {
  const url = req.get("url") || "";
  const method = (req.get("method") || "GET").toUpperCase();
  const body = req.get("body");
  const headers = req.get("headers")?.toJS?.() || {};
  const hasAuth = Boolean(headers.Authorization || headers.authorization);
  const bodyJson =
    typeof body === "string"
      ? body
      : body
        ? JSON.stringify(body, null, 2)
        : null;

  return generateSdkSnippet(langId, { method, url, hasAuth, bodyJson });
}

export const swaggerRequestSnippetFns = {
  requestSnippetGenerator_node_fetch: (req) => fromSwaggerRequest(req, "node"),
  requestSnippetGenerator_python_requests: (req) =>
    fromSwaggerRequest(req, "python"),
  requestSnippetGenerator_go_http: (req) => fromSwaggerRequest(req, "go"),
};
