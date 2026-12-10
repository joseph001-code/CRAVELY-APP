
# CRAVELY – Cloud-Native Food Delivery Application

An end-to-end cloud-native food delivery application developed and deployed on AWS, integrating containerization, automated CI/CD, Kubernetes orchestration, asynchronous order processing, infrastructure automation, and application monitoring.

## Project Overview

CRAVELY is a hands-on Cloud and DevOps portfolio project designed to demonstrate the complete application delivery lifecycle, from source code management to automated deployment and monitoring.

The application allows customers to browse food items, place orders, complete simulated online payments, and receive order confirmation notifications.

## Architecture

```mermaid
flowchart TD
    U[Customer Browser]

    subgraph AWS[AWS Cloud]
        subgraph VPC[VPC - 172.31.0.0/16]
            subgraph EC2[EC2 - Ubuntu DevOps Server]
                J[Jenkins]
                T[Bash and Systemd Automation]

                subgraph K3S[Single-Node K3s Kubernetes]
                    F[Frontend - Nginx]
                    B[Backend - Node.js and Express]
                    W[Order Worker]
                    P[Prometheus]
                    G[Grafana]
                    A[Alertmanager]
                end
            end
            RDS[(Amazon RDS MySQL)]
        end

        DDB[(DynamoDB)]
        SNS[Amazon SNS]
        SQS[Amazon SQS]
        DLQ[Dead Letter Queue]
        S3[(Amazon S3)]
    end

    RP[Razorpay Test Mode]
    EMAIL[Email Notification]
    GH[GitHub]
    DH[Docker Hub]

    U -->|HTTP via SSH tunnel| F
    F -->|API requests| B
    F <-->|Payment checkout| RP
    B <-->|Payment verification| RP
    B <--> RDS
    B --> DDB
    B --> SNS
    SNS --> EMAIL
    SNS --> SQS
    SQS --> W
    SQS -.-> DLQ
    W --> RDS
    W --> S3
    P -->|Scrape metrics| B
    G -->|Query metrics| P
    P --> A

    GH -->|Poll SCM| J
    J -->|Build and push| DH
    J -->|Deploy| K3S
    DH -->|Container images| K3S
    T -->|Renew Kubernetes credentials| J
```

## Key Features

- Responsive food delivery website
- Dynamic food menu using Amazon DynamoDB
- REST API using Node.js and Express
- Order and payment management using RDS MySQL
- Razorpay test payment integration
- Server-side payment signature verification
- Asynchronous order processing using SNS and SQS
- Email order confirmation notifications
- Dead Letter Queue for failed messages
- JSON order archiving in Amazon S3
- Docker-based application containerization
- Automated Jenkins CI/CD pipeline
- Kubernetes application orchestration
- Automatic Kubernetes token renewal
- Real-time application monitoring and alerting

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Web Server | Nginx |
| Cloud Platform | Amazon Web Services |
| Infrastructure | EC2, VPC, IAM, EBS, Security Groups |
| Databases | Amazon RDS MySQL, DynamoDB |
| Storage | Amazon S3 |
| Messaging | Amazon SNS, SQS, DLQ |
| Payment Gateway | Razorpay Test Mode |
| Version Control | Git, GitHub |
| Containerization | Docker, Docker Compose |
| Container Registry | Docker Hub |
| CI/CD | Jenkins |
| Orchestration | Kubernetes (K3s) |
| Package Management | Helm |
| Monitoring | Prometheus, Grafana |
| Alerting | Alertmanager |
| Automation | Bash Scripting, Systemd |
| Operating System | Ubuntu Linux |

## AWS Infrastructure

| AWS Service | Implementation |
|---|---|
| EC2 | Application hosting and DevOps infrastructure |
| VPC | Network isolation |
| EBS | EC2 persistent block storage |
| IAM | Role-based access to AWS services |
| Security Groups | Network access control |
| RDS MySQL | Order and payment records |
| DynamoDB | Dynamic food menu data |
| S3 | Order JSON archives |
| SNS | Order confirmation event distribution |
| SQS | Asynchronous order processing |
| SQS DLQ | Failed message handling |

