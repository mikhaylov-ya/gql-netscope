# Over-fetch Detection in GraphQL: Implementation Guide

**Date**: November 2025
**Project**: NetScope GQL
**Feature Priority**: Phase 2 - Killer Feature ⭐

---

## Table of Contents

1. [What is Over-fetching?](#1-what-is-over-fetching)
2. [Why It Matters](#2-why-it-matters)
3. [Detection Strategies](#3-detection-strategies)
4. [Over-fetch Criteria](#4-over-fetch-criteria)
5. [Implementation Approaches](#5-implementation-approaches)
6. [Technical Challenges](#6-technical-challenges)
7. [Recommended Architecture](#7-recommended-architecture)
8. [Code Examples](#8-code-examples)
9. [UI/UX Design](#9-uiux-design)
10. [Testing Strategy](#10-testing-strategy)

---

## 1. What is Over-fetching?

**Over-fetching** occurs when a GraphQL query requests more data than the application actually uses.

### Example: Critical Over-fetch

**Query**:
```graphql
query GetUser {
  user(id: "123") {
    id
    name
    email
    avatar
    bio
    location
    company
    website
    phoneNumber
    dateOfBirth
    followers {
      id
      name
      avatar
    }
    posts {
      id
      title
      content
      createdAt
    }
  }
}
```

**Response Size**: ~50 KB (including 100 followers, 50 posts)

**Actually Used in UI**:
```tsx
function UserCard({ user }) {
  return (
    <div>
      <img src={user.avatar} />
      <h1>{user.name}</h1>
      <p>{user.bio}</p>
    </div>
  );
}
```

**Result**:
- ✅ Used: `avatar`, `name`, `bio` (~1 KB)
- ❌ **Over-fetched**: `email`, `location`, `company`, `website`, `phoneNumber`, `dateOfBirth`, `followers`, `posts` (~49 KB)
- **Waste**: 98% of data unused!

---

## 2. Why It Matters

### Performance Impact

| Issue | Impact | Example |
|-------|--------|---------|
| **Network bandwidth** | Slower page loads | 50 KB vs 1 KB (50x difference) |
| **Parse time** | UI blocking | JSON.parse() overhead |
| **Memory usage** | Increased RAM | Storing unused data in state |
| **Server load** | Wasted CPU/DB queries | Resolving unused fields |
| **Mobile data** | User cost | Metered connections |

### Real-World Cost Example

**Scenario**: E-commerce site with 1M daily users
- **Current**: 50 KB per user query (with over-fetch)
- **Optimized**: 5 KB per user query (no over-fetch)
- **Savings**: 45 KB × 1M users = **45 GB/day** = **1.35 TB/month**

**AWS bandwidth cost**: ~$0.09/GB = **$121.50/month savings**

Plus: Faster load times → better conversion rates

---

## 3. Detection Strategies

### Strategy Comparison

| Strategy | Accuracy | Complexity | Performance | False Positives |
|----------|----------|------------|-------------|-----------------|
| **1. Static Analysis** | 40% | Low | Excellent | High |
| **2. DOM Observation** | 60% | Medium | Good | Medium |
| **3. Proxy Tracking** | 95% | High | Fair | Low |
| **4. Component Tree Analysis** | 80% | High | Good | Medium |
| **5. Historical Patterns** | 85% | Medium | Excellent | Low |
| **6. Hybrid (Recommended)** | 90%+ | High | Good | Very Low |

---

### 3.1 Strategy 1: Static Analysis

**Concept**: Parse query and component code to find used fields

**How It Works**:
```typescript
// 1. Parse GraphQL query AST
const queryAST = parse(`
  query GetUser {
    user { id, name, email, avatar, bio }
  }
`);

// 2. Extract requested fields
const requestedFields = ['id', 'name', 'email', 'avatar', 'bio'];

// 3. Parse component code
const componentCode = `
  function UserCard({ user }) {
    return <div>{user.name} {user.avatar}</div>
  }
`;

// 4. Extract used fields (via AST or regex)
const usedFields = ['name', 'avatar'];

// 5. Find over-fetched fields
const overFetched = requestedFields.filter(f => !usedFields.includes(f));
// Result: ['id', 'email', 'bio']
```

**Pros**:
- ✅ Fast (no runtime overhead)
- ✅ Works before execution
- ✅ Can suggest optimizations immediately

**Cons**:
- ❌ Can't detect dynamic usage (conditional rendering)
- ❌ Misses data used in calculations
- ❌ Hard to track data flow through functions
- ❌ Framework-specific code patterns

**Use Case**: Quick wins for obvious over-fetch

---

### 3.2 Strategy 2: DOM Observation

**Concept**: Watch what data actually appears in the rendered DOM

**How It Works**:
```typescript
// 1. Capture GraphQL response
const response = {
  user: {
    id: "123",
    name: "Alice",
    email: "alice@example.com",
    avatar: "https://...",
    bio: "Software Engineer"
  }
};

// 2. Observe DOM mutations
const observer = new MutationObserver((mutations) => {
  mutations.forEach(mutation => {
    mutation.addedNodes.forEach(node => {
      if (node.textContent) {
        // Check if response data appears in DOM
        checkDataInDom(node.textContent, response);
      }
    });
  });
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
  characterData: true
});

// 3. After 5 seconds, check what wasn't rendered
setTimeout(() => {
  const renderedFields = getRenderedFields(); // ['name', 'bio']
  const overFetched = Object.keys(response.user)
    .filter(f => !renderedFields.includes(f));
  // Result: ['id', 'email', 'avatar'] (if avatar is CSS background)
}, 5000);
```

**Data Matching**:
```typescript
function checkDataInDom(domText: string, data: any, path: string[] = []): void {
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string' || typeof value === 'number') {
      if (domText.includes(String(value))) {
        markFieldAsUsed([...path, key]); // Track field usage
      }
    } else if (typeof value === 'object') {
      checkDataInDom(domText, value, [...path, key]); // Recurse
    }
  }
}
```

**Pros**:
- ✅ Accurate for visible data
- ✅ Works across frameworks
- ✅ Catches actual user-visible fields

**Cons**:
- ❌ Misses CSS-rendered data (background images)
- ❌ Misses data in canvas/SVG
- ❌ Misses data used but not displayed (state, calculations)
- ❌ Timing issues (lazy loading, animations)
- ❌ False positives if unrelated text matches

**Use Case**: Validate that data is actually visible to users

---

### 3.3 Strategy 3: Proxy Tracking (Most Accurate)

**Concept**: Wrap response data in Proxy to track every field access

**How It Works**:
```typescript
function createTrackedProxy<T>(
  data: T,
  path: string[] = [],
  accessLog: Map<string, number> = new Map()
): T {
  if (typeof data !== 'object' || data === null) {
    return data;
  }

  return new Proxy(data, {
    get(target, prop) {
      const value = target[prop];
      const fieldPath = [...path, String(prop)].join('.');

      // Log field access
      accessLog.set(fieldPath, (accessLog.get(fieldPath) || 0) + 1);
      console.log(`Accessed: ${fieldPath}`);

      // Recursively wrap nested objects
      if (typeof value === 'object' && value !== null) {
        return createTrackedProxy(value, [...path, String(prop)], accessLog);
      }

      return value;
    }
  });
}

// Usage
const response = {
  user: {
    id: "123",
    name: "Alice",
    email: "alice@example.com",
    avatar: "https://...",
    posts: [{ id: 1, title: "Post 1" }]
  }
};

const accessLog = new Map<string, number>();
const trackedData = createTrackedProxy(response, [], accessLog);

// Application uses the data
function UserCard({ user }) {
  return <div>{user.name} {user.avatar}</div>;
}

UserCard({ user: trackedData.user });

// After 10 seconds, analyze access log
setTimeout(() => {
  console.log('Accessed fields:', Array.from(accessLog.keys()));
  // Result: ['user', 'user.name', 'user.avatar']

  const allFields = getAllFieldPaths(response); // ['user.id', 'user.name', 'user.email', ...]
  const accessedFields = Array.from(accessLog.keys());
  const overFetched = allFields.filter(f => !accessedFields.includes(f));

  console.log('Over-fetched fields:', overFetched);
  // Result: ['user.id', 'user.email', 'user.posts', 'user.posts.0.id', ...]
}, 10000);
```

**Advanced: Proxy Injection via Content Script**:
```typescript
// Inject into page before GraphQL client loads
const script = document.createElement('script');
script.textContent = `
  (function() {
    // Intercept fetch responses
    const originalFetch = window.fetch;
    window.fetch = async function(...args) {
      const response = await originalFetch.apply(this, args);

      // Clone response for interception
      const cloned = response.clone();
      const data = await cloned.json();

      // If GraphQL response, wrap in proxy
      if (data.data) {
        const accessLog = new Map();
        const proxiedData = createTrackedProxy(data.data, [], accessLog);

        // Store access log globally
        window.__gqlAccessLogs = window.__gqlAccessLogs || [];
        window.__gqlAccessLogs.push({
          timestamp: Date.now(),
          query: args[1]?.body, // GraphQL query
          accessLog: accessLog
        });

        // Return proxied data (app will use this)
        return new Response(
          JSON.stringify({ ...data, data: proxiedData }),
          response
        );
      }

      return response;
    };
  })();
`;
document.documentElement.appendChild(script);
```

**Pros**:
- ✅ **Most accurate** (tracks every access)
- ✅ Detects conditional usage
- ✅ Tracks calculated fields
- ✅ Works with any framework
- ✅ Minimal false positives

**Cons**:
- ❌ Performance overhead (every property access wrapped)
- ❌ Complex implementation
- ❌ May break some code (Object.keys, JSON.stringify)
- ❌ Requires careful timing (inject before app loads)

**Use Case**: Primary detection method for production-quality analysis

---

### 3.4 Strategy 4: Component Tree Analysis (Framework-Specific)

**Concept**: For React/Vue, track props flow through component tree

**React Example**:
```typescript
// Inject React DevTools hook
window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
  inject(renderer) {
    const originalRender = renderer.render;
    renderer.render = function(element, ...args) {
      // Track which props are passed down
      trackPropsUsage(element);
      return originalRender.call(this, element, ...args);
    };
  }
};

function trackPropsUsage(element: any, path: string[] = []) {
  if (!element || !element.props) return;

  // Record which fields from GraphQL data are used as props
  for (const [key, value] of Object.entries(element.props)) {
    if (isGraphQLData(value)) {
      markFieldAsUsed([...path, key]);
    }
  }

  // Recurse into children
  if (element.props.children) {
    trackPropsUsage(element.props.children, [...path, 'children']);
  }
}
```

**Pros**:
- ✅ Framework-aware (understands component boundaries)
- ✅ Tracks prop drilling
- ✅ Can detect unused context/state

**Cons**:
- ❌ Framework-specific (need different impl for React/Vue/Angular)
- ❌ Complex integration
- ❌ May not work with all React versions
- ❌ Hard to correlate props with GraphQL fields

**Use Case**: Enhanced analysis for React-heavy apps

---

### 3.5 Strategy 5: Historical Pattern Analysis

**Concept**: Track field usage over many requests, find patterns

**How It Works**:
```typescript
interface FieldUsageStats {
  fieldPath: string;
  totalRequests: number;    // How many times field was fetched
  accessedCount: number;     // How many times it was actually used
  usageRate: number;         // accessedCount / totalRequests
  avgAccessCount: number;    // Average accesses per request when used
  lastAccessed: Date;
}

// Store in backend database
class OverfetchAnalyzer {
  async recordFieldUsage(
    operationName: string,
    requestedFields: string[],
    accessedFields: string[]
  ) {
    for (const field of requestedFields) {
      const stats = await this.db.getFieldStats(operationName, field);

      stats.totalRequests++;
      if (accessedFields.includes(field)) {
        stats.accessedCount++;
      }
      stats.usageRate = stats.accessedCount / stats.totalRequests;

      await this.db.updateFieldStats(operationName, field, stats);
    }
  }

  async getOverfetchedFields(
    operationName: string,
    threshold: number = 0.3 // 30% usage rate
  ): Promise<FieldUsageStats[]> {
    const allStats = await this.db.getOperationStats(operationName);

    return allStats.filter(stat =>
      stat.totalRequests >= 10 &&  // Minimum sample size
      stat.usageRate < threshold    // Below threshold = over-fetched
    );
  }
}

// Usage
const analyzer = new OverfetchAnalyzer();

// After 100 requests of "GetUser" query:
const overFetched = await analyzer.getOverfetchedFields('GetUser');

// Results:
// [
//   { fieldPath: 'user.email', usageRate: 0.05 },  // Used in 5% of requests
//   { fieldPath: 'user.posts', usageRate: 0.12 },  // Used in 12% of requests
//   { fieldPath: 'user.followers', usageRate: 0.0 } // Never used!
// ]
```

**Severity Classification**:
```typescript
function classifyOverfetch(stats: FieldUsageStats): OverfetchSeverity {
  if (stats.usageRate === 0 && stats.totalRequests >= 50) {
    return 'CRITICAL'; // Never used across 50+ requests
  }

  if (stats.usageRate < 0.1) {
    return 'HIGH'; // Used less than 10% of the time
  }

  if (stats.usageRate < 0.3) {
    return 'MEDIUM'; // Used less than 30% of the time
  }

  if (stats.usageRate < 0.7) {
    return 'LOW'; // Used less than 70% of the time (might be conditional)
  }

  return 'NONE'; // Used frequently
}
```

**Pros**:
- ✅ Very accurate over time (statistical significance)
- ✅ Identifies conditional fields (used sometimes)
- ✅ No runtime overhead (analysis is async)
- ✅ Persistent insights across sessions

**Cons**:
- ❌ Requires time to gather data (not instant)
- ❌ Needs backend storage
- ❌ Can't detect issues in first few requests

**Use Case**: Long-term optimization recommendations

---

## 4. Over-fetch Criteria

### 4.1 Severity Levels

| Severity | Criteria | Impact | Example |
|----------|----------|--------|---------|
| **CRITICAL** | Never accessed (0% usage) across 50+ requests | Very High | `user.privateKey` fetched but never used |
| **HIGH** | <10% usage rate OR large payload (>10 KB) unused | High | `user.posts[]` (50 items) fetched but never displayed |
| **MEDIUM** | 10-30% usage rate OR medium payload (1-10 KB) | Medium | `user.followers[]` used only on profile page |
| **LOW** | 30-70% usage rate (conditional) | Low | `user.isAdmin` used only for admin users |
| **INFO** | >70% usage rate but not 100% | Very Low | `user.avatar` used in 95% of cases |

### 4.2 Field Type Considerations

Different field types have different over-fetch costs:

```typescript
interface FieldOverfetchCost {
  fieldPath: string;
  type: 'scalar' | 'object' | 'list';
  avgSize: number;        // Bytes
  resolutionCost: number; // Server CPU time (ms)
  networkCost: number;    // Bandwidth waste
  severity: OverfetchSeverity;
}

function calculateFieldCost(field: any): FieldOverfetchCost {
  // Scalars (strings, numbers, booleans)
  if (typeof field === 'string' || typeof field === 'number' || typeof field === 'boolean') {
    return {
      type: 'scalar',
      avgSize: JSON.stringify(field).length,
      resolutionCost: 0.01, // Fast
      networkCost: 'LOW'
    };
  }

  // Lists (arrays)
  if (Array.isArray(field)) {
    const itemCost = field.map(calculateFieldCost);
    return {
      type: 'list',
      avgSize: itemCost.reduce((sum, item) => sum + item.avgSize, 0),
      resolutionCost: itemCost.reduce((sum, item) => sum + item.resolutionCost, 0) * 10, // N+1 queries
      networkCost: 'HIGH'
    };
  }

  // Objects (nested fields)
  if (typeof field === 'object') {
    const nestedCosts = Object.values(field).map(calculateFieldCost);
    return {
      type: 'object',
      avgSize: nestedCosts.reduce((sum, item) => sum + item.avgSize, 0),
      resolutionCost: nestedCosts.reduce((sum, item) => sum + item.resolutionCost, 0),
      networkCost: 'MEDIUM'
    };
  }
}
```

**Priority Matrix**:
```
High Size + Low Usage = CRITICAL (biggest wins)
High Size + High Usage = OK
Low Size + Low Usage = LOW (minor optimization)
Low Size + High Usage = OK
```

### 4.3 Context-Aware Detection

Some fields appear over-fetched but are necessary:

**False Positives** (should NOT be flagged):
```typescript
const FIELD_WHITELIST = {
  // ID fields (needed for caching)
  __typename: 'always',
  id: 'always',
  _id: 'always',

  // Apollo Client internals
  __typename: 'always',

  // Relay cursor pagination
  cursor: 'pagination',
  pageInfo: 'pagination',

  // Common patterns
  updatedAt: 'cache-invalidation',
  version: 'cache-invalidation'
};

function shouldIgnoreField(fieldPath: string, context: any): boolean {
  const fieldName = fieldPath.split('.').pop();

  // Whitelist check
  if (FIELD_WHITELIST[fieldName]) {
    return true;
  }

  // Used in useEffect dependencies
  if (context.usedInEffects?.includes(fieldPath)) {
    return true;
  }

  // Stored in Redux/state (might be used later)
  if (context.storedInState?.includes(fieldPath)) {
    return true; // Or flag as "deferred usage"
  }

  return false;
}
```

---

## 5. Implementation Approaches

### 5.1 Recommended Hybrid Approach

Combine multiple strategies for best accuracy:

```
┌─────────────────────────────────────────────────────────────┐
│  Browser Extension (Content Script)                         │
│  ├─ Proxy Injection (Primary detection)                     │
│  ├─ DOM Observer (Validation)                               │
│  └─ Static Analysis (Quick wins)                            │
└────────────────┬────────────────────────────────────────────┘
                 ↓ (Send access logs)
┌─────────────────────────────────────────────────────────────┐
│  Rust Backend                                                │
│  ├─ Historical Pattern Analysis                             │
│  ├─ Statistical Scoring                                     │
│  ├─ Severity Classification                                 │
│  └─ Optimization Recommendations                            │
└────────────────┬────────────────────────────────────────────┘
                 ↓ (Display results)
┌─────────────────────────────────────────────────────────────┐
│  DevTools Panel UI                                           │
│  ├─ Over-fetch warnings on operations                       │
│  ├─ Field-level usage percentages                           │
│  ├─ Suggested optimized queries                             │
│  └─ Historical trends                                        │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 Implementation Phases

**Phase 1: Basic Detection** (1 week)
- Proxy-based tracking
- Per-request analysis
- Simple UI indicators

**Phase 2: Historical Analysis** (1 week)
- Backend storage of access patterns
- Statistical analysis
- Severity classification

**Phase 3: Advanced Features** (2 weeks)
- DOM validation
- Optimized query generation
- Before/after comparison
- Team dashboards

---

## 6. Technical Challenges

### Challenge 1: Timing Issues

**Problem**: Data might be used after initial render (lazy loading, tabs, modals)

**Solution**: Configurable observation window
```typescript
interface DetectionConfig {
  observationWindow: number; // ms to track after response
  deferredUsageThreshold: number; // % of deferred usage to tolerate
}

const config: DetectionConfig = {
  observationWindow: 30000, // Track for 30 seconds
  deferredUsageThreshold: 0.1 // If >10% of usage is deferred, don't flag
};
```

### Challenge 2: Framework Internals

**Problem**: React/Vue access fields internally for diffing

**Solution**: Whitelist internal accesses
```typescript
const INTERNAL_ACCESS_PATTERNS = [
  /^__react/, // React internals
  /^_fiber/, // React Fiber
  /^__v_/, // Vue internals
];

function isInternalAccess(fieldPath: string, stack: string): boolean {
  return INTERNAL_ACCESS_PATTERNS.some(pattern => pattern.test(stack));
}
```

### Challenge 3: Proxy Performance

**Problem**: Wrapping every object in Proxy adds overhead

**Solution**: Selective proxying + throttling
```typescript
const PROXY_CONFIG = {
  maxDepth: 5, // Don't proxy beyond 5 levels
  throttleMs: 100, // Throttle access logging
  sampleRate: 0.1 // Only proxy 10% of requests in production
};
```

### Challenge 4: False Positives

**Problem**: Data used in calculations, state, or external libraries

**Solution**: Multi-strategy validation
```typescript
function isTrueOverfetch(field: string, stats: FieldStats): boolean {
  // Must pass ALL checks
  return (
    stats.proxyNeverAccessed && // Never accessed via proxy
    stats.notInDom && // Not in DOM
    stats.usageRate < 0.05 && // <5% historical usage
    !isWhitelisted(field) // Not a known exception
  );
}
```

---

## 7. Recommended Architecture

### 7.1 Component Structure

```typescript
// extension/src/content-script/overfetch-detector.ts
export class OverfetchDetector {
  private accessLogs = new Map<string, Set<string>>();
  private operationMap = new Map<string, GraphQLOperation>();

  // Inject proxy wrapper
  injectProxy(): void {
    const script = this.createProxyScript();
    document.documentElement.appendChild(script);
  }

  // Create tracking proxy
  private createProxyScript(): HTMLScriptElement {
    const script = document.createElement('script');
    script.textContent = `
      (${this.proxyFunction.toString()})();
    `;
    return script;
  }

  // Record field access
  recordAccess(operationId: string, fieldPath: string): void {
    if (!this.accessLogs.has(operationId)) {
      this.accessLogs.set(operationId, new Set());
    }
    this.accessLogs.get(operationId)!.add(fieldPath);
  }

  // Analyze after observation window
  async analyzeOperation(operationId: string): Promise<OverfetchReport> {
    const operation = this.operationMap.get(operationId);
    const accessedFields = this.accessLogs.get(operationId) || new Set();

    // Extract all requested fields from query
    const requestedFields = this.extractFieldsFromQuery(operation.query);

    // Find over-fetched fields
    const overFetched = requestedFields.filter(
      field => !accessedFields.has(field)
    );

    // Calculate severity
    const severity = this.calculateSeverity(
      overFetched,
      operation.responseSize
    );

    // Send to backend for historical analysis
    await this.sendToBackend({
      operationId,
      operationName: operation.operationName,
      requestedFields,
      accessedFields: Array.from(accessedFields),
      overFetched,
      severity
    });

    return {
      operationId,
      overFetchedFields: overFetched,
      severity,
      suggestedQuery: this.generateOptimizedQuery(operation, accessedFields)
    };
  }

  // Generate optimized query
  private generateOptimizedQuery(
    operation: GraphQLOperation,
    usedFields: Set<string>
  ): string {
    const ast = parse(operation.query);
    // Remove unused fields from AST
    const optimized = this.pruneUnusedFields(ast, usedFields);
    return print(optimized);
  }
}
```

### 7.2 Backend Analysis

```rust
// server/src/analyzers/overfetch.rs
use std::collections::HashMap;

#[derive(Debug, Clone)]
pub struct FieldUsageStats {
    pub field_path: String,
    pub total_requests: u64,
    pub accessed_count: u64,
    pub usage_rate: f64,
    pub avg_size_bytes: u64,
}

pub struct OverfetchAnalyzer {
    db: Arc<Database>,
}

impl OverfetchAnalyzer {
    pub async fn record_field_usage(
        &self,
        operation_name: &str,
        requested_fields: Vec<String>,
        accessed_fields: Vec<String>,
    ) -> Result<()> {
        for field in requested_fields {
            let mut stats = self.db.get_field_stats(operation_name, &field).await?;

            stats.total_requests += 1;
            if accessed_fields.contains(&field) {
                stats.accessed_count += 1;
            }
            stats.usage_rate = stats.accessed_count as f64 / stats.total_requests as f64;

            self.db.update_field_stats(operation_name, &field, stats).await?;
        }

        Ok(())
    }

    pub async fn get_overfetch_report(
        &self,
        operation_name: &str,
    ) -> Result<OverfetchReport> {
        let stats = self.db.get_operation_stats(operation_name).await?;

        let mut critical_fields = Vec::new();
        let mut high_fields = Vec::new();
        let mut medium_fields = Vec::new();

        for stat in stats {
            if stat.total_requests < 10 {
                continue; // Need more data
            }

            let severity = self.classify_severity(&stat);

            match severity {
                Severity::Critical => critical_fields.push(stat),
                Severity::High => high_fields.push(stat),
                Severity::Medium => medium_fields.push(stat),
                _ => {}
            }
        }

        Ok(OverfetchReport {
            operation_name: operation_name.to_string(),
            critical_fields,
            high_fields,
            medium_fields,
            total_waste_kb: self.calculate_waste(&critical_fields, &high_fields),
        })
    }

    fn classify_severity(&self, stat: &FieldUsageStats) -> Severity {
        if stat.usage_rate == 0.0 && stat.total_requests >= 50 {
            return Severity::Critical;
        }

        if stat.usage_rate < 0.1 || (stat.usage_rate < 0.5 && stat.avg_size_bytes > 10_000) {
            return Severity::High;
        }

        if stat.usage_rate < 0.3 {
            return Severity::Medium;
        }

        Severity::Low
    }
}
```

---

## 8. Code Examples

### 8.1 Full Proxy Implementation

```typescript
// extension/src/content-script/proxy-injector.ts

interface AccessLog {
  fieldPath: string;
  timestamp: number;
  stackTrace: string;
}

class GraphQLProxyTracker {
  private logs: Map<string, AccessLog[]> = new Map();

  createProxy<T>(
    data: T,
    operationId: string,
    path: string[] = []
  ): T {
    if (data === null || typeof data !== 'object') {
      return data;
    }

    const self = this;

    return new Proxy(data as any, {
      get(target, prop, receiver) {
        // Skip proxy internals
        if (typeof prop === 'symbol') {
          return Reflect.get(target, prop, receiver);
        }

        const propStr = String(prop);
        const fieldPath = [...path, propStr].join('.');
        const value = Reflect.get(target, prop, receiver);

        // Skip internal React/Vue properties
        if (self.isInternalProperty(propStr)) {
          return value;
        }

        // Log access
        self.logAccess(operationId, fieldPath);

        // Recursively proxy nested objects
        if (value !== null && typeof value === 'object') {
          return self.createProxy(value, operationId, [...path, propStr]);
        }

        return value;
      },

      // Also track other operations
      has(target, prop) {
        const propStr = String(prop);
        const fieldPath = [...path, propStr].join('.');
        self.logAccess(operationId, fieldPath, 'has');
        return Reflect.has(target, prop);
      },

      ownKeys(target) {
        const fieldPath = path.join('.');
        self.logAccess(operationId, fieldPath, 'ownKeys');
        return Reflect.ownKeys(target);
      }
    });
  }

  private logAccess(
    operationId: string,
    fieldPath: string,
    operation: string = 'get'
  ): void {
    if (!this.logs.has(operationId)) {
      this.logs.set(operationId, []);
    }

    this.logs.get(operationId)!.push({
      fieldPath,
      timestamp: Date.now(),
      stackTrace: new Error().stack || '',
    });

    // Throttle logs sent to extension
    this.throttledSend(operationId, fieldPath);
  }

  private throttledSend = this.throttle((operationId: string, fieldPath: string) => {
    window.postMessage({
      source: 'netscope-gql-overfetch',
      type: 'FIELD_ACCESS',
      payload: { operationId, fieldPath }
    }, '*');
  }, 100);

  private isInternalProperty(prop: string): boolean {
    return (
      prop.startsWith('__') ||
      prop.startsWith('_react') ||
      prop.startsWith('_fiber') ||
      prop.startsWith('$$') ||
      prop === 'toJSON' ||
      prop === 'constructor' ||
      prop === 'prototype'
    );
  }

  private throttle<T extends (...args: any[]) => any>(
    func: T,
    wait: number
  ): (...args: Parameters<T>) => void {
    let timeout: NodeJS.Timeout | null = null;
    let pending: Parameters<T> | null = null;

    return (...args: Parameters<T>) => {
      pending = args;

      if (!timeout) {
        timeout = setTimeout(() => {
          if (pending) {
            func(...pending);
          }
          timeout = null;
          pending = null;
        }, wait);
      }
    };
  }

  getAccessedFields(operationId: string): Set<string> {
    const logs = this.logs.get(operationId) || [];
    return new Set(logs.map(log => log.fieldPath));
  }

  clearLogs(operationId: string): void {
    this.logs.delete(operationId);
  }
}

// Inject into page
export function injectOverfetchDetector(): void {
  const script = document.createElement('script');
  script.textContent = `
    (function() {
      const tracker = new (${GraphQLProxyTracker.toString()})();

      // Intercept fetch
      const originalFetch = window.fetch;
      window.fetch = async function(...args) {
        const response = await originalFetch.apply(this, args);

        try {
          const cloned = response.clone();
          const contentType = cloned.headers.get('content-type');

          if (contentType?.includes('application/json')) {
            const data = await cloned.json();

            if (data.data) {
              const operationId = generateOperationId(args);
              const proxiedData = tracker.createProxy(data.data, operationId);

              // Schedule analysis after 30 seconds
              setTimeout(() => {
                const accessedFields = tracker.getAccessedFields(operationId);
                window.postMessage({
                  source: 'netscope-gql-overfetch',
                  type: 'ANALYSIS_COMPLETE',
                  payload: {
                    operationId,
                    accessedFields: Array.from(accessedFields)
                  }
                }, '*');
                tracker.clearLogs(operationId);
              }, 30000);

              // Return response with proxied data
              return new Response(
                JSON.stringify({ ...data, data: proxiedData }),
                response
              );
            }
          }
        } catch (error) {
          console.warn('[NetScope] Failed to proxy GraphQL response:', error);
        }

        return response;
      };

      function generateOperationId(fetchArgs) {
        const body = fetchArgs[1]?.body;
        const timestamp = Date.now();
        return body ? btoa(body).substring(0, 16) + '-' + timestamp : 'fetch-' + timestamp;
      }
    })();
  `;

  document.documentElement.appendChild(script);
  script.remove();
}
```

### 8.2 DOM Observer Implementation

```typescript
// extension/src/content-script/dom-observer.ts

export class DOMUsageObserver {
  private observer: MutationObserver | null = null;
  private foundValues = new Set<string>();
  private watchedData: Map<string, any> = new Map();

  startObserving(operationId: string, responseData: any): void {
    this.watchedData.set(operationId, responseData);
    this.foundValues.clear();

    if (this.observer) {
      this.observer.disconnect();
    }

    this.observer = new MutationObserver((mutations) => {
      this.processMutations(mutations, operationId);
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeOldValue: true,
    });

    // Also check initial DOM
    this.checkExistingDom(document.body, operationId);

    // Stop after 30 seconds
    setTimeout(() => this.stopObserving(), 30000);
  }

  private processMutations(mutations: MutationRecord[], operationId: string): void {
    const data = this.watchedData.get(operationId);
    if (!data) return;

    mutations.forEach(mutation => {
      // Check added nodes
      mutation.addedNodes.forEach(node => {
        this.checkNodeForData(node, data);
      });

      // Check character data changes
      if (mutation.type === 'characterData' && mutation.target.textContent) {
        this.checkTextForData(mutation.target.textContent, data);
      }

      // Check attribute changes (for images, links, etc.)
      if (mutation.type === 'attributes' && mutation.target instanceof Element) {
        const attrValue = mutation.target.getAttribute(mutation.attributeName!);
        if (attrValue) {
          this.checkTextForData(attrValue, data);
        }
      }
    });
  }

  private checkNodeForData(node: Node, data: any): void {
    if (node.textContent) {
      this.checkTextForData(node.textContent, data);
    }

    // Check element attributes (src, href, etc.)
    if (node instanceof Element) {
      Array.from(node.attributes).forEach(attr => {
        this.checkTextForData(attr.value, data);
      });
    }

    // Check child nodes
    node.childNodes.forEach(child => this.checkNodeForData(child, data));
  }

  private checkExistingDom(element: Element, operationId: string): void {
    const data = this.watchedData.get(operationId);
    if (!data) return;

    this.checkNodeForData(element, data);
  }

  private checkTextForData(text: string, data: any, path: string[] = []): void {
    if (!text || typeof data !== 'object' || data === null) return;

    for (const [key, value] of Object.entries(data)) {
      const fieldPath = [...path, key].join('.');

      if (typeof value === 'string' || typeof value === 'number') {
        const stringValue = String(value);

        // Exact match or substring match (for partial text)
        if (text === stringValue || text.includes(stringValue)) {
          this.foundValues.add(fieldPath);
          console.log(`[DOM Observer] Found field in DOM: ${fieldPath} = ${stringValue}`);
        }
      } else if (typeof value === 'object' && value !== null) {
        // Recurse into nested objects
        this.checkTextForData(text, value, [...path, key]);
      }
    }
  }

  stopObserving(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  getFoundFields(operationId: string): Set<string> {
    return new Set(this.foundValues);
  }
}
```

### 8.3 Analysis & Reporting

```typescript
// extension/src/content-script/overfetch-analyzer.ts

interface OverfetchAnalysis {
  operationId: string;
  operationName: string;
  requestedFields: string[];
  proxyAccessedFields: string[];
  domFoundFields: string[];
  overFetchedFields: OverfetchField[];
  severity: 'critical' | 'high' | 'medium' | 'low' | 'none';
  estimatedWasteKB: number;
  optimizedQuery: string;
}

interface OverfetchField {
  path: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  estimatedSizeBytes: number;
  usageRate: number; // From historical data
  reason: string;
}

export class OverfetchAnalyzer {
  async analyzeOperation(
    operation: GraphQLOperation,
    proxyAccessedFields: Set<string>,
    domFoundFields: Set<string>
  ): Promise<OverfetchAnalysis> {
    // Extract all fields from query
    const requestedFields = this.extractFieldsFromQuery(operation.query);

    // Find fields that were neither proxy-accessed nor found in DOM
    const overFetched: OverfetchField[] = [];

    for (const field of requestedFields) {
      const proxyAccessed = proxyAccessedFields.has(field);
      const foundInDom = domFoundFields.has(field);

      // If not accessed by either method, it's over-fetched
      if (!proxyAccessed && !foundInDom) {
        // Get historical usage rate from backend
        const historicalStats = await this.getFieldStats(
          operation.operationName,
          field
        );

        const severity = this.classifyFieldSeverity(field, operation.response, historicalStats);

        overFetched.push({
          path: field,
          severity,
          estimatedSizeBytes: this.estimateFieldSize(field, operation.response),
          usageRate: historicalStats?.usageRate || 0,
          reason: this.determineReason(proxyAccessed, foundInDom, historicalStats)
        });
      }
    }

    // Calculate total waste
    const estimatedWasteKB = overFetched.reduce(
      (sum, field) => sum + field.estimatedSizeBytes,
      0
    ) / 1024;

    // Determine overall severity
    const overallSeverity = this.calculateOverallSeverity(overFetched, estimatedWasteKB);

    // Generate optimized query
    const optimizedQuery = this.generateOptimizedQuery(
      operation.query,
      new Set([...proxyAccessedFields, ...domFoundFields])
    );

    return {
      operationId: operation.id,
      operationName: operation.operationName || 'Unknown',
      requestedFields,
      proxyAccessedFields: Array.from(proxyAccessedFields),
      domFoundFields: Array.from(domFoundFields),
      overFetchedFields: overFetched,
      severity: overallSeverity,
      estimatedWasteKB,
      optimizedQuery
    };
  }

  private classifyFieldSeverity(
    fieldPath: string,
    response: any,
    historicalStats?: FieldUsageStats
  ): 'critical' | 'high' | 'medium' | 'low' {
    const size = this.estimateFieldSize(fieldPath, response);
    const usageRate = historicalStats?.usageRate || 0;

    // Never used and large = critical
    if (usageRate === 0 && size > 10_000) {
      return 'critical';
    }

    // Rarely used (<10%) or large unused = high
    if (usageRate < 0.1 || (usageRate < 0.5 && size > 5_000)) {
      return 'high';
    }

    // Sometimes used (10-30%) = medium
    if (usageRate < 0.3) {
      return 'medium';
    }

    return 'low';
  }

  private estimateFieldSize(fieldPath: string, response: any): number {
    const value = this.getFieldValue(fieldPath, response);
    return JSON.stringify(value).length;
  }

  private getFieldValue(fieldPath: string, obj: any): any {
    const parts = fieldPath.split('.');
    let current = obj;

    for (const part of parts) {
      if (current && typeof current === 'object') {
        current = current[part];
      } else {
        return undefined;
      }
    }

    return current;
  }

  private calculateOverallSeverity(
    fields: OverfetchField[],
    totalWasteKB: number
  ): 'critical' | 'high' | 'medium' | 'low' | 'none' {
    if (fields.length === 0) return 'none';

    const criticalCount = fields.filter(f => f.severity === 'critical').length;
    const highCount = fields.filter(f => f.severity === 'high').length;

    if (criticalCount > 0 || totalWasteKB > 50) {
      return 'critical';
    }

    if (highCount > 2 || totalWasteKB > 20) {
      return 'high';
    }

    if (highCount > 0 || totalWasteKB > 5) {
      return 'medium';
    }

    return 'low';
  }

  private determineReason(
    proxyAccessed: boolean,
    foundInDom: boolean,
    historicalStats?: FieldUsageStats
  ): string {
    if (!proxyAccessed && !foundInDom) {
      if (historicalStats && historicalStats.usageRate === 0) {
        return 'Never used across ' + historicalStats.totalRequests + ' requests';
      }
      return 'Not accessed in this request';
    }

    if (proxyAccessed && !foundInDom) {
      return 'Accessed but not rendered (might be used in calculations)';
    }

    if (!proxyAccessed && foundInDom) {
      return 'Found in DOM but not accessed (might be hardcoded)';
    }

    return 'Used';
  }

  private generateOptimizedQuery(query: string, usedFields: Set<string>): string {
    // Parse query into AST
    const ast = parse(query);

    // Remove unused fields from selection sets
    const optimized = visit(ast, {
      Field(node) {
        const fieldPath = this.getCurrentFieldPath(node);

        // If field not in usedFields, remove it
        if (!usedFields.has(fieldPath)) {
          return null; // Remove this field
        }
      }
    });

    return print(optimized);
  }

  private async getFieldStats(
    operationName: string,
    fieldPath: string
  ): Promise<FieldUsageStats | null> {
    // Query backend for historical stats
    try {
      const response = await fetch('http://localhost:9090/api/field-stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operationName, fieldPath })
      });

      if (!response.ok) return null;

      return await response.json();
    } catch (error) {
      console.warn('Failed to fetch field stats:', error);
      return null;
    }
  }
}
```

---

## 9. UI/UX Design

### 9.1 Over-fetch Indicators

**Operation List View**:
```
┌─────────────────────────────────────────────────────────────┐
│ Operation List                                               │
├─────────────────────────────────────────────────────────────┤
│ ⚠️ GetUser (Query)           200  1.2KB  45ms  [OVERFETCH] │
│ ⚠️  ├─ 8 unused fields (42KB wasted)                        │
│ ✅ CreatePost (Mutation)     200  800B   67ms              │
│ ⚠️ GetPosts (Query)          200  15KB   120ms [OVERFETCH] │
│ ⚠️  ├─ posts.comments unused (12KB wasted)                  │
└─────────────────────────────────────────────────────────────┘
```

**Details Panel** - Over-fetch Tab:
```
┌─────────────────────────────────────────────────────────────┐
│ GetUser - Over-fetch Analysis                                │
├─────────────────────────────────────────────────────────────┤
│ Severity: ⚠️ HIGH                                            │
│ Wasted Bandwidth: 42 KB (84% of response)                    │
│ Estimated Savings: 150ms network time                        │
│                                                              │
│ ⚠️ CRITICAL (Never Used)                                     │
│   • user.posts[] (30 KB) - 0% usage rate                     │
│   • user.followers[] (10 KB) - 0% usage rate                 │
│                                                              │
│ ⚠️ HIGH (Rarely Used)                                        │
│   • user.email (15 B) - 5% usage rate                        │
│   • user.phoneNumber (12 B) - 8% usage rate                  │
│                                                              │
│ ℹ️ MEDIUM (Sometimes Used)                                   │
│   • user.location (20 B) - 25% usage rate                    │
│                                                              │
│ ✅ Used Fields (3/11)                                        │
│   • user.id, user.name, user.avatar                          │
│                                                              │
│ [View Optimized Query] [Apply Fix] [Ignore]                 │
└─────────────────────────────────────────────────────────────┘
```

**Optimized Query Diff**:
```diff
query GetUser {
  user(id: "123") {
    id
    name
-   email
    avatar
    bio
-   location
-   company
-   website
-   phoneNumber
-   dateOfBirth
-   followers {
-     id
-     name
-     avatar
-   }
-   posts {
-     id
-     title
-     content
-     createdAt
-   }
  }
}

Before: 50 KB
After:  1 KB
Savings: 49 KB (98%)
```

### 9.2 Historical Trends

**Performance Dashboard**:
```
┌─────────────────────────────────────────────────────────────┐
│ Over-fetch Trends - Last 7 Days                              │
├─────────────────────────────────────────────────────────────┤
│ Total Waste: 2.4 GB                                          │
│ Avg per Request: 15 KB                                       │
│ Most Wasteful: GetUser (42 KB avg)                           │
│                                                              │
│ Bandwidth Waste Over Time                                    │
│  50KB │              ╭─╮                                     │
│  40KB │         ╭────╯ ╰──╮                                  │
│  30KB │    ╭────╯         ╰─╮                                │
│  20KB │────╯                ╰───                             │
│       └─────────────────────────                            │
│        Mon  Tue  Wed  Thu  Fri  Sat  Sun                     │
│                                                              │
│ Top 5 Over-fetched Operations:                               │
│ 1. GetUser - 42 KB avg (8 unused fields)                     │
│ 2. GetPosts - 15 KB avg (posts.comments)                     │
│ 3. GetProfile - 8 KB avg (profile.settings)                  │
│ 4. GetFeed - 5 KB avg (feed.suggestions)                     │
│ 5. GetNotifications - 3 KB avg (notifications.metadata)      │
└─────────────────────────────────────────────────────────────┘
```

---

## 10. Testing Strategy

### 10.1 Unit Tests

```typescript
// __tests__/overfetch-detector.test.ts

describe('OverfetchDetector', () => {
  it('should detect unused fields', () => {
    const detector = new OverfetchDetector();

    const response = {
      user: { id: '1', name: 'Alice', email: 'alice@example.com' }
    };

    const proxied = detector.createProxy(response, 'op-1');

    // Access only 'name'
    console.log(proxied.user.name);

    // Wait for analysis
    setTimeout(() => {
      const accessed = detector.getAccessedFields('op-1');
      expect(accessed).toEqual(new Set(['user', 'user.name']));

      const allFields = ['user.id', 'user.name', 'user.email'];
      const overFetched = allFields.filter(f => !accessed.has(f));

      expect(overFetched).toEqual(['user.id', 'user.email']);
    }, 100);
  });

  it('should handle nested objects', () => {
    const response = {
      user: {
        id: '1',
        posts: [
          { id: 'p1', title: 'Post 1', content: 'Lorem ipsum' },
          { id: 'p2', title: 'Post 2', content: 'Dolor sit' }
        ]
      }
    };

    const proxied = detector.createProxy(response, 'op-2');

    // Access only post titles
    proxied.user.posts.forEach(post => console.log(post.title));

    setTimeout(() => {
      const accessed = detector.getAccessedFields('op-2');
      expect(accessed).toContain('user.posts.0.title');
      expect(accessed).toContain('user.posts.1.title');
      expect(accessed).not.toContain('user.posts.0.content');
    }, 100);
  });
});
```

### 10.2 Integration Tests

```typescript
// __tests__/overfetch-integration.test.ts

describe('Overfetch Detection Integration', () => {
  it('should detect over-fetch in real React app', async () => {
    // Set up test React app
    const App = () => {
      const [data, setData] = useState(null);

      useEffect(() => {
        fetch('/graphql', {
          method: 'POST',
          body: JSON.stringify({
            query: 'query { user { id, name, email, avatar } }'
          })
        })
          .then(res => res.json())
          .then(setData);
      }, []);

      if (!data) return null;

      // Only render name and avatar
      return (
        <div>
          <img src={data.user.avatar} />
          <h1>{data.user.name}</h1>
        </div>
      );
    };

    render(<App />);

    // Wait for analysis
    await waitFor(() => {
      const analysis = getOverfetchAnalysis('GetUser');
      expect(analysis.overFetchedFields).toContain('user.id');
      expect(analysis.overFetchedFields).toContain('user.email');
      expect(analysis.severity).toBe('medium');
    });
  });
});
```

---

## Conclusion

Over-fetch detection is a **killer feature** that provides immediate, actionable value to developers. By combining multiple detection strategies (proxy tracking, DOM observation, historical analysis), NetScope GQL can accurately identify wasted bandwidth and suggest optimizations.

**Implementation Priority**: Phase 2 (weeks 3-6)
**Expected Impact**: High (major differentiator vs competitors)
**Complexity**: High (but well-defined approach)
**User Value**: Very High (direct performance improvements)

**Next Steps**:
1. Implement basic proxy tracking (Week 3)
2. Add backend historical analysis (Week 4)
3. Build UI indicators and reports (Week 5)
4. Test with real-world GraphQL apps (Week 6)
