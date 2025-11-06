# NetScope GQL

> Developer-focused browser extension for real-time GraphQL traffic interception and visualization

NetScope GQL is like **Wireshark + Apollo DevTools + D3.js**, but open-source, language-agnostic, and optimized for modern GraphQL development workflows.

## Features

- Real-time GraphQL operation interception (fetch/XHR)
- Visual timeline of all GraphQL operations
- Schema-aware query structure visualization
- Performance metrics (latency, payload size, operation duration)
- Over-fetch detection and warnings
- Filter by operation name, endpoint, session, or latency
- Local-first architecture (no cloud, no tracking)

## Architecture

```
┌─────────────────┐
│   Web Browser   │
│   ┌─────────┐   │     WebSocket      ┌──────────────────┐
│   │Extension│◄──┼────────────────────►│  Rust Backend   │
│   └─────────┘   │   (localhost:9090)  │  (Local Server) │
└─────────────────┘                     └──────────────────┘
```

### Components

1. **netscope-gql-extension** - Browser extension (Chrome, Firefox, Edge)
   - TypeScript + Preact + D3.js
   - Intercepts GraphQL traffic via fetch/XHR hooks
   - Real-time visualization in DevTools panel

2. **netscope-gql-server** - Local WebSocket backend (Rust)
   - High-performance GraphQL parsing
   - Embedded database for operation history
   - Real-time streaming to extension

## Technology Stack

### Extension
- **Runtime**: TypeScript + Preact (3KB React alternative)
- **GraphQL Parser**: `@0no-co/graphql.web` (ultra-lightweight)
- **Visualization**: D3.js (modular imports)
- **State**: Zustand (minimal store)
- **Build**: Vite + vite-plugin-web-extension
- **Bundle Size**: ~500 KB total

### Backend
- **Runtime**: Rust (Tokio async)
- **Framework**: Axum + Tower
- **WebSocket**: tokio-tungstenite
- **GraphQL Parser**: apollo-parser
- **Storage**: redb (embedded DB)
- **Binary Size**: ~5-10 MB (single executable)

## Performance Targets

| Metric | Target |
|--------|--------|
| Interception overhead | <1ms per operation |
| Query parsing | <100µs |
| Backend roundtrip | <1ms |
| Memory (extension) | <10 MB |
| Memory (backend) | <20 MB |
| Storage capacity | 10,000+ operations |

## Project Status

**Phase**: Planning & Technical Assessment

**Deliverables**:
- [x] Technical assessment document
- [ ] Monorepo structure
- [ ] Extension boilerplate
- [ ] Backend MVP
- [ ] Basic interception flow
- [ ] Minimal UI

See [TECH_ASSESSMENT.md](./TECH_ASSESSMENT.md) for detailed system design.

## Development Setup

### Prerequisites
- Node.js 18+ (for extension)
- Rust 1.75+ (for backend)
- Chrome/Firefox Developer Mode

### Quick Start

```bash
# Clone repository
git clone https://github.com/yourusername/netscope-gql.git
cd netscope-gql

# Install dependencies
npm install                 # Root monorepo
cd extension && npm install # Extension
cd ../server && cargo build # Backend

# Start development
npm run dev                 # Starts both extension & backend
```

### Extension Development

```bash
cd extension
npm install
npm run dev           # Vite dev server with HMR
npm run build         # Production build
```

Load unpacked extension from `extension/dist/` in Chrome.

### Backend Development

```bash
cd server
cargo run             # Development mode
cargo build --release # Production build
./target/release/netscope-gql-server
```

Backend runs on `ws://localhost:9090`

## Usage

1. **Start Backend**:
   ```bash
   ./netscope-gql-server
   ```

2. **Load Extension**:
   - Chrome: `chrome://extensions/` → Load unpacked
   - Firefox: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on

3. **Open DevTools**:
   - Navigate to any site with GraphQL (e.g., GitHub, Shopify)
   - Open DevTools → NetScope GQL panel
   - Watch operations in real-time

## Architecture Decisions

See [TECH_ASSESSMENT.md](./TECH_ASSESSMENT.md) for comprehensive analysis:

- **Why Rust backend?** 10x faster parsing, <20 MB memory, single binary
- **Why Preact?** 3KB vs 44KB (React), same DX
- **Why local-first?** Privacy, speed, offline capability
- **Why WebSocket?** Real-time updates, bidirectional communication

## Roadmap

### Phase 1 - MVP (6 weeks)
- [x] Technical assessment
- [ ] Basic interception + parsing
- [ ] WebSocket server
- [ ] Timeline visualization
- [ ] DevTools panel

### Phase 2 - Advanced Features
- [ ] Schema introspection
- [ ] Over-fetch analysis
- [ ] Resolver timing (server-side)
- [ ] Query complexity scoring
- [ ] Export/import sessions

### Phase 3 - Team Features
- [ ] Multi-user support (optional cloud)
- [ ] Shared sessions
- [ ] Performance regression alerts
- [ ] Custom analyzers/plugins

## Contributing

Contributions welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) (coming soon).

### Development Workflow

1. Fork & clone
2. Create feature branch (`git checkout -b feat/awesome-feature`)
3. Commit changes (`git commit -m 'Add awesome feature'`)
4. Push to branch (`git push origin feat/awesome-feature`)
5. Open Pull Request

### Code Style

- **Extension**: Prettier + ESLint (Standard)
- **Backend**: rustfmt + clippy
- **Commits**: Conventional Commits format

## Testing

```bash
# Extension tests
cd extension
npm test              # Vitest unit tests
npm run test:e2e      # Playwright E2E tests

# Backend tests
cd server
cargo test            # Unit tests
cargo bench           # Performance benchmarks
```

## License

MIT License - see [LICENSE](./LICENSE)

## Acknowledgments

- [graphql-js](https://github.com/graphql/graphql-js) - Official GraphQL spec
- [apollo-parser](https://github.com/apollographql/apollo-rs) - Rust GraphQL parser
- [D3.js](https://d3js.org/) - Visualization library
- [Preact](https://preactjs.com/) - Lightweight React alternative

## Support

- Issues: [GitHub Issues](https://github.com/yourusername/netscope-gql/issues)
- Discussions: [GitHub Discussions](https://github.com/yourusername/netscope-gql/discussions)
- Twitter: [@netscope_gql](https://twitter.com/netscope_gql)

---

Built with ❤️ by developers, for developers.