AWS Region: Hyderabad (ap-south-2).

## Application Workflow

1. Customer accesses the CRAVELY website.
2. Nginx serves the frontend and forwards API requests to the backend.
3. The backend retrieves food menu data from DynamoDB.
4. Customer selects food items and places an order.
5. The backend validates the order and stores it in RDS.
6. Razorpay processes the simulated payment.
7. The backend verifies the payment and updates the database.
8. The confirmed order event is published to SNS.
9. SNS distributes the event to the email subscription and SQS.
10. The order worker consumes the SQS message.
11. The worker retrieves order information and archives it in S3.
12. Prometheus collects application metrics and Grafana visualizes them.

## REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /health | Application health check |
| GET | /api/menu | Retrieve food menu |
| POST | /api/orders | Create an order |
| POST | /api/payments/verify | Verify payment |
| GET | /metrics | Prometheus application metrics |

## Repository Structure

```text
CRAVELY-APP/
├── backend/
│   ├── certs/
│   │   └── global-bundle.pem
│   ├── server.js
│   ├── db.js
│   ├── dynamodb.js
│   ├── menu.js
│   ├── menu-service.js
│   ├── razorpay.js
│   ├── s3.js
│   ├── sns.js
│   ├── sqs.js
│   ├── order-archive.js
│   ├── order-notification.js
│   ├── order-worker.js
│   ├── metrics.js
│   ├── package.json
│   ├── package-lock.json
│   └── Dockerfile
├── frontend/
│   ├── index.html
│   ├── nginx.conf
│   └── Dockerfile
├── k8s/
│   ├── namespace.yaml
│   ├── backend-deployment.yaml
│   ├── backend-service.yaml
│   ├── frontend-deployment.yaml
│   ├── frontend-service.yaml
│   ├── worker-deployment.yaml
│   ├── configmap.example.yaml
│   └── jenkins-rbac.yaml
├── monitoring/
│   ├── values.yaml
│   ├── servicemonitor.yaml
│   ├── alert-rules.yaml
│   ├── cravely-dashboard.json
│   └── dashboard-configmap.yaml
├── scripts/
│   ├── cravely-renew-token.sh
│   └── systemd/
│       ├── cravely-token-renew.service
│       └── cravely-token-renew.timer
├── screenshots/              # Project implementation evidence
├── compose.yaml
├── compose.prod.yaml
├── deploy.sh
├── Jenkinsfile
├── index.html
├── .gitignore
└── README.md
```

## Docker Containerization

The application is containerized using separate frontend and backend Docker images.

- Frontend: Nginx with static application files
- Backend: Node.js runtime and Express application
- Worker: Backend image with a separate worker command

Docker Compose was used during the initial containerized deployment before migrating the application to Kubernetes.

### Docker Hub Repositories

- josephantonyi157/cravely-frontend
- josephantonyi157/cravely-backend

Docker images are versioned using Jenkins build numbers.

## Automated CI/CD Pipeline

```mermaid
flowchart LR
    A[Developer] --> B[GitHub]
    B -->|Poll SCM| C[Jenkins]
    C --> D[Build Images]
    D --> E[Test Images]
    E --> F[Docker Hub]
    F --> G[Kubernetes]
    G --> H[Rollout Verification]
```

The Jenkins pipeline automatically detects GitHub changes using Poll SCM.

### Pipeline Stages

1. Checkout source code from GitHub.
2. Build frontend and backend Docker images.
3. Perform JavaScript syntax and metrics validation.
4. Authenticate and push versioned images to Docker Hub.
5. Update Kubernetes deployment images.
6. Verify Kubernetes rollout status.

The automated pipeline was successfully tested using a frontend title change, which was deployed without a manually triggered build.

## Kubernetes Orchestration

CRAVELY runs on a single-node K3s Kubernetes cluster hosted on an Ubuntu EC2 instance.

### Application Deployments

| Deployment | Purpose | Replicas |
|---|---|---|
| cravely-frontend | Nginx frontend | 1 |
| cravely-backend | REST API | 1 |
| cravely-worker | Background order processing | 1 |

