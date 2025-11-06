# NetScope GQL - Technological Assessment & System Design

**Project**: Developer-focused browser extension for real-time GraphQL traffic interception and visualization

**Goal**: Phase 1 MVP - "See it work"

---

## 1. System Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│  Web Application (Target)                                   │
│  ├─ fetch/XHR GraphQL requests                             │
└─────────────────────────────────────────────────────────────┘
                    ↓ (intercept)
┌─────────────────────────────────────────────────────────────┐
│  Browser Extension (netscope-gql-extension)                 │
│  ├─ Content Script (injection)                              │
│  ├─ Background Service Worker (processing)                  │
│  ├─ DevTools Panel (UI)                                     │
│  └─ WebSocket Client                                        │
└─────────────────────────────────────────────────────────────┘
                    ↓ (WebSocket)
┌─────────────────────────────────────────────────────────────┐
│  Local Backend (netscope-gql-server)                        │
│  ├─ Rust WebSocket Server                                   │
│  ├─ GraphQL Parser & Analyzer                               │
│  ├─ Storage Layer (SQLite/LMDB)                             │
│  └─ Metrics & Analytics Engine                              │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack Recommendations

### 2.1 Browser Extension (`netscope-gql-extension`)

#### Core Framework
**Recommended: Vanilla JavaScript/TypeScript + Manifest V3**

**Reasoning**:
- Lightweight, no framework overhead
- Maximum compatibility (Chrome, Firefox, Edge)
- TypeScript for type safety
- Manifest V3 for future-proofing

**Alternative**: WXT (Web Extension Tools)
- Modern DX with hot-reload
- Type-safe APIs
- Auto-generates manifest for multiple browsers

#### GraphQL Parser
**Recommended: `graphql-js` (official)**
```
Package: graphql@^16.8.1
Size: ~700KB (minified)
Performance: ~50-100µs for typical queries
```

**Why**:
- Official implementation, battle-tested
- Full AST parsing with `parse()` from `graphql/language`
- Schema validation capabilities
- Best ecosystem support

**Alternative**: `@0no-co/graphql.web` (Ultra-light)
```
Package: @0no-co/graphql.web@^1.0.5
Size: ~50KB (minified)
Performance: ~20-40µs for typical queries
```

**Why**:
- 10x smaller bundle size
- Optimized for browser environments
- Tree-shakeable
- Perfect for extension constraints

**RECOMMENDATION**: Use `@0no-co/graphql.web` for MVP Phase 1
- Size-critical for browser extension
- Sufficient for parsing and AST generation
- Can upgrade to full `graphql-js` later if validation needed

#### WebSocket Client
**Recommended: Native WebSocket API**

```typescript
const ws = new WebSocket('ws://localhost:9090');
```

**Why**:
- Zero dependencies
- Built into all modern browsers
- Automatic reconnection logic is simple to implement

**Alternative**: `reconnecting-websocket`
- Auto-reconnect with exponential backoff
- +2KB overhead

#### UI Visualization

**Recommended: Preact + D3.js**

**Preact**:
```
Package: preact@^10.19.3
Size: 3KB (vs React 44KB)
```
- React-compatible API
- Minimal bundle size
- Perfect for DevTools panels

**D3.js** (modular imports):
```
Package: d3-hierarchy, d3-scale, d3-axis, d3-selection
Size: ~40KB total (cherry-picked)
```
- Best-in-class data visualization
- Tree/graph layouts for query structure
- Timeline visualization
- SVG-based, performant

**Alternative**: Cytoscape.js for graph visualization
- More opinionated for network graphs
- Built-in layouts (dagre, cola)
- ~200KB but specialized

#### State Management
**Recommended: Zustand**
```
Package: zustand@^4.4.7
Size: 1.2KB
```
- Minimal boilerplate
- React hooks support (works with Preact)
- Perfect for extension state

#### Build Tool
**Recommended: Vite + vite-plugin-web-extension**
```
Package: vite@^5.0.0, vite-plugin-web-extension@^4.1.0
```
- Lightning-fast HMR
- TypeScript support out-of-box
- Automatic code-splitting
- Easy manifest generation

---

### 2.2 Backend Server (`netscope-gql-server`)

#### Runtime: Rust

**Framework: Tokio + Axum**
```toml
tokio = { version = "1.35", features = ["full"] }
axum = "0.7"
tower = "0.4"
tower-http = { version = "0.5", features = ["cors"] }
```

**Why Rust + Tokio + Axum**:
- Axum: Ergonomic, modular, built on Tower
- Type-safe request routing
- Excellent WebSocket support
- Low overhead, high throughput
- Perfect for local-first tool

