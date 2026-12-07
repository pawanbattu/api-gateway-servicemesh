# E-Commerce on Kubernetes

A microservices e-commerce platform deployed on Kubernetes, built to demonstrate a modern cloud-native stack end to end: an **APISIX** API gateway at the edge, an **Istio ambient service mesh** inside the cluster, **gRPC** backend services, **Argo Rollouts** canary releases gated by Prometheus metrics, and full observability with **Jaeger, Prometheus, Grafana and Kiali**. An **MCP-based AI chatbot** can operate the storefront through the same API as the web app.

> This repository contains the Kubernetes manifests and Helm values. Application source code lives in the service images (`ghcr.io/pawanbattu/devday-ecommerce-*`).

---

## Table of contents

- [Architecture](#architecture)
- [Components](#components)
- [Request flow](#request-flow)
- [Repository structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Deployment](#deployment)
- [Accessing the UIs](#accessing-the-uis)
- [Try it out](#try-it-out)
- [Canary releases with Argo Rollouts](#canary-releases-with-argo-rollouts)
- [Resilience testing](#resilience-testing)
- [Observability](#observability)
- [Security notes and known limitations](#security-notes-and-known-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Architecture
<img width="743" height="348" alt="git-microservice" src="https://github.com/user-attachments/assets/97a63ab1-169c-45cb-ad29-bf6483fa5f6a" />


```mermaid
flowchart TD
    Client([Browser / Client]) -->|HTTP/HTTPS · NodePort 80/443| APISIX

    subgraph edge [ns: ingress-apisix]
        APISIX[APISIX Gateway<br/>route · JWT · rate limit · cache]
    end
    APISIX -. counters .-> Redis[(Redis :6379)]

    subgraph mesh [ns: default · Istio ambient mesh]
        Frontend[frontend :80]
        Mediator[mediator :8080<br/>HTTP → gRPC BFF]
        Chatbot[mcp-chatbot :4000]
        Adapter[mcp-adapter :3000]
        WP{{waypoint proxy<br/>retries · circuit breaker · canary split}}
        Auth[auth-service :50051]
        Cart[cart-service :50052]
        Catalog[catalog-service :50054]
        Order[order-service :50053]
        PG[(PostgreSQL :5432)]
        Jaeger[Jaeger :4317]
    end

    APISIX -->|/*| Frontend
    APISIX -->|/api/*| Mediator
    APISIX -->|/api/chat| Chatbot
    Chatbot -->|MCP| Adapter --> Mediator
    Mediator --> WP
    WP --> Auth & Cart & Catalog & Order
    Auth & Cart & Catalog & Order --> PG
    Mediator & Auth & Cart & Catalog & Order -. OTLP traces .-> Jaeger
```

**Design principles**

1. **One front door.** APISIX is the only public entry point for the application.
2. **HTTP at the edge, gRPC inside.** `mediator` is a backend-for-frontend that turns HTTP requests into gRPC calls.
3. **Policy in two layers.** The gateway enforces authentication, rate limits and caching; the mesh enforces mTLS, retries, circuit breaking and traffic splitting.
4. **Measured releases.** `auth-service` is released through a canary whose promotion depends on live Prometheus metrics.

---

## Components

| Component | Namespace | Port | Replicas | Purpose |
|---|---|---|---|---|
| APISIX 3.18 + ingress controller | `ingress-apisix` | 80/443 (NodePort) | 1 | Routing, JWT auth, rate limiting, caching |
| Redis | `default` | 6379 | 1 | Shared rate-limit counters for APISIX |
| frontend | `default` | 80 | 2 | Single-page storefront (static build) |
| mediator | `default` | 8080 | 2 | HTTP to gRPC backend-for-frontend |
| auth-service | `default` | 50051 (gRPC) | 2 (Argo Rollout) | Registration, login, JWT issuing |
| cart-service | `default` | 50052 (gRPC) | 2 | Shopping cart |
| catalog-service | `default` | 50054 (gRPC) | 2 | Product catalog |
| order-service | `default` | 50053 (gRPC) | 2 | Orders |
| PostgreSQL | `default` | 5432 | 1 | Shared `devday_ecommerce` database (PVC) |
| mcp-chatbot | `default` | 4000 | 1 | Chat UI backed by an LLM via OpenRouter |
| mcp-adapter | `default` | 3000 | 1 | Exposes the storefront API as MCP tools |
| Istio ambient (ztunnel, waypoint) | `istio-system`, `default` | 15008 (HBONE) | per node / 1 | mTLS, retries, circuit breaking, traffic split |
| Argo Rollouts | `argo-rollouts` | 3100 (dashboard) | 1 | Canary delivery and analysis |
| Jaeger | `default` | 16686 / 4317 | 1 | Distributed tracing |
| Prometheus, Grafana | `observability` | 80 | 1 | Metrics and dashboards |
| Kiali | `istio-system` | 20001 | 1 | Mesh topology and health |
| Headlamp | — | — | 1 | Kubernetes web UI |

---

## Request flow

1. The client sends an HTTP(S) request to APISIX.
2. APISIX matches a route by priority:

   | Path | Target | Plugins |
   |---|---|---|
   | `/api/register`, `/api/login`, `/api/ready` | mediator | rate limit 120/min per IP |
   | `/api/products*` | mediator | rate limit 200/min per IP, response cache (5 min) |
   | `/api/cart*`, `/api/orders*` | mediator | JWT auth, rate limit 150/min per consumer |
   | `/api/chat` | mcp-chatbot | rate limit 120/min per IP |
   | `/*` (catch-all) | frontend | — |

3. For API routes the `/api` prefix is stripped before the request reaches `mediator`.
4. `mediator` calls the owning gRPC service. The call goes through the **waypoint**, which applies retries (3 attempts, 2 s per try), outlier detection and, for `auth-service`, the canary traffic split.
5. The backend service reads or writes PostgreSQL and returns the response.
6. `mediator` and the four services export OpenTelemetry traces to Jaeger.

---

## Repository structure

```
k8s/
├── 02-waypoint.yaml              # Istio waypoint Gateway (default-waypoint)
├── 03-apisix-routing.yaml        # APISIX routes, plugin configs, JWT consumer
├── mtls.yaml                     # PeerAuthentication (PERMISSIVE)
├── postgres.yaml                 # PostgreSQL, PVC, app-secrets
├── redis.yaml                    # Redis for rate limiting
├── jaeger.yaml                   # Jaeger all-in-one
├── kiali-configmap.yaml          # Kiali configuration
├── argo-dashboard-nodeport.yaml  # NodePort for the Argo Rollouts dashboard
├── services/
│   ├── frontend/                 # Frontend deployment + service
│   ├── mediator/                 # HTTP-to-gRPC BFF
│   ├── auth/
│   │   ├── auth-service.yaml     # Baseline Deployment + Service
│   │   ├── auth-service-retry.yaml
│   │   ├── auth-service-circuit-breaker.yaml
│   │   └── argo-rollout/         # Canary Rollout, AnalysisTemplate,
│   │                             # VirtualService, DestinationRule,
│   │                             # fault-injection variant
│   ├── cart/                     # Service + retry + circuit breaker
│   ├── catalog/
│   ├── order/
│   ├── mcp-adapter/
│   └── mcp-chatbot/
├── test/
│   └── catalog-service-poision-pill.yaml   # Fault-injection pod
└── upgrades/                     # Helm values
    ├── apisix-init.yaml
    ├── prometheus-values.yaml
    ├── grafana-values.yaml
    └── headlamp-values.yaml
```

---

## Prerequisites

- A Kubernetes cluster (developed on **K3s**) with at least 2 vCPU and 4 GiB free for the platform components.
- `kubectl` and `helm` installed and pointed at the cluster.
- [Istio](https://istio.io) installed with the **ambient profile**, and the Gateway API CRDs.
- [Argo Rollouts](https://argo-rollouts.readthedocs.io) controller and the `kubectl argo rollouts` plugin.
- Images pullable from `ghcr.io/pawanbattu/devday-ecommerce-*` (or your own registry).

---

## Deployment

> The commands below show the intended order. Chart names and versions are suggestions, so check them against your environment before running.

**1. Platform**

```bash
# Istio (ambient) and Gateway API CRDs
istioctl install --set profile=ambient -y
kubectl apply -f https://github.com/kubernetes-sigs/gateway-api/releases/download/v1.2.0/standard-install.yaml

# Enrol the application namespace in the ambient mesh
kubectl label namespace default istio.io/dataplane-mode=ambient

# Argo Rollouts
kubectl create namespace argo-rollouts
kubectl apply -n argo-rollouts -f https://github.com/argoproj/argo-rollouts/releases/latest/download/install.yaml
kubectl apply -f k8s/argo-dashboard-nodeport.yaml
```

**2. Observability and gateway (Helm)**

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo add grafana https://grafana.github.io/helm-charts
helm repo add headlamp https://kubernetes-sigs.github.io/headlamp/
helm repo add apisix https://charts.apiseven.com
helm repo update

helm upgrade --install prometheus prometheus-community/prometheus -n observability --create-namespace -f k8s/upgrades/prometheus-values.yaml
helm upgrade --install grafana grafana/grafana -n observability -f k8s/upgrades/grafana-values.yaml
helm upgrade --install headlamp headlamp/headlamp -n headlamp --create-namespace -f k8s/upgrades/headlamp-values.yaml
helm upgrade --install apisix apisix/apisix -n ingress-apisix --create-namespace -f k8s/upgrades/apisix-init.yaml
```

**3. Data layer and application**

```bash
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/redis.yaml
kubectl apply -f k8s/jaeger.yaml

kubectl apply -f k8s/02-waypoint.yaml
kubectl apply -f k8s/mtls.yaml

kubectl apply -f k8s/services/auth/auth-service.yaml          # or the argo-rollout/ set, see below
kubectl apply -f k8s/services/cart/
kubectl apply -f k8s/services/catalog/
kubectl apply -f k8s/services/order/
kubectl apply -f k8s/services/mediator/
kubectl apply -f k8s/services/frontend/
kubectl apply -f k8s/services/mcp-adapter/
kubectl apply -f k8s/services/mcp-chatbot/

kubectl apply -f k8s/03-apisix-routing.yaml
kubectl apply -f k8s/kiali-configmap.yaml
```

**4. Verify**

```bash
kubectl get pods -A
kubectl get gateway,virtualservice,destinationrule -n default
```

---

## Accessing the UIs

Replace `<node-ip>` with the address of a cluster node.

| UI | Address |
|---|---|
| Storefront and API (APISIX) | `http://<node-ip>:<apisix-nodeport>` |
| Grafana | `http://<node-ip>:31754` |
| Prometheus | `http://<node-ip>:30252` |
| Jaeger | `http://<node-ip>:32616` |
| Headlamp | `http://<node-ip>:32575` |
| Argo Rollouts dashboard | `http://<node-ip>:31000` |
| Kiali | `kubectl port-forward -n istio-system svc/kiali 20001:20001` then `http://localhost:20001/kiali` |

Find the APISIX NodePort with `kubectl get svc -n ingress-apisix`.

---

## Try it out

```bash
export GATEWAY=http://<node-ip>:<apisix-nodeport>

# Cache: first call MISS, second call HIT
curl -si "$GATEWAY/api/products?page=1" | grep -Ei "HTTP/|x-cache-status|x-ratelimit"
curl -si "$GATEWAY/api/products?page=1" | grep -Ei "HTTP/|x-cache-status|x-ratelimit"

# JWT: protected route without a token is rejected at the gateway
curl -si "$GATEWAY/api/cart" | head -n 1          # 401

# Rate limit: requests beyond 120/min return 429
for i in $(seq 1 130); do curl -s -o /dev/null -w "%{http_code} " "$GATEWAY/api/ready"; done
```

Log in through `/api/login` (adapt the payload to your auth API) and send the returned token as `Authorization: Bearer <token>` to `/api/cart` and `/api/orders`.

---

## Canary releases with Argo Rollouts

`auth-service` is deployed as an Argo **Rollout**. Apply the canary resources instead of the baseline Deployment:

```bash
kubectl apply -f k8s/services/auth/argo-rollout/
```

| Step | Traffic to canary |
|---|---|
| 1 | 20% for 30 s |
| 2 | 50% for 1 min |
| 3 | 100% (promoted) |

While the rollout runs, the `auth-success-rate` **AnalysisTemplate** queries Prometheus (`istio_requests_total` from the waypoint) and compares gRPC failures with total requests. If the success rate drops below the threshold, the rollout is aborted and traffic returns to the stable version.

```bash
# Start a release and watch it
kubectl argo rollouts set image auth-service auth-service=ghcr.io/pawanbattu/devday-ecommerce-auth-service:<new-tag>
kubectl argo rollouts get rollout auth-service --watch

# Inspect the analysis
kubectl get analysisrun
kubectl describe analysisrun <name>

# Roll back to the previous version
kubectl argo rollouts undo auth-service
```

> Send traffic to the login endpoint while the canary runs. With no requests there is nothing to measure.

`auth-fault-injection.yaml` is an alternative VirtualService that aborts 20% of requests with HTTP 500. It shares a name with the production VirtualService, so apply only one of the two at a time.

---

## Resilience testing

Each backend service has a **VirtualService** (3 retries, 2 s per try) and a **DestinationRule** (eject an endpoint for 30 s after 3 consecutive failures, never more than 50% of endpoints).

The poison-pill pod joins the `catalog-service` pool but points at a database that does not exist, so every call to it fails:

```bash
kubectl apply -f k8s/test/catalog-service-poision-pill.yaml
for i in $(seq 1 30); do curl -s -o /dev/null -w "%{http_code} " "$GATEWAY/api/products?bypass=1"; done
kubectl delete -f k8s/test/catalog-service-poision-pill.yaml
```

Expect mostly `200` responses: failed calls are retried on healthy replicas and the bad endpoint is ejected. The `bypass=1` argument skips the APISIX cache so the backend path is exercised.

---

## Observability

| Tool | Use |
|---|---|
| **Jaeger** | Find a trace by service and time, or by trace ID (`/trace/<traceID>`) |
| **Prometheus** | Mesh metrics from the waypoint (`:15090`) and ztunnel (`:15020`) |
| **Grafana** | Dashboards over Prometheus |
| **Kiali** | Live topology, health, mTLS indicators and Istio configuration validation |
| **Argo Rollouts dashboard** | Canary progress and analysis runs |

Kiali shows aggregated traffic, not individual requests. Use Jaeger to follow a single request.

---

## Security notes and known limitations

This repository is a **demo-grade** setup. Before using it anywhere real:

- **Secrets are in plain text** in the manifests (APISIX admin key, JWT secret, database credentials, OpenRouter API key). Move them to Kubernetes Secrets or an external secret manager and **rotate every value** before publishing the repository.
- **mTLS is `PERMISSIVE`**, so plaintext connections are still accepted. Move to `STRICT` once all workloads are enrolled.
- **Single points of failure:** APISIX, Redis, PostgreSQL and the chatbot run one replica each, and PostgreSQL has no backup or replication configured.
- **Shared consumer:** the cart and orders rate limit is keyed on one JWT consumer, so it is shared by all users, not applied per user.
- **`mcp-adapter` is exposed on a NodePort** and can be reached without passing through the gateway.
- **Mutable image tags** (`:latest`) are used for most services. Pin versions or digests.
- Kiali runs with anonymous authentication and all UIs are NodePorts.
- Changes to code present in the codebase folder can be done for creating your docker image by using docker.yaml present in there, code base is for demo purpose. 

---
Technical Document
[Api-Gateway-Servicemesh-Component-Technical-Reference.docx](https://github.com/user-attachments/files/35986597/Api-Gateway-Servicemesh-Component-Technical-Reference.docx)