### Kubernetes Features

- Namespaces
- Deployments
- ClusterIP Services
- ConfigMaps
- Secrets
- Resource requests and limits
- Readiness and liveness probes
- Rolling updates for frontend and backend
- Recreate strategy for the order worker
- Service Accounts and RBAC
- Deployment rollout verification

## Infrastructure Automation

Bash scripting and Systemd are used to automate Jenkins Kubernetes credential renewal.

```mermaid
flowchart LR
    A[Systemd Timer] --> B[Systemd Service]
    B --> C[Bash Script]
    C --> D[New Service Account Token]
    D --> E[Protected Kubeconfig]
    E --> F[Jenkins]
```

### Automation Configuration

| Component | Configuration |
|---|---|
| Bash script | cravely-renew-token.sh |
| Systemd service | cravely-token-renew.service |
| Systemd timer | cravely-token-renew.timer |
| Token duration requested | 24 hours |
| Renewal interval | 6 hours |
| Startup renewal | 2 minutes after boot |

The renewal script generates a fresh Kubernetes Service Account token and replaces the Jenkins kubeconfig using restricted filesystem permissions.

Automatic token renewal after an EC2 restart has been successfully verified.

The six-hour timer is configured and enabled; a complete periodic execution interval has not yet been independently tested.

The Bash renewal script and Systemd configuration files are available in the `scripts/` directory.

## Monitoring and Observability

Prometheus and Grafana are deployed using the kube-prometheus-stack Helm chart.

### Monitoring Components

- Prometheus
- Grafana
- Alertmanager
- Prometheus Operator
- Node Exporter
- Kube State Metrics
- ServiceMonitor
- Custom Prometheus alerting rules

### Application Metrics

| Metric | Purpose |
|---|---|
| cravely_http_requests_total | HTTP request count |
| cravely_http_request_duration_seconds | HTTP request duration |
| cravely_confirmed_orders_total | Confirmed order count |
| cravely_successful_payments_total | Successful payment count |

### Grafana Dashboard

The custom CRAVELY monitoring dashboard contains:

- Backend status
- Total API requests
- Confirmed orders
- Successful payments
- API request traffic
- Average response time
- HTTP server error rate
- Requests by HTTP status code

Application counters are process-level metrics and reset when the backend restarts.

### Alerting Rules

| Alert | Condition |
|---|---|
| Backend Down | Backend target unavailable |
| High Error Rate | Server error rate exceeds 5% |
| High Latency | Average response time exceeds 1 second |
| High CPU | CPU usage exceeds 80% |
| High Memory | Memory usage exceeds 85% |

Prometheus-to-Alertmanager integration was verified using a temporary test alert.

## Security Implementation

- IAM roles for application access to AWS services
- Scoped IAM permissions for AWS resources
- Private RDS database access
- Security Group-based network restrictions
- RDS TLS database connections
- Kubernetes Secrets for sensitive configuration
- Scoped Kubernetes deployment RBAC
- Restricted kubeconfig file permissions
- Jenkins Credentials for Docker Hub authentication
- SSH tunneling for private application and monitoring access
- Razorpay server-side signature verification
- Sensitive configuration excluded from Git tracking

## Deployment and Verification

### Prerequisites

- AWS account with the required infrastructure
- Ubuntu EC2 instance
- RDS MySQL database and application schema
- DynamoDB food menu table
- S3 bucket
- SNS topic and SQS queues
- Razorpay test credentials
- Docker
- Jenkins
- K3s Kubernetes
- Helm

Configure the required AWS resources, application environment variables, Kubernetes ConfigMap and Secrets before deploying.

The example ConfigMap contains placeholders and must be configured for the target environment.

### Clone Repository

```bash
git clone https://github.com/joseph001-code/CRAVELY-APP.git
cd CRAVELY-APP
```

### Verify Kubernetes Deployment

```bash
kubectl get nodes
kubectl get deployments -n cravely
kubectl get pods -n cravely
kubectl get services -n cravely
```

### Access Application

On the Kubernetes host:

```bash
kubectl port-forward -n cravely svc/frontend 8081:80 --address 127.0.0.1
```