**Alternative**: `actix-web`
- Slightly more mature ecosystem
- Actor-based (more complex)
- Marginal performance gain not worth complexity for local tool

#### WebSocket Implementation
**Recommended: `tokio-tungstenite`**
```toml
tokio-tungstenite = "0.21"
```
- Async WebSocket built on Tokio
- Efficient binary/text framing
- Handles 10k+ concurrent connections (overkill for local MVP)

#### GraphQL Parser (Rust)
**Recommended: `apollo-parser`**
```toml
apollo-parser = "0.7"
```

**Why**:
- Official Apollo implementation in Rust
- Full spec compliance
- Error recovery
- Fast: ~5-10µs per query
- Returns CST (Concrete Syntax Tree) with location info

**Alternative**: `graphql-parser`
```toml
graphql-parser = "0.4"
```
- Lighter weight
- AST-only (no error recovery)
- Good for simple parsing

**RECOMMENDATION**: `apollo-parser` for production-grade parsing

#### Storage Layer
**Recommended: `redb` (Embedded DB)**
```toml
redb = "2.0"
```

**Why**:
- Pure Rust, embedded
- ACID transactions
- Zero-copy reads
- Faster than SQLite for read-heavy workloads
- ~50k writes/sec, ~500k reads/sec

**Alternative**: `sled`
```toml
sled = "0.34"
```
- Lock-free, embedded
- More mature but slower releases
- Good for high-throughput

**Alternative**: `rusqlite` (SQLite)
```toml
rusqlite = "0.31"
```
- Industry-standard
- SQL queries (easier for complex filters)
- Slightly slower than redb

**RECOMMENDATION**:
- **MVP Phase 1**: `redb` (simplest, fastest)
- **Future**: Migrate to `rusqlite` if complex querying needed

#### Serialization
**Recommended: `serde` + `serde_json`**
```toml
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
```
- Industry standard
- Zero-cost abstractions
- Excellent performance (~5µs per typical payload)

#### CLI/Logging
**Recommended: `tracing` + `tracing-subscriber`**
```toml
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter"] }
```
- Structured logging
- Async-aware
- Filterable at runtime

---

## 3. Data Flow & Processing Pipeline

### 3.1 Request Interception (Extension)

```typescript
// content-script.ts
const originalFetch = window.fetch;
window.fetch = function(...args) {
  const promise = originalFetch.apply(this, args);

  promise.then(async (response) => {
    const cloned = response.clone();
    const contentType = cloned.headers.get('content-type');

    if (contentType?.includes('application/json')) {
      const body = await cloned.json();
      if (body.query || body.operationName) {
        // Send to background script
        chrome.runtime.sendMessage({
          type: 'GQL_REQUEST',
          payload: { /* ... */ }
        });
      }
    }
  });

  return promise;
};
```

**Performance Considerations**:
- `response.clone()` required (non-destructive read)
- Cost: ~100µs + body size
- Async processing to avoid blocking

### 3.2 Background Processing (Extension)

```typescript
// background.ts (Service Worker)
let ws: WebSocket;

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'GQL_REQUEST') {
    // Parse query using @0no-co/graphql.web
    const ast = parse(msg.payload.query);

    // Extract metadata
    const metadata = {
      operationName: getOperationName(ast),
      fields: extractFields(ast),
      timestamp: Date.now(),
      // ...
    };

    // Send to backend via WebSocket
    ws.send(JSON.stringify({
      type: 'operation',
      data: metadata
    }));
  }
});
```

**Why Background Script**:
- Service Worker for Manifest V3
- Persistent WebSocket connection
- Centralized message handling

### 3.3 Backend Processing (Rust)

```rust
// main.rs
async fn handle_websocket(
    ws: WebSocket,
    db: Arc<Database>,
) -> Result<()> {
    while let Some(msg) = ws.recv().await {
        let operation: Operation = serde_json::from_str(&msg.text()?)?;

        // Parse GraphQL query
        let parsed = apollo_parser::Parser::new(&operation.query)
            .parse();

        // Extract metrics
        let metrics = analyze_operation(&parsed);

        // Store in DB
        db.insert(operation.id, &metrics)?;

        // Broadcast to all connected clients
        broadcast_update(&metrics).await?;
    }
    Ok(())
}
```

**Performance Target**: <1ms per operation processing

---

## 4. Performance Benchmarks & Targets

### 4.1 Extension Performance

