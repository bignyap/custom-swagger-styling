# Styled Swagger UI

A custom-styled, themeable Swagger UI portal built with [Vite](https://vite.dev/) and React, integrating [`swagger-ui-react`](https://www.npmjs.com/package/swagger-ui-react).

## 🚀 Features

- Modern React + Vite UI with CSS-variable theming
- Light and dark mode toggle (persisted in `localStorage`)
- Multi-spec switcher with shareable `?spec=` URL query parameter
- Built-in endpoint search/filtering and persistent authorization
- Per-spec overview cards (`version`, `description`, `notes`, `docsUrl`) and optional `showInfo` toggle in `public/config.js`
- Hardened non-root Docker image using `nginx-unprivileged` on port `8080`

---

## 🛠️ Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- [npm](https://www.npmjs.com/)
- [Docker](https://www.docker.com/)

---

## 🔧 Local Development

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Running Tests

```bash
npm test
```

---

## 📦 Production Build

```bash
npm run build
```

This generates an optimized build in the `build/` directory.

---

## 🐳 Docker

### Build Docker Image

```bash
make build-container
```

### Run with Docker Compose

```bash
make start-container
```

### Stop

```bash
make stop-container
```

The app will be served on container port `8080` (e.g., `docker run -p 8080:8080 styled-swagger-ui:latest`).

---

## ⚠️ Dependency Notes

If using `react@19.x`, ensure compatibility with libraries like `swagger-ui-react`. If you see peer dependency warnings, you may:

- Downgrade to `react@18`
- Use `npm install --legacy-peer-deps`

---

## 📁 Project Structure

```
├── public/             # Static assets
├── src/                # Source code
├── Dockerfile          # Production image setup
├── Makefile            # Build and container automation
├── docker-compose.yaml # Optional multi-container config
├── package.json        # Project config and scripts
```

---

## 📄 License

MIT