Establish an SSH tunnel from the local machine to the EC2 host before accessing:

http://localhost:8081

### Verify Monitoring

```bash
kubectl get pods -n monitoring
kubectl get servicemonitor -n monitoring
kubectl get prometheusrules -n monitoring
```

## Final Testing Results

Final application validation completed on December 8, 2026.

| Test | Result |
|---|---|
| Automatic GitHub change detection | Passed |
| Jenkins Build #5 | Passed |
| Docker image publishing | Passed |
| Kubernetes version 5 deployment | Passed |
| Application availability | Passed |
| DynamoDB menu retrieval | Passed |
| Razorpay simulated payment | Passed |
| RDS order and payment storage | Passed |
| SNS notification publishing | Passed |
| Email notification delivery | Passed |
| SQS message processing | Passed |
| S3 order archive | Passed |
| EC2 restart recovery | Passed |
| Automatic startup token renewal | Passed |
| Prometheus metrics collection | Passed |
| Grafana dashboard availability | Passed |

### Verified Test Transaction

| Field | Result |
|---|---|
| Order ID | 25 |
| Amount | INR 428.00 |
| Order Status | CONFIRMED |
| Payment Status | PAID |
| S3 Archive | order-25.json |
| Payment Mode | Test Mode |

### Final Monitoring Snapshot

- Backend status: UP
- Total API requests: 17
- Confirmed orders: 1
- Successful payments: 1
- HTTP 5xx error rate: 0%

These results represent the recorded test session, not production performance benchmarks.

## Project Screenshots

Selected implementation evidence from the CRAVELY Cloud and DevOps project.

### Jenkins Kubernetes CI/CD Pipeline

Successful automated container build, deployment and Kubernetes rollout verification.

![Jenkins Kubernetes CI/CD](screenshots/58-Jenkins-Kubernetes-CICD-Success.png)

### Automated CI/CD Build

Successful Jenkins Build #5 following a source code change.

![Automated CI/CD](screenshots/62-CRAVELY-Automated-CICD-Success.png)

### Prometheus and Alertmanager Integration

Verification of application alerting through a temporary test alert.

![Alertmanager Integration](screenshots/61-CRAVELY-Prometheus-Alertmanager-Integration.png)

### Final Grafana Monitoring Dashboard

Application health, API traffic, response time, confirmed orders, successful payments and HTTP error monitoring.

![Grafana Dashboard](screenshots/63-CRAVELY-Final-Live-Monitoring.png)

## Limitations and Future Enhancements

CRAVELY is an educational Cloud and DevOps portfolio project, not a production-ready commercial application.

Current limitations include:

- Single-node Kubernetes without high availability
- Private application access through SSH tunneling
- Razorpay test mode only
- No production HTTPS ingress or payment webhook
- Limited automated application tests
- No automatic deployment rollback
- No durable transactional outbox for order events
- No external Alertmanager notification receiver
- No dedicated persistent monitoring storage
- Jenkins and Kubernetes sharing the same EC2 instance
- Host-level Docker access available to Jenkins

Future enhancements:

- Terraform infrastructure provisioning
- Ansible configuration management
- HTTPS and domain integration
- Multi-node Kubernetes architecture
- Automated rollback
- Production-grade secret management
- Payment webhook and reconciliation
- Expanded integration and security testing
- External alert notification integration

## Skills Demonstrated

- Linux system administration
- AWS cloud infrastructure management
- Network configuration and troubleshooting
- Cloud service integration
- Docker containerization
- Kubernetes deployment and orchestration
- CI/CD pipeline development
- Bash scripting and task automation
- Application monitoring and alerting
- IAM and Kubernetes RBAC
- End-to-end application troubleshooting

## Author

**Joseph Antony**

B.Sc. Computer Science Graduate
Cloud and DevOps Enthusiast

GitHub: https://github.com/joseph001-code

## Project Purpose

This project was developed to gain practical experience with the complete Cloud and DevOps lifecycle and demonstrate hands-on skills relevant to entry-level Cloud Support and Junior DevOps Engineer roles.