| Metric | Target | Reasoning |
|--------|--------|-----------|
| Interception overhead | <500µs | Should not slow down app requests |
| Query parsing | <100µs | Using lightweight parser |
| Message serialization | <50µs | JSON for simplicity |
| WebSocket send | <10µs | Local network, minimal latency |
| **Total per operation** | **<1ms** | Imperceptible to user |

### 4.2 Backend Performance

| Metric | Target | Reasoning |
|--------|--------|-----------|
| WebSocket handling | <100µs | Tokio async efficiency |
| GraphQL parsing | <10µs | apollo-parser speed |
| DB write | <100µs | redb embedded performance |
| Analysis/metrics | <500µs | Field extraction, complexity calc |
| **Total roundtrip** | **<1ms** | Real-time update requirement |

### 4.3 Storage Requirements

| Data Type | Size per Operation | 1000 ops |
|-----------|-------------------|----------|
| Query text | ~1-5 KB | 1-5 MB |
| AST metadata | ~500 B | 500 KB |
| Metrics | ~200 B | 200 KB |
| Response preview | ~2 KB | 2 MB |
| **Total** | **~4-8 KB** | **4-8 MB** |

**Capacity Planning**:
- Target: Store last 10,000 operations
- Disk usage: ~40-80 MB
- Retention: 7 days or size limit

---

## 5. Security Considerations

### 5.1 Extension Security

**Content Security Policy (CSP)**:
```json
{
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

**Permissions** (Minimal):
```json
{
  "permissions": [
    "storage",
    "debugger"  // Alternative to fetch interception
  ],
  "host_permissions": [
    "http://localhost:9090/*"  // Backend only
  ]
}
```

**Risk Mitigation**:
- No external network access
- localStorage isolation per origin
- Sanitize all GraphQL queries before parsing (prevent injection)

### 5.2 Backend Security

**Local-only binding**:
```rust
let listener = TcpListener::bind("127.0.0.1:9090").await?;
```
- Prevent external access
- No authentication needed (localhost trust)

**Input Validation**:
- Max message size: 10 MB
- Rate limiting: 1000 ops/sec per client
- Query complexity limits (prevent DoS)

---

## 6. Scalability & Future Enhancements

### Phase 1 → Phase 2 Migration Path

| Feature | Phase 1 (MVP) | Phase 2 (Advanced) |
|---------|--------------|-------------------|
| Storage | redb (local) | PostgreSQL (optional cloud sync) |
| Visualization | D3.js trees | Cytoscape.js + 3D force graphs |
| Schema awareness | Query parsing only | Introspection + validation |
| Performance analysis | Basic metrics | Flame graphs, resolver timing |
| Multi-user | Single developer | Team sharing (optional cloud) |

### Extensibility

**Plugin System Design**:
```rust
trait Analyzer {
    fn analyze(&self, operation: &Operation) -> Metrics;
}

// Custom analyzers can be loaded
register_analyzer(Box::new(CustomAnalyzer::new()));
```

**Example Plugins**:
- Over-fetch detector (N+1 queries)
- Schema drift alerts
- Cost analysis (GitHub-style query cost)
- Performance regression detection

---

## 7. Development & Deployment

### 7.1 Development Setup

**Extension**:
```bash
cd netscope-gql-extension
npm install
npm run dev  # Vite dev server + HMR
```

**Backend**:
```bash
cd netscope-gql-server
cargo build --release
./target/release/netscope-gql-server
```

### 7.2 Build & Distribution

**Extension Packaging**:
```bash
npm run build
# Generates: dist/chrome.zip, dist/firefox.xpi
```

**Backend Distribution**:
- Single binary (Rust static linking)
- ~5-10 MB executable
- No runtime dependencies
- Cross-platform: Linux, macOS, Windows

**Installation**:
```bash
# Auto-installer script
curl -fsSL https://netscope-gql.dev/install.sh | sh

# Manual
brew install netscope-gql  # Future
cargo install netscope-gql  # Rust users
```

---

## 8. Testing Strategy

### 8.1 Extension Testing

**Unit Tests**: Vitest
```typescript
describe('GraphQL Parser', () => {
  it('extracts operation name', () => {
    const query = 'query GetUser { user { id } }';
    expect(getOperationName(parse(query))).toBe('GetUser');
  });
});
```

**E2E Tests**: Playwright
```typescript
test('intercepts GraphQL request', async ({ page }) => {
  await page.goto('https://example-gql-app.com');
  await page.click('#fetch-user');

  // Check extension panel shows operation
  const panel = await page.locator('#netscope-panel');
  await expect(panel).toContainText('GetUser');
});
```

### 8.2 Backend Testing

**Unit Tests**: Rust built-in
```rust
#[tokio::test]
async fn test_parse_operation() {
    let query = "query GetUser { user { id } }";
    let result = parse_and_analyze(query).await;
    assert_eq!(result.operation_name, "GetUser");
}
```

**Load Tests**: `criterion` (benchmarking)
```rust
fn bench_parse(c: &mut Criterion) {
    c.bench_function("parse_query", |b| {
        b.iter(|| parse_query(SAMPLE_QUERY));
    });
}
```

**Target**: >10,000 ops/sec throughput

---

## 9. Alternative Architectures Considered

### 9.1 Electron App (Rejected)

**Pros**:
- Standalone application
- Full Node.js access
- Better UI capabilities

**Cons**:
- ~100 MB distribution size
- Harder to use (separate app)
- No direct browser integration
- **Verdict**: Overkill for MVP

### 9.2 Browser-only (No Backend) (Rejected)

**Pros**:
- Simplest deployment
- No server setup

**Cons**:
- Limited storage (IndexedDB ~50 MB)
- Complex analysis in JS (slower)
- No cross-session persistence
- **Verdict**: Too limited for serious use

### 9.3 Node.js Backend (Rejected)

**Pros**:
- Easier for JS developers
- Rich GraphQL ecosystem

**Cons**:
- Slower performance (2-5x vs Rust)
- Higher memory usage (~50 MB vs ~5 MB)
- Worse cold-start time
- **Verdict**: Rust is better fit

---

## 10. Recommended Technology Stack (Final)

### Extension (`netscope-gql-extension`)
```json
{
  "framework": "TypeScript + Preact",
  "parser": "@0no-co/graphql.web",
  "visualization": "D3.js (modular)",
  "state": "Zustand",
  "build": "Vite + vite-plugin-web-extension",
  "websocket": "Native WebSocket API"
}
```

### Backend (`netscope-gql-server`)
```toml
[dependencies]
tokio = { version = "1.35", features = ["full"] }
axum = "0.7"
tokio-tungstenite = "0.21"
apollo-parser = "0.7"
redb = "2.0"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
tracing = "0.1"
tracing-subscriber = "0.3"
```

---

## 11. Implementation Timeline (Phase 1)

| Week | Milestone | Deliverables |
|------|-----------|--------------|
| 1 | Project setup | Monorepo structure, CI/CD, tooling |
| 2 | Extension core | Request interception, basic parsing |
| 3 | Backend MVP | WebSocket server, DB storage |
| 4 | Visualization | DevTools panel, D3.js timeline |
| 5 | Integration | End-to-end flow, testing |
| 6 | Polish & docs | README, examples, packaging |

**Total**: 6 weeks to working MVP

---

## 12. Success Metrics

### Phase 1 Goals
- [ ] Intercept 100% of GraphQL operations (fetch/XHR)
- [ ] <1ms overhead per operation
- [ ] Parse and display query structure within 100ms
- [ ] Store 10,000+ operations without performance degradation
- [ ] Works on Chrome, Firefox, Edge
- [ ] Single-command installation (`curl | sh`)

### Quality Targets
- [ ] 80%+ test coverage
- [ ] Zero crashes in 1000+ operations
- [ ] <10 MB RAM usage (extension)
- [ ] <20 MB RAM usage (backend)
- [ ] <100ms cold-start time (backend)

---

## 13. Risks & Mitigations

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| Manifest V3 compatibility issues | High | Medium | Use established plugins (vite-plugin-web-extension) |
| GraphQL parsing edge cases | Medium | High | Use battle-tested parsers (apollo-parser) |
| WebSocket connection drops | Medium | Medium | Implement auto-reconnect with exponential backoff |
| Performance overhead on target app | High | Low | Async processing, cloning responses |
| Browser security restrictions | High | Low | Follow CSP best practices, minimal permissions |

---

## Conclusion

**Recommended Architecture**:
- **Frontend**: TypeScript + Preact + D3.js + @0no-co/graphql.web
- **Backend**: Rust + Tokio + Axum + apollo-parser + redb

**Key Strengths**:
- Lightweight extension (<500 KB)
- Ultra-fast backend (<1ms latency)
- Language-agnostic (works with any GraphQL server)
- Local-first (privacy, speed)
- Extensible architecture

**Next Steps**:
1. Initialize monorepo structure
2. Set up extension boilerplate with Vite
3. Create Rust backend scaffold
4. Implement basic interception + WebSocket flow
5. Build minimal UI to validate end-to-end

This architecture balances performance, developer experience, and extensibility for a production-ready tool.
